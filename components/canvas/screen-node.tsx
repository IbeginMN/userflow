"use client"

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react"
import * as React from "react"

import { useCanvas } from "@/components/canvas/canvas-context"
import { spotColor } from "@/components/canvas/screen-viewer"
import { IconCheck, IconCircleDashed, IconDeviceMobile, IconTool } from "@/lib/icons"
import { LABEL_H, STRIP_H } from "@/lib/layout"
import type { Screen } from "@/lib/spec"
import { cn } from "@/lib/utils"
import { DECISION_STYLE, STATE_DOT, coverState } from "@/lib/visual"

export type ScreenNodeData = { screen: Screen; frameW: number; frameH: number; color: string }
export type ScreenNodeType = Node<ScreenNodeData, "screen">

const hidden = "!size-2 !min-w-0 !border-0 !bg-transparent"

export function ScreenNode({ data }: NodeProps<ScreenNodeType>) {
  const { screen, frameW, frameH, color } = data
  const canvas = useCanvas()
  const { highlight, selection, hovered, preview, decisions, routeFrom } = canvas

  const dim = highlight && !highlight.nodes.has(screen.id)
  const selected = selection?.type === "screen" && selection.id === screen.id
  const isHovered = hovered === screen.id
  const state = screen.states.find((s) => s.id === preview[screen.id]) ?? coverState(screen)
  const decision = decisions[`screen:${screen.id}`]
  const stateCount = screen.states.length
  const spots = Object.entries(decisions).filter(
    ([key, d]) => key.startsWith(`spot:${screen.id}:`) && d.spot?.state === state.id
  )
  const isChanged = canvas.changed.has(`${screen.id}/${state.id}`)
  const toRemove = canvas.brainstorm?.removed.has(`screen:${screen.id}`)
  const linking = canvas.brainstorm?.linkFrom === screen.id
  const done = decision && decision.status !== "approved" && decision.progress === "done"
  const radius = frameW < 260 ? 26 : 14

  return (
    <div
      className="group/screen relative transition-opacity duration-200 ease-out"
      style={{ width: frameW, opacity: dim ? 0.16 : 1 }}
      onMouseEnter={() => canvas.setHovered(screen.id)}
      onMouseLeave={() => canvas.setHovered(null)}
      onDoubleClick={() => canvas.openViewer(screen.id, state.id)}
    >
      <Handle id="l" type="target" position={Position.Left} className={hidden} style={{ top: LABEL_H + frameH / 2 }} />
      <Handle id="r" type="source" position={Position.Right} className={hidden} style={{ top: LABEL_H + frameH / 2 }} />
      <Handle id="ls" type="source" position={Position.Left} className={hidden} style={{ top: LABEL_H + frameH / 2 + 24 }} />
      <Handle id="rt" type="target" position={Position.Right} className={hidden} style={{ top: LABEL_H + frameH / 2 + 24 }} />
      <Handle id="t" type="target" position={Position.Top} className={hidden} style={{ top: LABEL_H }} />
      <Handle id="b" type="source" position={Position.Bottom} className={hidden} style={{ top: LABEL_H + frameH }} />

      {/* Frame label, Figma style: name left, route right */}
      <div className="flex items-end justify-between gap-2 pb-2" style={{ height: LABEL_H }}>
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="size-3 shrink-0 rounded-full border-[3px] bg-background" style={{ borderColor: color }} />
          <span className="truncate text-sm font-semibold text-foreground">{screen.name}</span>
          {screen.kind !== "screen" && (
            <span className="shrink-0 rounded-md border border-border px-1.5 py-px text-[11px] font-medium text-muted-foreground capitalize">
              {screen.kind}
            </span>
          )}
        </div>
        {decision && (
          <span
            className="flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
            style={{
              color: done ? "var(--success)" : DECISION_STYLE[decision.status].color,
              background: `color-mix(in srgb, ${done ? "var(--success)" : DECISION_STYLE[decision.status].color} 14%, transparent)`,
            }}
          >
            {done && <IconCheck size={12} stroke={2.6} />}
            {done ? "Review" : decision.progress === "doing" ? "In progress" : DECISION_STYLE[decision.status].label}
          </span>
        )}
      </div>

      {/* State stack: extra layers peek out behind the frame */}
      <div className="relative" style={{ height: frameH }}>
        {stateCount > 2 && <StackLayer radius={radius} offset={14} />}
        {stateCount > 1 && <StackLayer radius={radius} offset={7} />}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden border bg-popover transition-[border-color,box-shadow] duration-150 ease-out",
            selected
              ? "border-foreground shadow-[0_0_0_4px_var(--signal)]"
              : isHovered
                ? "border-foreground/60"
                : "border-border",
            routeFrom === screen.id && "border-info shadow-[0_0_0_3px_color-mix(in_srgb,var(--info)_40%,transparent)]",
            linking && "border-pink shadow-[0_0_0_3px_color-mix(in_srgb,var(--pink)_45%,transparent)]",
            toRemove && "border-destructive"
          )}
          style={{ borderRadius: radius }}
        >
          <Frame screen={screen} image={state.image ? canvas.asset(state.image) : undefined} />
          {state.image &&
            spots.map(([key, pin], i) => (
              <span
                key={key}
                className="pointer-events-none absolute grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-background text-[10px] font-bold text-background"
                style={{ left: `${pin.spot!.x}%`, top: `${pin.spot!.y}%`, background: spotColor(pin) }}
              >
                {i + 1}
              </span>
            ))}
          {toRemove && (
            <div className="absolute inset-0 grid place-items-center bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--destructive)_14%,transparent)_0_10px,color-mix(in_srgb,var(--destructive)_28%,transparent)_10px_20px)]">
              <span className="rounded-md bg-destructive px-3 py-1 text-xs font-bold text-background">Remove?</span>
            </div>
          )}
          {isChanged && (
            <span className="absolute top-2 left-2 rounded-md bg-info px-2 py-0.5 text-[10px] font-bold text-background">
              Changed
            </span>
          )}
        </div>
      </div>

      {/* State strip: one dot per state; hover a dot to preview it */}
      <div className="flex flex-col justify-center gap-1.5" style={{ height: STRIP_H }}>
        <div className="flex items-center gap-1">
          {screen.states.map((st) => (
            <button
              key={st.id}
              type="button"
              aria-label={`Preview state ${st.name}`}
              className={cn(
                "nodrag size-2.5 shrink-0 rounded-full ring-offset-2 ring-offset-background transition-transform duration-150 hover:scale-125",
                st.id === state.id && "ring-2 ring-foreground/60"
              )}
              style={{ background: STATE_DOT[st.kind] }}
              onMouseEnter={() => canvas.setPreview(screen.id, st.id)}
              onClick={(e) => {
                e.stopPropagation()
                canvas.setPreview(screen.id, st.id)
              }}
            />
          ))}
          <span className="ml-auto pl-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground tabular-nums">
            {stateCount} {stateCount === 1 ? "state" : "states"}
          </span>
        </div>
        <span className="truncate text-xs text-muted-foreground">{state.name}</span>
      </div>
    </div>
  )
}

