"use client"

import {
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  useStore,
  type Node,
  type NodeChange,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import * as React from "react"

import {
  BrainstormDock,
  IdeaNode,
  ProposalEdge,
  StickyNode,
  type IdeaNodeType,
  type ProposalEdgeType,
  type StickyNodeType,
} from "@/components/canvas/brainstorm"
import {
  CanvasContext,
  historyKey,
  type BrainstormState,
  type BrainstormTool,
  type CanvasState,
  type Mode,
  type Selection,
} from "@/components/canvas/canvas-context"
import { ScreenViewer, type ViewerTarget } from "@/components/canvas/screen-viewer"
import { FlowEdge, type FlowEdgeType } from "@/components/canvas/flow-edge"
import { Inspector } from "@/components/canvas/inspector"
import { LaneNode, type LaneNodeType } from "@/components/canvas/lane-node"
import { ScreenNode, type ScreenNodeType } from "@/components/canvas/screen-node"
import { Toolbar, type ToolbarProps } from "@/components/canvas/toolbar"
import { neighbours, reach, route, type Highlight } from "@/lib/graph"
import { newId, PROPOSAL_COLOR, sessionTitle } from "@/lib/brainstorm"
import { autoLayout, LABEL_H, laneBoxes, nodeSize } from "@/lib/layout"
import {
  EDGE_KINDS,
  type Brainstorm,
  type BrainstormItem,
  type Decisions,
  type EdgeKind,
  type FlowSpec,
  type HistoryEntry,
  type Layout,
} from "@/lib/spec"
import { EDGE_STYLE, laneColor } from "@/lib/visual"

export type ProjectPayload = {
  project: { id: string; name: string; path: string }
  spec: FlowSpec
  decisions: Decisions
  layout: Layout
  history: HistoryEntry[]
  brainstorm: Brainstorm
  problems: string[]
  version: number
}

const nodeTypes = { screen: ScreenNode, lane: LaneNode, sticky: StickyNode, idea: IdeaNode }
const edgeTypes = { flow: FlowEdge, proposal: ProposalEdge }

type BrainstormNode = StickyNodeType | IdeaNodeType
const isBrainstormNode = (id: string) => id.startsWith("note:") || id.startsWith("new:")

// Which handles a line uses, from where the two screens sit relative to each other.
function sides(a: { x: number; y: number }, b: { x: number; y: number }, width: number) {
  const dx = b.x - a.x
  if (Math.abs(dx) < width / 2) return b.y > a.y ? (["b", "t"] as const) : (["ls", "l"] as const)
  return dx < 0 ? (["ls", "rt"] as const) : (["r", "l"] as const)
}

export function FlowCanvas(props: { data: ProjectPayload; live: boolean }) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  )
}

function readHash() {
  if (typeof window === "undefined") return new URLSearchParams()
  return new URLSearchParams(window.location.hash.slice(1))
}

