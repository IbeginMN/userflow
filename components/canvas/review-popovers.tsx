"use client"

import * as React from "react"
import { toast } from "sonner"

import { pinPhase, useCanvas } from "@/components/canvas/canvas-context"
import { PROGRESS_LABEL } from "@/components/canvas/pin-lifecycle"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { IconCheck, IconCopy, IconHistory, IconPin } from "@/lib/icons"
import { handoffPrompt } from "@/lib/handoff"
import type { Decision } from "@/lib/spec"
import { DECISION_STYLE } from "@/lib/visual"

const GROUPS = [
  { phase: "done", title: "Done, waiting for your review" },
  { phase: "open", title: "Open, for the next session" },
  { phase: "doing", title: "In progress" },
  { phase: "approved", title: "Approved" },
] as const

function useLabel() {
  const { spec } = useCanvas()
  return (key: string, d: Decision) => {
    const type = key.slice(0, key.indexOf(":"))
    const rest = key.slice(key.indexOf(":") + 1)
    if (type === "edge") return spec.edges.find((e) => e.id === rest)?.trigger ?? rest
    if (type === "idea") return d.idea?.title ?? "Brainstorm idea"
    const screenId = type === "spot" ? rest.split(":")[0] : rest
    const screen = spec.screens.find((s) => s.id === screenId)
    if (type === "spot") {
      const state = screen?.states.find((s) => s.id === d.spot?.state)
      return `${screen?.name ?? screenId} · ${state?.name ?? ""} (spot)`
    }
    return screen?.name ?? screenId
  }
}

export function PinsPopover() {
  const canvas = useCanvas()
  const label = useLabel()
  const pins = Object.entries(canvas.decisions)
  const open = pins.filter(([, d]) => pinPhase(d) === "open" || pinPhase(d) === "doing").length
  const toReview = pins.filter(([, d]) => pinPhase(d) === "done").length
  const prompt = handoffPrompt(canvas.spec, canvas.decisions, canvas.projectPath)

  function go(key: string, d: Decision) {
    const type = key.slice(0, key.indexOf(":"))
    const rest = key.slice(key.indexOf(":") + 1)
    if (type === "edge") canvas.select({ type: "edge", id: rest })
    else if (type === "idea") {
      if (d.idea?.screen) canvas.focusNode(d.idea.screen)
    }
    else if (type === "spot") canvas.openViewer(rest.split(":")[0], d.spot?.state, "pins")
    else canvas.focusNode(rest)
  }

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="secondary" aria-label="Your pins" className="relative gap-1.5 px-3">
              <IconPin />
              <span className="tabular-nums">{open}</span>
              {toReview > 0 && (
                <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-success text-[10px] font-bold text-background tabular-nums">
                  {toReview}
                </span>
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Your pins</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-[420px] p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Your pins</span>
          <Button
            size="sm"
            disabled={!prompt}
            onClick={async () => {
              if (!prompt) return
              await navigator.clipboard.writeText(prompt)
              toast.success("Handoff copied", {
                description: "Paste it into your coding agent, in that project.",
              })
            }}
          >
            <IconCopy /> Copy handoff
          </Button>
        </div>
        <div className="flex max-h-[62vh] flex-col overflow-y-auto p-2">
          {pins.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              Select a screen or trigger and mark it Rework or Question, or open a screen large and pin a spot.
            </p>
          )}
          {GROUPS.map(({ phase, title }) => {
            const items = pins.filter(([, d]) => pinPhase(d) === phase)
            if (!items.length) return null
            return (
              <section key={phase} className="flex flex-col gap-0.5 pb-2">
                <h4 className="px-3 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground">
                  {title} <span className="tabular-nums">{items.length}</span>
                </h4>
                {items.map(([key, d]) => (
                  <button
                    key={key}
                    type="button"
                    className="flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted"
                    onClick={() => go(key, d)}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: DECISION_STYLE[d.status].color }} />
                      <span className="truncate">{label(key, d)}</span>
                      <span className="ml-auto shrink-0 text-xs font-medium" style={{ color: DECISION_STYLE[d.status].color }}>
                        {DECISION_STYLE[d.status].label}
                      </span>
                    </span>
                    {d.note && <span className="line-clamp-2 text-xs text-muted-foreground">{d.note}</span>}
                    {phase === "done" && d.resolution && (
                      <span className="line-clamp-2 text-xs text-success">{d.resolution}</span>
                    )}
                    {phase === "doing" && <span className="text-xs text-info">{PROGRESS_LABEL.doing.label}</span>}
                  </button>
                ))}
              </section>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function ChangesPopover() {
  const canvas = useCanvas()
  const fresh = canvas.history
    .filter((h) => canvas.changed.has(`${h.screen}/${h.state}`) && !h.reviewed)
    .sort((a, b) => b.at.localeCompare(a.at))
  // One row per state: the latest change.
  const latest = [...new Map(fresh.map((h) => [`${h.screen}/${h.state}`, h])).values()]

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="secondary" aria-label="Changed screens" className="gap-1.5 px-3">
              <IconHistory />
              <span className="tabular-nums">{latest.length}</span>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Screens that changed since you last looked</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Changed screens</span>
          {latest.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => canvas.markReviewed(fresh)}>
              <IconCheck /> Mark all reviewed
            </Button>
          )}
        </div>
        <ul className="flex max-h-[60vh] flex-col overflow-y-auto p-2">
          {latest.length === 0 && (
            <li className="px-2 py-3 text-sm leading-relaxed text-muted-foreground">
              Nothing new. When a session recaptures a screen and it looks different, it shows up here with a before and
              after.
            </li>
          )}
          {latest.map((h) => {
            const screen = canvas.spec.screens.find((s) => s.id === h.screen)
            const state = screen?.states.find((s) => s.id === h.state)
            return (
              <li key={`${h.screen}/${h.state}`}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted"
                  onClick={() => canvas.openViewer(h.screen, h.state, "compare")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={canvas.asset(h.after)} alt="" className="h-14 w-7 shrink-0 rounded-md border border-border object-cover object-top" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground">{screen?.name ?? h.screen}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {state?.name ?? h.state} · {new Date(h.at).toLocaleString()}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