function StackLayer({ radius, offset }: { radius: number; offset: number }) {
  return (
    <div
      className="absolute inset-0 border border-border bg-popover"
      style={{ borderRadius: radius, transform: `translate(${offset}px, ${-offset}px)`, opacity: 0.9 - offset / 40 }}
    />
  )
}

function Frame({ screen, image }: { screen: Screen; image?: string }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt={screen.name} draggable={false} className="size-full object-cover object-top" />
  }
  const missing = screen.status === "missing"
  const placeholder = screen.status === "placeholder"
  const Icon = missing ? IconCircleDashed : placeholder ? IconTool : IconDeviceMobile
  return (
    <div
      className={cn(
        "flex size-full flex-col items-center justify-center gap-3 p-5 text-center",
        missing && "bg-[repeating-linear-gradient(135deg,transparent_0_10px,color-mix(in_srgb,var(--destructive)_6%,transparent)_10px_20px)]",
        placeholder && "bg-[repeating-linear-gradient(135deg,transparent_0_10px,color-mix(in_srgb,var(--warning)_7%,transparent)_10px_20px)]"
      )}
    >
      <Icon
        size={28}
        stroke={1.6}
        className={cn(missing ? "text-destructive" : placeholder ? "text-warning" : "text-muted-foreground")}
      />
      <span className="text-sm font-semibold text-foreground">{screen.name}</span>
      <span className="text-xs text-muted-foreground">
        {missing ? "Not built yet" : placeholder ? "Placeholder screen" : "No screenshot yet"}
      </span>
      {screen.route && (
        <span className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {screen.route}
        </span>
      )}
    </div>
  )
}
