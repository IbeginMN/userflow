"use client"

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Handle,
  Position,
  type Edge as RFEdge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import * as React from "react"
import { toast } from "sonner"

import { useCanvas, type BrainstormTool } from "@/components/canvas/canvas-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { describe, nameOf, NOTE_STYLE, PROPOSAL_COLOR, summaryText } from "@/lib/brainstorm"
import {
  IconArrowsJoin,
  IconBan,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconNotes,
  IconPin,
  IconPlayerStop,
  IconPlus,
  IconPointer,
  IconSquarePlus,
  IconNote,
  IconX,
} from "@/lib/icons"
import { LABEL_H, STRIP_H } from "@/lib/layout"
import { NOTE_TONES, type BrainstormItem, type BrainstormSession } from "@/lib/spec"
import { cn } from "@/lib/utils"

type Note = Extract<BrainstormItem, { kind: "note" }>
type NewScreen = Extract<BrainstormItem, { kind: "screen" }>
type Link = Extract<BrainstormItem, { kind: "link" }>

export type StickyNodeType = Node<{ item: Note }, "sticky">
export type IdeaNodeType = Node<{ item: NewScreen; frameW: number; frameH: number }, "idea">
export type ProposalEdgeType = RFEdge<{ item: Link }, "proposal">

const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`

// A text field that saves on blur or Enter and drops the item if left empty.
function InlineField({
  value,
  placeholder,
  multiline,
  className,
  onCommit,
}: {
  value: string
  placeholder: string
  multiline?: boolean
  className?: string
  onCommit: (text: string) => void
}) {
  const [text, setText] = React.useState(value)
  const ref = React.useRef<HTMLTextAreaElement & HTMLInputElement>(null)
  // React Flow keeps a new node hidden until it is measured, and a hidden field
  // can't take focus, so focus once it is on screen.
  React.useEffect(() => {
    const t = setTimeout(() => {
      ref.current?.focus()
      ref.current?.select()
    }, 60)
    return () => clearTimeout(t)
  }, [])
  const props = {
    ref,
    value: text,
    placeholder,
    className: cn("nodrag nopan nowheel w-full resize-none bg-transparent outline-none placeholder:text-muted-foreground", className),
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setText(e.target.value),
    onBlur: () => onCommit(text.trim()),
    onKeyDown: (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") {
        e.preventDefault()
        ;(e.target as HTMLElement).blur()
      }
    },
  }
  return multiline ? <textarea rows={3} {...props} /> : <input {...props} />
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="nodrag grid size-6 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-0 transition-[opacity,background] duration-150 group-hover/item:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
    >
      <IconX size={14} />
    </button>
  )
}

// ---- Sticky note ------------------------------------------------------------

export function StickyNode({ data }: NodeProps<StickyNodeType>) {
  const canvas = useCanvas()
  const bs = canvas.brainstorm
  const { item } = data
  if (!bs) return null
  const style = NOTE_STYLE[item.tone]
  const editing = bs.editing === item.id
  return (
    <div
      className="group/item flex w-64 flex-col gap-2 rounded-2xl border p-3"
      style={{
        borderColor: tint(style.color, 45),
        background: `color-mix(in srgb, ${style.color} 12%, var(--popover))`,
        boxShadow: "var(--panel-shadow)",
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        bs.setEditing(item.id)
      }}
    >
      <div className="flex items-center gap-1">
        {NOTE_TONES.map((tone) => (
          <button
            key={tone}
            type="button"
            className={cn(
              "nodrag rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors duration-150",
              tone === item.tone ? "text-background" : "text-muted-foreground hover:text-foreground"
            )}
            style={tone === item.tone ? { background: NOTE_STYLE[tone].color } : undefined}
            onClick={(e) => {
              e.stopPropagation()
              bs.update(item.id, { tone })
            }}
          >
            {NOTE_STYLE[tone].label}
          </button>
        ))}
        <span className="ml-auto" />
        <DeleteButton label="Delete note" onClick={() => bs.remove(item.id)} />
      </div>
      {editing ? (
        <InlineField
          multiline
          value={item.text}
          placeholder="What did the team say?"
          className="text-base leading-snug text-foreground"
          onCommit={(text) => {
            bs.setEditing(null)
            if (text) bs.update(item.id, { text })
            else if (!item.text) bs.remove(item.id)
          }}
        />
      ) : (
        <p className="text-base leading-snug whitespace-pre-wrap text-foreground">{item.text}</p>
      )}
      <span className="truncate text-xs text-muted-foreground">
        On {nameOf(item.on, canvas.spec, bs.session.items)}
      </span>
    </div>
  )
}

// ---- Proposed screen -----------------------------------------------------------

const hidden = "!size-2 !min-w-0 !border-0 !bg-transparent"

export function IdeaNode({ data, id }: NodeProps<IdeaNodeType>) {
  const canvas = useCanvas()
  const bs = canvas.brainstorm
  const { item, frameW, frameH } = data
  if (!bs) return null
  const editing = bs.editing === item.id
  const linking = bs.linkFrom === id
  const radius = frameW < 260 ? 26 : 14
  return (
    <div
      className="group/item relative"
      style={{ width: frameW }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        bs.setEditing(item.id)
      }}
    >
      <Handle id="l" type="target" position={Position.Left} className={hidden} style={{ top: LABEL_H + frameH / 2 }} />
      <Handle id="r" type="source" position={Position.Right} className={hidden} style={{ top: LABEL_H + frameH / 2 }} />
      <Handle id="ls" type="source" position={Position.Left} className={hidden} style={{ top: LABEL_H + frameH / 2 + 24 }} />
      <Handle id="rt" type="target" position={Position.Right} className={hidden} style={{ top: LABEL_H + frameH / 2 + 24 }} />
      <Handle id="t" type="target" position={Position.Top} className={hidden} style={{ top: LABEL_H }} />
      <Handle id="b" type="source" position={Position.Bottom} className={hidden} style={{ top: LABEL_H + frameH }} />

      <div className="flex items-end justify-between gap-2 pb-2" style={{ height: LABEL_H }}>
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="size-2 shrink-0 rounded-full" style={{ background: PROPOSAL_COLOR }} />
          <span className="truncate text-sm font-semibold text-foreground">{item.name || "Untitled screen"}</span>
        </div>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{ color: PROPOSAL_COLOR, background: tint(PROPOSAL_COLOR, 14) }}
        >
          Proposed
        </span>
      </div>

      <div
        className="flex flex-col items-center justify-center gap-3 border-2 border-dashed p-5 text-center transition-shadow duration-150"
        style={{
          height: frameH,
          borderRadius: radius,
          borderColor: PROPOSAL_COLOR,
          background: `repeating-linear-gradient(135deg, transparent 0 10px, ${tint(PROPOSAL_COLOR, 6)} 10px 20px), var(--popover)`,
          boxShadow: linking ? `0 0 0 3px ${tint(PROPOSAL_COLOR, 45)}` : undefined,
        }}
      >
        <IconSquarePlus size={28} stroke={1.6} style={{ color: PROPOSAL_COLOR }} />
        {editing ? (
          <InlineField
            value={item.name}
            placeholder="Screen name"
            className="text-center text-base font-semibold text-foreground"
            onCommit={(name) => {
              bs.setEditing(null)
              if (name) bs.update(item.id, { name })
              else if (!item.name) bs.remove(item.id)
            }}
          />
        ) : (
          <span className="text-base font-semibold text-foreground">{item.name || "Untitled screen"}</span>
        )}
        <span className="text-xs text-muted-foreground">New screen from the team</span>
      </div>

      <div className="flex items-center justify-between gap-2" style={{ height: STRIP_H }}>
        <span className="truncate text-xs text-muted-foreground">Double-click to rename</span>
        <DeleteButton label="Delete proposed screen" onClick={() => bs.remove(item.id)} />
      </div>
    </div>
  )
}

// ---- Proposed path ------------------------------------------------------------

export function ProposalEdge(props: EdgeProps<ProposalEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props
  const canvas = useCanvas()
  const bs = canvas.brainstorm
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
    offset: 28,
  })
  if (!bs || !data) return null
  const { item } = data
  const editing = bs.editing === item.id
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={{ stroke: PROPOSAL_COLOR, strokeWidth: 2.5, strokeDasharray: "8 6" }} />
      <EdgeLabelRenderer>
        <div
          className="group/item nodrag nopan pointer-events-auto absolute flex max-w-64 items-center gap-1.5 rounded-full border-2 bg-popover py-1 pr-1 pl-3 text-sm font-medium text-foreground"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            borderColor: PROPOSAL_COLOR,
            boxShadow: "var(--panel-shadow)",
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            bs.setEditing(item.id)
          }}
        >
          {editing ? (
            <InlineField
              value={item.trigger}
              placeholder="What does the user do?"
              className="min-w-44"
              onCommit={(trigger) => {
                bs.setEditing(null)
                bs.update(item.id, { trigger })
              }}
            />
          ) : (
            <span className="truncate">{item.trigger || "Unnamed path"}</span>
          )}
          <DeleteButton label="Delete proposed path" onClick={() => bs.remove(item.id)} />
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

// ---- Dock -----------------------------------------------------------------------

const TOOLS: { tool: BrainstormTool; label: string; key: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { tool: "pointer", label: "Select and move", key: "V", icon: IconPointer },
  { tool: "note", label: "Note", key: "N", icon: IconNote },
  { tool: "screen", label: "New screen", key: "S", icon: IconSquarePlus },
  { tool: "link", label: "New path", key: "C", icon: IconArrowsJoin },
  { tool: "remove", label: "Propose removing", key: "X", icon: IconBan },
]

export function toolHint(tool: BrainstormTool, linkFrom: string | null) {
  if (tool === "note") return "Click a screen, a trigger or empty space to write a note"
  if (tool === "screen") return "Click inside a flow to place a new screen"
  if (tool === "link") return linkFrom ? "Now click the screen it leads to" : "Click the screen the new path starts from"
  if (tool === "remove") return "Click a screen or trigger the team wants gone. Click again to undo"
  return null
}

export function BrainstormDock({
  sessions,
  presenting,
  onSwitch,
  onNew,
  onEnd,
}: {
  sessions: BrainstormSession[]
  presenting: boolean
  onSwitch: (id: string) => void
  onNew: () => void
  onEnd: () => void
}) {
  const canvas = useCanvas()
  const bs = canvas.brainstorm
  if (!bs) return null
  const hint = toolHint(bs.tool, bs.linkFrom)
  const count = bs.session.items.length
  return (
    <div
      className={cn(
        "absolute left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 max-md:w-[calc(100%-2rem)]",
        presenting ? "bottom-24" : "bottom-6 max-lg:bottom-20 max-md:bottom-32"
      )}
    >
      {hint && (
        <div className="panel rounded-full px-4 py-2 text-sm font-medium text-foreground">
          {hint} <Kbd className="ml-1">Esc</Kbd>
        </div>
      )}
      <div className="panel flex items-center gap-1 rounded-xl p-1.5 max-md:w-full max-md:flex-wrap max-md:justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" className="gap-2 pr-3 pl-3.5">
              <span className="size-2 animate-pulse rounded-full" style={{ background: PROPOSAL_COLOR }} />
              <span className="max-w-48 truncate">{bs.session.title}</span>
              <IconChevronDown size={14} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-72">
            <DropdownMenuLabel>Sessions</DropdownMenuLabel>
            {[...sessions].reverse().map((s) => (
              <DropdownMenuItem key={s.id} onSelect={() => onSwitch(s.id)}>
                <span className="truncate">{s.title}</span>
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">{s.items.length}</span>
                {s.id === bs.session.id && <IconCheck size={14} />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onNew}>
              <IconPlus size={14} /> New session
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="mx-1 h-6 w-px bg-border" />

        {TOOLS.map(({ tool, label, key, icon: Icon }) => (
          <Tooltip key={tool}>
            <TooltipTrigger asChild>
              <Button
                variant={bs.tool === tool ? "default" : "secondary"}
                size="icon"
                aria-label={label}
                aria-pressed={bs.tool === tool}
                onClick={() => bs.setTool(tool)}
              >
                <Icon size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              {label}
              <Kbd>{key}</Kbd>
            </TooltipContent>
          </Tooltip>
        ))}

        <div className="mx-1 h-6 w-px bg-border" />

        <SessionSummary count={count} />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="secondary" size="icon" aria-label="End brainstorm" onClick={onEnd}>
              <IconPlayerStop size={18} />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            End brainstorm <Kbd>B</Kbd>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

function SessionSummary({ count }: { count: number }) {
  const canvas = useCanvas()
  const bs = canvas.brainstorm!
  const { spec, decisions } = canvas
  const items = bs.session.items
  const pinned = (i: BrainstormItem) => Boolean(decisions[`idea:${i.id}`])
  const pinnable = items.filter((i) => !pinned(i) && !(i.kind === "note" && !i.text.trim()))

  function pin(list: BrainstormItem[]) {
    for (const i of list) {
      const d = describe(i, spec, items)
      canvas.setDecision(`idea:${i.id}`, {
        status: i.kind === "note" && i.tone === "question" ? "question" : "rework",
        note: d.pin,
        progress: "open",
        idea: { title: d.title, screen: d.screen },
      })
    }
  }

  const groups = [
    { title: "Flow changes", list: items.filter((i) => i.kind !== "note") },
    ...NOTE_TONES.map((tone) => ({
      title: `${NOTE_STYLE[tone].label}s`,
      list: items.filter((i) => i.kind === "note" && i.tone === tone),
    })),
  ]

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="gap-1.5 px-3" aria-label="Session notes">
          <IconNotes size={18} />
          <span className="tabular-nums">{count}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-[440px] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">What the team said</span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={!items.length}
              onClick={async () => {
                await navigator.clipboard.writeText(summaryText(bs.session, spec))
                toast.success("Summary copied", { description: "Paste it into chat or a doc." })
              }}
            >
              <IconCopy /> Copy summary
            </Button>
            <Button
              size="sm"
              disabled={!pinnable.length}
              onClick={() => {
                pin(pinnable)
                toast.success(`${pinnable.length} ${pinnable.length === 1 ? "pin" : "pins"} added`, {
                  description: "They are in Your pins, ready for Copy handoff.",
                })
              }}
            >
              <IconPin /> Pin all
            </Button>
          </div>
        </div>
        <div className="flex max-h-[56vh] flex-col overflow-y-auto p-2">
          {!items.length && (
            <p className="px-2 py-3 text-sm leading-relaxed text-muted-foreground">
              Nothing yet. Pick the note tool (N) and click a screen to write down what someone says.
            </p>
          )}
          {groups.map(({ title, list }) =>
            list.length ? (
              <section key={title} className="flex flex-col gap-0.5 pb-2">
                <h4 className="px-3 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground">
                  {title} <span className="tabular-nums">{list.length}</span>
                </h4>
                {list.map((i) => {
                  const d = describe(i, spec, items)
                  const color = i.kind === "note" ? NOTE_STYLE[i.tone].color : i.kind === "remove" ? "var(--destructive)" : PROPOSAL_COLOR
                  return (
                    <div key={i.id} className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-muted">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: color }} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="line-clamp-2 text-sm font-medium text-foreground">{d.title}</span>
                        <span className="truncate text-xs text-muted-foreground">{d.where}</span>
                      </span>
                      {pinned(i) ? (
                        <span className="flex shrink-0 items-center gap-1 pt-1 text-xs font-medium text-success">
                          <IconCheck size={14} /> Pinned
                        </span>
                      ) : (
                        <Button size="sm" variant="secondary" className="shrink-0" onClick={() => pin([i])}>
                          <IconPin /> Pin
                        </Button>
                      )}
                    </div>
                  )
                })}
              </section>
            ) : null
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
