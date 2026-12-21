import type { FlowSpec, Layout, Screen } from "@/lib/spec"

// Geometry of one screen node: frame label on top, the device frame, the state
// strip underneath. The frame keeps the project's viewport ratio.
export function nodeSize(spec: FlowSpec) {
  const { width, height } = spec.project.viewport
  const frameW = spec.project.platform === "mobile" ? 200 : 360
  const frameH = Math.round((frameW * height) / width)
  return { frameW, frameH, width: frameW, height: LABEL_H + frameH + STRIP_H }
}

export const LABEL_H = 36
export const STRIP_H = 52
const COL_GAP = 150
const ROW_GAP = 64
export const LANE_PAD = { x: 48, top: 104, bottom: 40 }
const LANE_GAP = 120

// Auto layout: one lane per flow. Inside a lane, columns follow the step depth
// from the flow's entry screen, so the happy path reads left to right. Lanes are
// then packed into rows (spec order) so the whole map sits in a wide, screen-like
// rectangle instead of one tall strip. Dragged positions from layout.json win.
export function autoLayout(spec: FlowSpec, saved: Layout) {
  const size = nodeSize(spec)
  const lanes = spec.flows.flatMap((flow) => {
    const screens = spec.screens.filter((s) => s.flow === flow.id)
    if (!screens.length) return []
    const depth = depths(spec, screens)
    const columns = new Map<number, Screen[]>()
    for (const s of screens) {
      const d = depth.get(s.id)!
      if (!columns.has(d)) columns.set(d, [])
      columns.get(d)!.push(s)
    }
    const local: Record<string, { x: number; y: number }> = {}
    for (const [d, col] of columns) {
      col.forEach((s, i) => {
        local[s.id] = { x: LANE_PAD.x + d * (size.width + COL_GAP), y: LANE_PAD.top + i * (size.height + ROW_GAP) }
      })
    }
    const cols = columns.size
    const rows = Math.max(...[...columns.values()].map((c) => c.length))
    return [
      {
        local,
        width: LANE_PAD.x * 2 + cols * size.width + (cols - 1) * COL_GAP,
        height: LANE_PAD.top + rows * size.height + (rows - 1) * ROW_GAP + LANE_PAD.bottom,
      },
    ]
  })

  // Shelf packing toward a 16:10 canvas.
  const area = lanes.reduce((a, l) => a + l.width * l.height, 0)
  const maxRow = Math.max(...lanes.map((l) => l.width), Math.sqrt(area * 1.6) * 1.15)
  const positions: Record<string, { x: number; y: number }> = {}
  let x = 0
  let y = 0
  let rowH = 0
  for (const lane of lanes) {
    if (x > 0 && x + lane.width > maxRow) {
      x = 0
      y += rowH + LANE_GAP
      rowH = 0
    }
    for (const [id, p] of Object.entries(lane.local)) positions[id] = { x: x + p.x, y: y + p.y }
    x += lane.width + LANE_GAP
    rowH = Math.max(rowH, lane.height)
  }

  for (const [id, pos] of Object.entries(saved)) if (positions[id]) positions[id] = pos
  return positions
}

function depths(spec: FlowSpec, screens: Screen[]) {
  const ids = new Set(screens.map((s) => s.id))
  const inner = spec.edges.filter((e) => ids.has(e.from) && ids.has(e.to) && e.kind !== "back")
  const incoming = new Set(inner.map((e) => e.to))
  const roots = screens.filter((s) => s.entry).map((s) => s.id)
  if (!roots.length) roots.push(...screens.filter((s) => !incoming.has(s.id)).map((s) => s.id))
  if (!roots.length) roots.push(screens[0].id)

  const depth = new Map<string, number>()
  const queue = roots.map((id) => {
    depth.set(id, 0)
    return id
  })
  while (queue.length) {
    const cur = queue.shift()!
    for (const e of inner) {
      if (e.from !== cur || depth.has(e.to)) continue
      depth.set(e.to, depth.get(cur)! + 1)
      queue.push(e.to)
    }
  }
  // Screens nothing in the flow leads to (entered from another flow) start a new column.
  let max = Math.max(-1, ...depth.values())
  for (const s of screens) if (!depth.has(s.id)) depth.set(s.id, ++max)
  return depth
}

// Lane rectangles always wrap their screens, so dragging a screen stretches its lane.
export function laneBoxes(
  spec: FlowSpec,
  positions: Record<string, { x: number; y: number }>
) {
  const size = nodeSize(spec)
  return spec.flows.flatMap((flow, index) => {
    const pts = spec.screens.filter((s) => s.flow === flow.id).map((s) => positions[s.id])
    if (!pts.length) return []
    const minX = Math.min(...pts.map((p) => p.x)) - LANE_PAD.x
    const minY = Math.min(...pts.map((p) => p.y)) - LANE_PAD.top
    const maxX = Math.max(...pts.map((p) => p.x)) + size.width + LANE_PAD.x
    const maxY = Math.max(...pts.map((p) => p.y)) + size.height + LANE_PAD.bottom
    return [{ flow, index, x: minX, y: minY, width: maxX - minX, height: maxY - minY }]
  })
}