function Canvas({ data, live }: { data: ProjectPayload; live: boolean }) {
  const { spec, project } = data
  const rf = useReactFlow()
  const size = React.useMemo(() => nodeSize(spec), [spec])

  // ---- Interaction state -------------------------------------------------
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [selection, setSelection] = React.useState<Selection>(null)
  // Deep links: #focus=<id>&mode=reach-down|reach-up&route=a~b&lens=primary~error
  const [initial] = React.useState(() => {
    const h = readHash()
    const route = h.get("route")?.split("~")
    const mode = h.get("mode")
    const lens = h.get("lens")?.split("~")
    return {
      focus: h.get("focus"),
      mode: (route?.length === 2 ? "route" : mode === "reach-down" || mode === "reach-up" ? mode : "explore") as Mode,
      routeFrom: route?.length === 2 ? route[0] : null,
      routeTo: route?.length === 2 ? route[1] : null,
      kinds: new Set(lens ? lens.filter((k): k is EdgeKind => (EDGE_KINDS as readonly string[]).includes(k)) : EDGE_KINDS),
    }
  })
  const [mode, setModeState] = React.useState<Mode>(initial.mode)
  const [routeFrom, setRouteFrom] = React.useState<string | null>(initial.routeFrom)
  const [routeTo, setRouteTo] = React.useState<string | null>(initial.routeTo)
  const [kinds, setKinds] = React.useState<Set<EdgeKind>>(initial.kinds)
  const [preview, setPreviewState] = React.useState<Record<string, string>>({})
  const [decisions, setDecisions] = React.useState<Decisions>(data.decisions)
  const [presenting, setPresenting] = React.useState(false)
  const [lane, setLane] = React.useState(0)
  const [allLabels, setAllLabels] = React.useState(false)
  const [viewer, setViewer] = React.useState<ViewerTarget | null>(null)
  const [reviewed, setReviewed] = React.useState<Set<string>>(() => new Set())
  const zoom = useStore((s) => s.transform[2])

  // ---- Brainstorm: the session being written while presenting to the team ----
  const [board, setBoard] = React.useState<Brainstorm>(data.brainstorm)
  const [loadedBoard, setLoadedBoard] = React.useState(data.brainstorm)
  if (loadedBoard !== data.brainstorm) {
    setLoadedBoard(data.brainstorm)
    setBoard(data.brainstorm)
  }
  const [sessionId, setSessionId] = React.useState<string | null>(null)
  const [tool, setToolState] = React.useState<BrainstormTool>("pointer")
  const [linkFrom, setLinkFrom] = React.useState<string | null>(null)
  const [editing, setEditing] = React.useState<string | null>(null)
  const session = board.sessions.find((x) => x.id === sessionId) ?? null
  // Several changes can land in one click (Pin all, delete a screen and its
  // paths), so writes build on the latest value, not the last render's.
  const boardRef = React.useRef(board)
  const decisionsRef = React.useRef(decisions)
  React.useEffect(() => {
    boardRef.current = board
    decisionsRef.current = decisions
  }, [board, decisions])

  // A reload from disk (another session, or our own save) replaces local pins.
  const [loadedDecisions, setLoadedDecisions] = React.useState(data.decisions)
  if (loadedDecisions !== data.decisions) {
    setLoadedDecisions(data.decisions)
    setDecisions(data.decisions)
  }

  const visible = React.useMemo(() => spec.edges.filter((e) => kinds.has(e.kind)), [spec.edges, kinds])

  // ---- Nodes: positions are state (draggable), lanes wrap them ---------------
  const initialScreens = React.useMemo<ScreenNodeType[]>(() => {
    const pos = autoLayout(spec, data.layout)
    const flowIndex = new Map(spec.flows.map((f, i) => [f.id, i]))
    return spec.screens.map((screen) => ({
      id: screen.id,
      type: "screen",
      position: pos[screen.id],
      data: { screen, frameW: size.frameW, frameH: size.frameH, color: laneColor(flowIndex.get(screen.flow) ?? 0) },
      width: size.width,
      height: size.height,
      zIndex: 2,
    }))
  }, [spec, data.layout, size])

  const [screens, setScreens, onScreensChange] = useNodesState<ScreenNodeType>(initialScreens)
  React.useEffect(() => setScreens(initialScreens), [initialScreens, setScreens])

  const positions = React.useMemo(
    () => Object.fromEntries(screens.map((n) => [n.id, n.position])),
    [screens]
  )

  const lanes = React.useMemo<LaneNodeType[]>(
    () =>
      laneBoxes(spec, positions).map((box) => ({
        id: `lane:${box.flow.id}`,
        type: "lane",
        position: { x: box.x, y: box.y },
        data: {
          flow: box.flow,
          index: box.index,
          color: laneColor(box.index),
          width: box.width,
          height: box.height,
          count: spec.screens.filter((s) => s.flow === box.flow.id).length,
        },
        // Lanes are sized by us, not measured: dimension changes for them are
        // filtered out below, so hand React Flow the size up front.
        width: box.width,
        height: box.height,
        measured: { width: box.width, height: box.height },
        draggable: false,
        selectable: false,
        focusable: false,
        zIndex: 0,
        // Clicks pass through to the trigger lines and labels underneath. Empty space
        // reaches onPaneClick, which already works out which flow it is in.
        style: { pointerEvents: "none" },
      })),
    [spec, positions]
  )

  // Notes and proposed screens of the open session. Kept as their own node list
  // so dragging them is smooth; positions are saved on drop.
  const ideaNodes = React.useMemo<BrainstormNode[]>(
    () =>
      (session?.items ?? []).flatMap<BrainstormNode>((item) =>
        item.kind === "note"
          ? [{ id: `note:${item.id}`, type: "sticky", position: { x: item.x, y: item.y }, data: { item }, zIndex: 5 }]
          : item.kind === "screen"
            ? [
                {
                  id: `new:${item.id}`,
                  type: "idea",
                  position: { x: item.x, y: item.y },
                  data: { item, frameW: size.frameW, frameH: size.frameH },
                  width: size.width,
                  height: size.height,
                  zIndex: 2,
                },
              ]
            : []
      ),
    [session, size]
  )
  const [bsNodes, setBsNodes, onBsChange] = useNodesState<BrainstormNode>([])
  React.useEffect(
    () =>
      setBsNodes((cur) =>
        ideaNodes.map((n) => {
          const old = cur.find((c) => c.id === n.id)
          return old?.measured ? { ...n, measured: old.measured } : n
        })
      ),
    [ideaNodes, setBsNodes]
  )

  const nodes = React.useMemo<Node[]>(() => [...lanes, ...screens, ...bsNodes], [lanes, screens, bsNodes])

  // ---- Edges: handle sides follow the relative position of the two screens --
  const edges = React.useMemo<FlowEdgeType[]>(
    () =>
      visible.flatMap((edge) => {
        const a = positions[edge.from]
        const b = positions[edge.to]
        if (!a || !b) return []
        const [sourceHandle, targetHandle] = sides(a, b, size.width)
        const color = EDGE_STYLE[edge.kind].color
        return [
          {
            id: edge.id,
            type: "flow",
            source: edge.from,
            target: edge.to,
            sourceHandle,
            targetHandle,
            data: { edge },
            markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
            zIndex: 0,
          },
        ]
      }),
    [visible, positions, size.width]
  )

  const proposals = React.useMemo<ProposalEdgeType[]>(() => {
    const at: Record<string, { x: number; y: number }> = { ...positions }
    for (const n of bsNodes) if (n.type === "idea") at[n.id] = n.position
    return (session?.items ?? []).flatMap((item) => {
      if (item.kind !== "link" || !at[item.from] || !at[item.to]) return []
      const [sourceHandle, targetHandle] = sides(at[item.from], at[item.to], size.width)
      return [
        {
          id: `link:${item.id}`,
          type: "proposal" as const,
          source: item.from,
          target: item.to,
          sourceHandle,
          targetHandle,
          data: { item },
          markerEnd: { type: MarkerType.ArrowClosed, color: PROPOSAL_COLOR, width: 16, height: 16 },
          zIndex: 0,
        },
      ]
    })
  }, [session, positions, bsNodes, size.width])

  const allEdges = React.useMemo(() => [...edges, ...proposals], [edges, proposals])

  // ---- What is lit up -------------------------------------------------------
  const selectedScreen = selection?.type === "screen" ? selection.id : null
  const highlight = React.useMemo<Highlight | null>(() => {
    if (mode === "route" && routeFrom && routeTo) return route(routeFrom, routeTo, visible) ?? { nodes: new Set([routeFrom, routeTo]), edges: new Set() }
    if (mode === "route" && routeFrom) return { nodes: new Set([routeFrom]), edges: new Set() }
    if ((mode === "reach-down" || mode === "reach-up") && selectedScreen) {
      return reach(selectedScreen, visible, mode === "reach-down" ? "down" : "up")
    }
    if (hovered?.startsWith("edge:")) {
      const e = spec.edges.find((x) => x.id === hovered.slice(5))
      if (e) return { nodes: new Set([e.from, e.to]), edges: new Set([e.id]) }
    }
    if (hovered) return neighbours(hovered, visible)
    if (selection?.type === "edge") {
      const e = spec.edges.find((x) => x.id === selection.id)
      if (e) return { nodes: new Set([e.from, e.to]), edges: new Set([e.id]) }
    }
    if (selectedScreen) return neighbours(selectedScreen, visible)
    return null
  }, [mode, routeFrom, routeTo, selectedScreen, selection, hovered, visible, spec.edges])

  const routeMissing = mode === "route" && routeFrom && routeTo && !route(routeFrom, routeTo, visible)

  // ---- Actions ----------------------------------------------------------------
  // fitView({ nodes }) waits for a nodes update that never comes in a controlled
  // flow, so camera moves go through fitBounds with boxes we already know.
  const boundsOf = React.useCallback(
    (ids: string[]) => {
      const pts = ids.map((id) => positions[id]).filter(Boolean)
      if (!pts.length) return null
      const x = Math.min(...pts.map((p) => p.x))
      const y = Math.min(...pts.map((p) => p.y))
      return {
        x,
        y,
        width: Math.max(...pts.map((p) => p.x)) + size.width - x,
        height: Math.max(...pts.map((p) => p.y)) + size.height - y,
      }
    },
    [positions, size]
  )

  const focusNode = React.useCallback(
    (id: string) => {
      const b = boundsOf([id])
      if (b) {
        // Fit the screen to ~70% of the height, never past 100%, and shift it left
        // so it sits in the free area beside the 400px inspector.
        const zoom = Math.min(1, (window.innerHeight * 0.7) / b.height)
        const panel = window.innerWidth > 900 ? 216 / zoom : 0
        rf.setCenter(b.x + b.width / 2 + panel, b.y + b.height / 2, { zoom, duration: 450 })
      }
      setSelection({ type: "screen", id })
    },
    [rf, boundsOf]
  )

  const fitAll = React.useCallback(() => {
    const b = boundsOf(Object.keys(positions))
    if (b) rf.fitBounds({ x: b.x - 80, y: b.y - 120, width: b.width + 160, height: b.height + 200 }, { duration: 450, padding: 0.04 })
  }, [rf, boundsOf, positions])

  const fitLane = React.useCallback(
    (index: number) => {
      const flow = spec.flows[index]
      if (!flow) return
      const box = lanes.find((l) => l.id === `lane:${flow.id}`)
      if (box) {
        // Fit the lane, but never zoom past 100% on a small one.
        const zoom = Math.min(1, (window.innerWidth * 0.9) / box.data.width, (window.innerHeight * 0.82) / box.data.height)
        rf.setCenter(box.position.x + box.data.width / 2, box.position.y + box.data.height / 2, { zoom, duration: 500 })
      }
      setLane(index)
    },
    [rf, spec, lanes]
  )

  const setMode = React.useCallback(
    (next: Mode) => {
      setModeState((cur) => (cur === next ? "explore" : next))
      if (next === "route") {
        setRouteFrom(selectedScreen)
        setRouteTo(null)
      }
    },
    [selectedScreen]
  )

  const present = React.useCallback(
    (on: boolean) => {
      setPresenting(on)
      if (on) {
        document.documentElement.requestFullscreen?.().catch(() => {})
        setTimeout(() => fitLane(lane), 150)
      } else if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
    },
    [fitLane, lane]
  )

  const clear = React.useCallback(() => {
    setModeState("explore")
    setRouteFrom(null)
    setRouteTo(null)
    setSelection(null)
  }, [])

  const setDecision = React.useCallback<CanvasState["setDecision"]>(
    (key, value) => {
      const next = { ...decisionsRef.current }
      if (value) {
        const base = next[key] ?? { status: "rework" as const, note: "", progress: "open" as const, updatedAt: "" }
        next[key] = { ...base, ...value, updatedAt: new Date().toISOString() }
      } else delete next[key]
      decisionsRef.current = next
      setDecisions(next)
      fetch(`/api/projects/${project.id}/decisions`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      })
    },
    [project.id]
  )

  const saveLayout = React.useCallback(
    (moved: Node[]) => {
      const next: Layout = { ...data.layout }
      for (const n of screens) next[n.id] = n.position
      for (const n of moved) if (n.type === "screen") next[n.id] = n.position
      fetch(`/api/projects/${project.id}/layout`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      })
    },
    [data.layout, screens, project.id]
  )

  const resetLayout = React.useCallback(async () => {
    await fetch(`/api/projects/${project.id}/layout`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: "{}",
    })
    setScreens(
      initialScreens.map((n) => ({ ...n, position: autoLayout(spec, {})[n.id] }))
    )
    setTimeout(() => rf.fitView({ duration: 500, padding: 0.06 }), 50)
  }, [project.id, initialScreens, spec, setScreens, rf])

  // ---- Brainstorm actions ---------------------------------------------------------
  const saveBoard = React.useCallback(
    (next: Brainstorm) => {
      boardRef.current = next
      setBoard(next)
      fetch(`/api/projects/${project.id}/brainstorm`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      })
    },
    [project.id]
  )

  const changeItems = React.useCallback(
    (fn: (items: BrainstormItem[]) => BrainstormItem[]) => {
      if (!sessionId) return
      saveBoard({
        sessions: boardRef.current.sessions.map((x) => (x.id === sessionId ? { ...x, items: fn(x.items) } : x)),
      })
    },
    [sessionId, saveBoard]
  )

  const addItem = React.useCallback(
    (item: BrainstormItem, edit = true) => {
      changeItems((items) => [...items, item])
      if (edit) setEditing(item.id)
    },
    [changeItems]
  )

  const removeItem = React.useCallback(
    (id: string) =>
      // A proposed screen takes its paths with it.
      changeItems((items) =>
        items.filter((i) => i.id !== id && !(i.kind === "link" && (i.from === `new:${id}` || i.to === `new:${id}`)))
      ),
    [changeItems]
  )

  const setTool = React.useCallback((next: BrainstormTool) => {
    setToolState(next)
    setLinkFrom(null)
  }, [])

  const startBrainstorm = React.useCallback(() => {
    const open = [...board.sessions].reverse().find((x) => !x.endedAt)
    if (open) return setSessionId(open.id)
    const fresh = { id: newId(), title: sessionTitle(), startedAt: new Date().toISOString(), items: [] }
    saveBoard({ sessions: [...board.sessions, fresh] })
    setSessionId(fresh.id)
    setToolState("note")
  }, [board, saveBoard])

  const stopBrainstorm = React.useCallback(() => {
    setSessionId(null)
    setTool("pointer")
    setEditing(null)
  }, [setTool])

  const removed = React.useMemo(
    () => new Map((session?.items ?? []).flatMap((i) => (i.kind === "remove" ? [[i.target, i.id] as const] : []))),
    [session]
  )

  const toggleRemove = React.useCallback(
    (target: string) => {
      const existing = removed.get(target)
      if (existing) removeItem(existing)
      else addItem({ id: newId(), at: new Date().toISOString(), kind: "remove", target }, false)
    },
    [removed, removeItem, addItem]
  )

  // Notes written about a screen stack to its right, one under the other.
  const noteBeside = React.useCallback(
    (ref: string, at: { x: number; y: number }) => {
      const count = (session?.items ?? []).filter((i) => i.kind === "note" && i.on === ref).length
      return { x: at.x + size.width + 28, y: at.y + LABEL_H + count * 150 }
    },
    [session, size.width]
  )

  const flowAt = React.useCallback(
    (pt: { x: number; y: number }) =>
      lanes.find(
        (l) =>
          pt.x >= l.position.x &&
          pt.x <= l.position.x + l.data.width &&
          pt.y >= l.position.y &&
          pt.y <= l.position.y + l.data.height
      )?.data.flow.id,
    [lanes]
  )

  // Click handlers return true when a brainstorm tool used the click.
  const brainstormPane = (e: React.MouseEvent) => {
    if (!session || tool === "pointer") return false
    const pt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
    const flow = flowAt(pt)
    const at = new Date().toISOString()
    if (tool === "note") {
      addItem({ id: newId(), at, kind: "note", tone: "idea", text: "", x: pt.x, y: pt.y, on: flow ? `flow:${flow}` : undefined })
    } else if (tool === "screen") {
      addItem({ id: newId(), at, kind: "screen", name: "", flow, x: pt.x - size.width / 2, y: pt.y - size.height / 2 })
    } else if (tool === "link") setLinkFrom(null)
    return true
  }

  const brainstormNode = (e: React.MouseEvent, node: Node) => {
    if (!session || tool === "pointer") return false
    if (node.type !== "screen" && node.type !== "idea") return true
    const ref = node.type === "screen" ? `screen:${node.id}` : node.id
    const at = new Date().toISOString()
    if (tool === "note") {
      addItem({ id: newId(), at, kind: "note", tone: "idea", text: "", ...noteBeside(ref, node.position), on: ref })
    } else if (tool === "link") {
      if (!linkFrom) setLinkFrom(node.id)
      else if (linkFrom !== node.id) {
        addItem({ id: newId(), at, kind: "link", from: linkFrom, to: node.id, trigger: "" })
        setLinkFrom(null)
      }
    } else if (tool === "remove" && node.type === "screen") toggleRemove(ref)
    return true
  }

  const brainstormEdge = (e: React.MouseEvent, edgeId: string, type?: string) => {
    if (!session || tool === "pointer") return false
    if (type !== "flow") return true
    if (tool === "note") {
      const pt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
      addItem({ id: newId(), at: new Date().toISOString(), kind: "note", tone: "idea", text: "", x: pt.x + 16, y: pt.y + 16, on: `edge:${edgeId}` })
    } else if (tool === "remove") toggleRemove(`edge:${edgeId}`)
    return true
  }

  const setPreview = React.useCallback((screenId: string, stateId: string | null) => {
    setPreviewState((cur) => {
      const next = { ...cur }
      if (stateId) next[screenId] = stateId
      else delete next[screenId]
      return next
    })
  }, [])

  const select = React.useCallback((s: Selection) => {
    setSelection(s)
    if (!s) setModeState("explore")
  }, [])

  React.useEffect(() => {
    const focus = initial.focus
    if (focus && spec.screens.some((s) => s.id === focus)) setTimeout(() => focusNode(focus), 120)
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const h = new URLSearchParams()
    if (selectedScreen) h.set("focus", selectedScreen)
    if (mode === "reach-down" || mode === "reach-up") h.set("mode", mode)
    if (mode === "route" && routeFrom && routeTo) h.set("route", `${routeFrom}~${routeTo}`)
    if (kinds.size !== EDGE_KINDS.length) h.set("lens", [...kinds].join("~"))
    const next = h.toString()
    window.history.replaceState(null, "", next ? `#${next}` : window.location.pathname)
  }, [selectedScreen, mode, routeFrom, routeTo, kinds])

  // ---- Keyboard ---------------------------------------------------------------
  const [finderOpen, setFinderOpen] = React.useState(false)
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setFinderOpen(true)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === "b") return sessionId ? stopBrainstorm() : startBrainstorm()
      if (sessionId) {
        const tools: Record<string, BrainstormTool> = { v: "pointer", n: "note", s: "screen", c: "link", x: "remove" }
        if (tools[k]) return setTool(tools[k])
        if (k === "escape" && (tool !== "pointer" || linkFrom)) return setTool("pointer")
      }
      if (k === "/") {
        e.preventDefault()
        setFinderOpen(true)
      } else if (k === "escape") {
        if (presenting) present(false)
        else clear()
      } else if (k === "f") present(!presenting)
      else if (k === "r") setMode("route")
      else if (k === "t") setAllLabels((v) => !v)
      else if (k === "i" && selectedScreen) setMode("reach-up")
      else if (k === "o" && selectedScreen) setMode("reach-down")
      else if (presenting && (k === "arrowright" || k === "arrowdown")) fitLane(Math.min(lane + 1, spec.flows.length - 1))
      else if (presenting && (k === "arrowleft" || k === "arrowup")) fitLane(Math.max(lane - 1, 0))
      else if (/^[1-9]$/.test(k)) fitLane(Number(k) - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [
    clear,
    setMode,
    selectedScreen,
    presenting,
    present,
    lane,
    fitLane,
    spec.flows.length,
    sessionId,
    startBrainstorm,
    stopBrainstorm,
    setTool,
    tool,
    linkFrom,
  ])


  const changed = React.useMemo(
    () =>
      new Set(
        data.history.filter((h) => !h.reviewed && !reviewed.has(historyKey(h))).map((h) => `${h.screen}/${h.state}`)
      ),
    [data.history, reviewed]
  )

  const markReviewed = React.useCallback(
    (entries: HistoryEntry[]) => {
      const keys = entries.map(historyKey)
      setReviewed((cur) => new Set([...cur, ...keys]))
      fetch(`/api/projects/${project.id}/history`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reviewed: keys }),
      })
    },
    [project.id]
  )

  const ctx: CanvasState = {
    spec,
    decisions,
    setDecision,
    history: data.history,
    changed,
    markReviewed,
    openViewer: (screenId, stateId, tab) => setViewer({ screenId, stateId, tab: tab ?? "pins" }),
    asset: (rel) => `/api/projects/${project.id}/file/${rel}?v=${data.version}`,
    hovered,
    setHovered,
    selection,
    select,
    mode,
    setMode,
    routeFrom,
    focusNode,
    projectPath: project.path,
    highlight,
    preview,
    setPreview,
    showLabels: allLabels && zoom > 0.45,
    brainstorm: session
      ? ({
          session,
          tool,
          setTool,
          linkFrom,
          editing,
          setEditing,
          update: (id, patch) =>
            changeItems((items) => items.map((i) => (i.id === id ? ({ ...i, ...patch } as BrainstormItem) : i))),
          remove: removeItem,
          removed,
        } satisfies BrainstormState)
      : null,
  }

  const toolbar: ToolbarProps = {
    project,
    problems: data.problems,
    live,
    kinds,
    setKinds,
    finderOpen,
    setFinderOpen,
    presenting,
    setPresenting: present,
    fitLane,
    lane,
    resetLayout,
    fitAll,
    allLabels,
    setAllLabels,
    brainstorming: Boolean(session),
    toggleBrainstorm: () => (session ? stopBrainstorm() : startBrainstorm()),
    routeHint:
      mode === "route"
        ? !routeFrom
          ? "Click the screen the user starts on"
          : !routeTo
            ? "Now click the screen they want to reach"
            : routeMissing
              ? "No path between these screens with the current lens"
              : `${highlight?.edges.size ?? 0} ${highlight?.edges.size === 1 ? "step" : "steps"} from ${name(spec, routeFrom)} to ${name(spec, routeTo)}`
        : mode === "reach-down" && selectedScreen
          ? `Every way out of ${name(spec, selectedScreen)}`
          : mode === "reach-up" && selectedScreen
            ? `Every way into ${name(spec, selectedScreen)}`
            : null,
    clear,
  }

  return (
    <CanvasContext.Provider value={ctx}>
      <div className="relative h-svh w-full overflow-hidden bg-background">
        <ReactFlow
          nodes={nodes}
          edges={allEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={(changes) => {
            const id = (c: NodeChange) => ("id" in c ? String(c.id) : "")
            onBsChange(changes.filter((c) => isBrainstormNode(id(c))) as NodeChange<BrainstormNode>[])
            onScreensChange(
              changes.filter((c) => !id(c).startsWith("lane:") && !isBrainstormNode(id(c))) as NodeChange<ScreenNodeType>[]
            )
          }}
          onNodeDragStop={(_, __, moved) => {
            const ideas = moved.filter((n) => isBrainstormNode(n.id))
            if (ideas.length) {
              const at = new Map(ideas.map((n) => [n.id.slice(n.id.indexOf(":") + 1), n.position]))
              changeItems((items) =>
                items.map((i) => ((i.kind === "note" || i.kind === "screen") && at.has(i.id) ? { ...i, ...at.get(i.id)! } : i))
              )
            }
            if (moved.some((n) => n.type === "screen")) saveLayout(moved)
          }}
          onNodeClick={(e, node) => {
            if (brainstormNode(e, node)) return
            if (node.type !== "screen") return
            if (mode === "route") {
              if (!routeFrom || routeTo) {
                setRouteFrom(node.id)
                setRouteTo(null)
              } else setRouteTo(node.id)
              return
            }
            setSelection({ type: "screen", id: node.id })
          }}
          onEdgeClick={(e, edge) => {
            if (brainstormEdge(e, edge.id, edge.type) || edge.type !== "flow") return
            setSelection({ type: "edge", id: edge.id })
          }}
          onEdgeMouseEnter={(_, edge) => edge.type === "flow" && setHovered(`edge:${edge.id}`)}
          onEdgeMouseLeave={() => setHovered(null)}
          onPaneClick={(e) => {
            if (brainstormPane(e)) return
            if (mode === "explore") setSelection(null)
          }}
          fitView
          fitViewOptions={{ padding: 0.06 }}
          minZoom={0.05}
          maxZoom={2.5}
          nodesConnectable={false}
          elementsSelectable={false}
          className="userflow-canvas"
        >
          <Background variant={BackgroundVariant.Dots} gap={28} size={1.4} color="var(--grid)" />
          {!presenting && (
            <MiniMap
              pannable
              zoomable
              className="!rounded-2xl !border !border-border !bg-popover max-md:!hidden"
              maskColor="color-mix(in srgb, var(--background) 70%, transparent)"
              nodeColor={(n) => (n.type === "lane" ? "transparent" : "var(--muted-foreground)")}
              nodeStrokeColor={(n) => (n.type === "lane" ? (n.data as { color: string }).color : "transparent")}
              nodeStrokeWidth={8}
              nodeBorderRadius={12}
            />
          )}
        </ReactFlow>
        <Toolbar {...toolbar} />
        {session && (
          <BrainstormDock
            sessions={board.sessions}
            presenting={presenting}
            onSwitch={(id) => {
              saveBoard({ sessions: board.sessions.map((x) => (x.id === id ? { ...x, endedAt: undefined } : x)) })
              setSessionId(id)
            }}
            onNew={() => {
              const fresh = { id: newId(), title: sessionTitle(), startedAt: new Date().toISOString(), items: [] }
              saveBoard({ sessions: [...board.sessions, fresh] })
              setSessionId(fresh.id)
            }}
            onEnd={() => {
              saveBoard({
                sessions: board.sessions.map((x) => (x.id === session.id ? { ...x, endedAt: new Date().toISOString() } : x)),
              })
              stopBrainstorm()
            }}
          />
        )}
        {!presenting && <Inspector />}
        {viewer && <ScreenViewer target={viewer} onClose={() => setViewer(null)} />}
      </div>
    </CanvasContext.Provider>
  )
}

function name(spec: FlowSpec, id: string | null) {
  return spec.screens.find((s) => s.id === id)?.name ?? "?"
}
