"use client"

import type { Node, NodeProps } from "@xyflow/react"

import { useCanvas } from "@/components/canvas/canvas-context"
import type { Flow } from "@/lib/spec"

export type LaneNodeData = { flow: Flow; index: number; color: string; width: number; height: number; count: number }
export type LaneNodeType = Node<LaneNodeData, "lane">

// A flow lane is a metro line: a numbered bullet, the name, and the line running on
// to its last stop at the right edge.
export function LaneNode({ data }: NodeProps<LaneNodeType>) {
  const { highlight } = useCanvas()
  const { flow, index, color, width, height, count } = data
  return (
    <div
      className="pointer-events-none rounded-2xl border transition-opacity duration-200"
      style={{
        width,
        height,
        opacity: highlight ? 0.45 : 1,
        borderColor: `color-mix(in srgb, ${color} 30%, var(--border))`,
        background: `color-mix(in srgb, ${color} 4%, transparent)`,
      }}
    >
      <div className="flex items-center gap-4 px-8 pt-6">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-full text-xl font-extrabold tabular-nums"
          style={{ color: "var(--line-foreground)", background: color }}
        >
          {index + 1}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-2xl leading-tight font-extrabold tracking-tight text-foreground">{flow.name}</span>
          <span className="truncate text-sm text-muted-foreground">
            {count} {count === 1 ? "screen" : "screens"}
            {flow.description ? ` - ${flow.description}` : ""}
          </span>
        </div>
        <span className="flex min-w-10 flex-1 items-center">
          <span className="h-1.5 flex-1" style={{ background: color }} />
          <span className="-ml-1 size-5 shrink-0 rounded-full border-[5px] bg-background" style={{ borderColor: color }} />
        </span>
      </div>
    </div>
  )
}
