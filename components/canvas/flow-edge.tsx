"use client"

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge as RFEdge,
  type EdgeProps,
} from "@xyflow/react"

import { useCanvas } from "@/components/canvas/canvas-context"
import type { Edge } from "@/lib/spec"
import { cn } from "@/lib/utils"
import { DECISION_STYLE, EDGE_STYLE } from "@/lib/visual"

export type FlowEdgeData = { edge: Edge }
export type FlowEdgeType = RFEdge<FlowEdgeData, "flow">

export function FlowEdge(props: EdgeProps<FlowEdgeType>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props
  const canvas = useCanvas()
  const edge = data!.edge
  const style = EDGE_STYLE[edge.kind]
  const { highlight, selection, hovered } = canvas

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 12,
    offset: 28,
  })

  const lit = highlight?.edges.has(id)
  const dim = highlight && !lit
  const selected = selection?.type === "edge" && selection.id === id
  const isHovered = hovered === `edge:${id}`
  const step = highlight?.order?.get(id)
  const showLabel = !dim && (canvas.showLabels || lit || selected || isHovered || canvas.brainstorm?.removed.has(`edge:${id}`))
  const decision = canvas.decisions[`edge:${id}`]
  const toRemove = canvas.brainstorm?.removed.has(`edge:${id}`)

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={22}
        style={{
          stroke: toRemove ? "var(--destructive)" : style.color,
          strokeWidth: lit || selected || isHovered ? 4 : 2,
          strokeDasharray: style.dashed ? "6 6" : undefined,
          opacity: dim ? 0.07 : 1,
          transition: "opacity 200ms ease-out, stroke-width 150ms",
        }}
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className={cn(
              "nodrag nopan pointer-events-auto absolute flex max-w-56 items-center gap-1.5 rounded-md border bg-popover px-2.5 py-1 text-xs font-semibold text-popover-foreground transition-colors duration-150 hover:border-foreground",
              selected ? "border-foreground ring-3 ring-signal" : toRemove ? "border-destructive" : "border-border"
            )}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              boxShadow: "var(--panel-shadow)",
            }}
            onMouseEnter={() => canvas.setHovered(`edge:${id}`)}
            onMouseLeave={() => canvas.setHovered(null)}
            onClick={(e) => {
              e.stopPropagation()
              canvas.select({ type: "edge", id })
            }}
          >
            {step ? (
              <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-info text-[10px] font-bold text-background tabular-nums">
                {step}
              </span>
            ) : (
              <span className="size-2 shrink-0 rounded-full" style={{ background: style.color }} />
            )}
            <span className={cn("truncate", toRemove && "line-through")}>{edge.trigger}</span>
            {toRemove && <span className="shrink-0 text-[11px] font-bold text-destructive">Remove?</span>}
            {decision && (
              <span className="size-2 shrink-0 rounded-full" style={{ background: DECISION_STYLE[decision.status].color }} />
            )}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
