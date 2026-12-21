"use client"

import * as React from "react"

import { historyKey, useCanvas } from "@/components/canvas/canvas-context"
import { PinLifecycle } from "@/components/canvas/pin-lifecycle"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { StatusChip } from "@/components/ui/status-chip"
import { Textarea } from "@/components/ui/textarea"
import { IconCheck, IconPin, IconX } from "@/lib/icons"
import type { Decision } from "@/lib/spec"
import { cn } from "@/lib/utils"
import { coverState, DECISION_STYLE, STATE_TONE } from "@/lib/visual"

export type ViewerTarget = { screenId: string; stateId?: string; tab: "pins" | "compare" }

type Draft = { x: number; y: number; status: "rework" | "question"; note: string }

export function ScreenViewer({ target, onClose }: { target: ViewerTarget; onClose: () => void }) {
  const canvas = useCanvas()
  const screen = canvas.spec.screens.find((s) => s.id === target.screenId)!
  const [stateId, setStateId] = React.useState(target.stateId ?? coverState(screen).id)
  const [tab, setTab] = React.useState(target.tab)
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [active, setActive] = React.useState<string | null>(null)
  const state = screen.states.find((s) => s.id === stateId)!

  const spots = Object.entries(canvas.decisions).filter(
    ([key, d]) => key.startsWith(`spot:${screen.id}:`) && d.spot?.state === stateId
  )
  const entries = canvas.history
    .filter((h) => h.screen === screen.id && h.state === stateId)
    .sort((a, b) => b.at.localeCompare(a.at))

  function pickState(id: string) {
    setStateId(id)
    setDraft(null)
    setActive(null)
  }

  function saveDraft() {
    if (!draft || !draft.note.trim()) return
    const key = `spot:${screen.id}:${Math.random().toString(36).slice(2, 8)}`
    canvas.setDecision(key, {
      status: draft.status,
      note: draft.note.trim(),
      progress: "open",
      spot: { state: stateId, x: draft.x, y: draft.y },
    })
    setDraft(null)
    setActive(key)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="flex h-[min(92vh,980px)] w-[min(1280px,calc(100vw-2rem))] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4 pr-16">
          <div className="flex min-w-0 flex-col">
            <DialogTitle className="truncate text-lg font-bold text-foreground">{screen.name}</DialogTitle>
            <DialogDescription className="truncate text-xs text-muted-foreground">
              {state.name}
              {screen.route ? ` · ${screen.route}` : ""}
            </DialogDescription>
          </div>
          <div className="ml-auto flex rounded-2xl bg-muted p-1" role="tablist" aria-label="View">
            {(
              [
                ["pins", "Pins"],
                ["compare", `Before / after${entries.length ? ` (${entries.length})` : ""}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={cn(
                  "h-9 rounded-xl px-4 text-sm font-semibold transition-colors duration-150",
                  tab === id ? "bg-popover text-foreground shadow-panel" : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[220px_1fr_340px] max-lg:grid-cols-[1fr_300px] max-md:grid-cols-1 max-md:overflow-y-auto">
          {/* States */}
          <nav aria-label="States" className="min-h-0 overflow-y-auto border-r border-border p-3 max-lg:hidden">
            <ul className="flex flex-col gap-1">
              {screen.states.map((st) => {
                const pins = Object.entries(canvas.decisions).filter(
                  ([k, d]) => k.startsWith(`spot:${screen.id}:`) && d.spot?.state === st.id
                ).length
                const isChanged = canvas.changed.has(`${screen.id}/${st.id}`)
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => pickState(st.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors duration-150 hover:bg-muted",
                        st.id === stateId && "bg-muted"
                      )}
                    >
                      {st.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={canvas.asset(st.image)} alt="" className="h-16 w-8 shrink-0 rounded-md border border-border object-cover object-top" />
                      ) : (
                        <span className="h-16 w-8 shrink-0 rounded-md border border-dashed border-border" />
                      )}
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="truncate text-sm font-semibold text-foreground">{st.name}</span>
                        <span className="flex flex-wrap gap-1">
                          {isChanged && <span className="text-[11px] font-semibold text-info">Changed</span>}
                          {pins > 0 && (
                            <span className="flex items-center gap-0.5 text-[11px] font-semibold text-warning">
                              <IconPin size={11} /> {pins}
                            </span>
                          )}
                          {!st.image && <span className="text-[11px] text-muted-foreground">No screenshot</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          {/* Stage. A size container: pictures measure themselves against it (cqw / cqh),
              so a tall phone and a wide web page both fit whole. */}
          <div className="relative grid min-h-0 [container-type:size] place-items-center overflow-hidden bg-background/40 p-6 max-md:min-h-[70vh]">
            {tab === "pins" ? (
              state.image ? (
                <SpotStage
                  src={canvas.asset(state.image)}
                  alt={`${screen.name}, ${state.name}`}
                  spots={spots}
                  draft={draft}
                  active={active}
                  onPick={(x, y) => {
                    setActive(null)
                    setDraft((d) => ({ x, y, status: d?.status ?? "rework", note: d?.note ?? "" }))
                  }}
                  onSelect={setActive}
                />
              ) : (
                <Empty>This state has no screenshot yet, so it can&apos;t take spot pins.</Empty>
              )
            ) : entries.length ? (
              <Compare
                before={canvas.asset(entries[0].before)}
                after={canvas.asset(entries[0].after)}
                at={entries[0].at}
              />
            ) : (
              <Empty>
                No earlier version. When a session recaptures this state and it looks different, the old screenshot is
                kept here.
              </Empty>
            )}
          </div>

          {/* Side panel */}
          <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-border p-5">
            {tab === "pins" ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip tone={STATE_TONE[state.kind]}>{state.kind}</StatusChip>
                  {state.when && <span className="text-xs text-secondary-foreground">{state.when}</span>}
                </div>
                {draft ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-foreground p-4">
                    <span className="text-sm font-semibold text-foreground">New pin {spots.length + 1}</span>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pin type">
                      {(["rework", "question"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          role="radio"
                          aria-checked={draft.status === st}
                          className={cn(
                            "flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors duration-150",
                            draft.status === st ? "border-transparent" : "border-foreground/15 text-secondary-foreground hover:bg-muted"
                          )}
                          style={
                            draft.status === st
                              ? { color: DECISION_STYLE[st].color, background: `color-mix(in srgb, ${DECISION_STYLE[st].color} 16%, transparent)` }
                              : undefined
                          }
                          onClick={() => setDraft({ ...draft, status: st })}
                        >
                          <span className="size-2 rounded-full" style={{ background: DECISION_STYLE[st].color }} />
                          {DECISION_STYLE[st].label}
                        </button>
                      ))}
                    </div>
                    <Textarea
                      autoFocus
                      placeholder="What's wrong here, or what's unclear?"
                      value={draft.note}
                      onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveDraft()
                      }}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" disabled={!draft.note.trim()} onClick={saveDraft}>
                        Save pin
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setDraft(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  state.image && (
                    <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-secondary-foreground">
                      Click anywhere on the screenshot to pin that spot.
                    </p>
                  )
                )}
                <ol className="flex flex-col gap-2">
                  {spots.map(([key, pin], i) => (
                    <SpotRow
                      key={key}
                      index={i + 1}
                      pinKey={key}
                      pin={pin}
                      active={active === key}
                      onSelect={() => setActive(active === key ? null : key)}
                    />
                  ))}
                </ol>
              </>
            ) : (
              <>
                <h3 className="text-xs font-semibold text-muted-foreground">Changes to this state</h3>
                {entries.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
                <ul className="flex flex-col gap-2">
                  {entries.map((h, i) => {
                    const fresh = canvas.changed.has(`${h.screen}/${h.state}`) && !h.reviewed
                    return (
                      <li key={historyKey(h)} className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
                        <span className="flex flex-col">
                          <span className="text-sm font-semibold text-foreground">
                            {i === 0 ? "Latest change" : "Earlier change"}
                          </span>
                          <span className="text-xs text-muted-foreground">{new Date(h.at).toLocaleString()}</span>
                        </span>
                        {fresh ? <StatusChip tone="info">New</StatusChip> : <StatusChip tone="neutral">Reviewed</StatusChip>}
                      </li>
                    )
                  })}
                </ul>
                {entries.some((h) => !h.reviewed) && canvas.changed.has(`${screen.id}/${stateId}`) && (
                  <Button className="self-start" onClick={() => canvas.markReviewed(entries.filter((h) => !h.reviewed))}>
                    <IconCheck /> Mark reviewed
                  </Button>
                )}
              </>
            )}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="max-w-sm text-center text-sm leading-relaxed text-muted-foreground">{children}</p>
}

function SpotStage({
  src,
  alt,
  spots,
  draft,
  active,
  onPick,
  onSelect,
}: {
  src: string
  alt: string
  spots: [string, Decision][]
  draft: Draft | null
  active: string | null
  onPick: (x: number, y: number) => void
  onSelect: (key: string) => void
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Pin a spot on this screenshot"
        className="block cursor-crosshair overflow-hidden rounded-[20px] border border-border focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          onPick(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} draggable={false} className="block max-h-[calc(100cqh-2px)] max-w-[calc(100cqw-2px)]" />
      </button>
      {spots.map(([key, pin], i) => (
        <SpotMarker key={key} n={i + 1} pin={pin} active={active === key} onClick={() => onSelect(key)} />
      ))}
      {draft && (
        <span
          className="pointer-events-none absolute grid size-8 -translate-x-1/2 -translate-y-1/2 animate-pulse place-items-center rounded-full border-2 border-background bg-signal text-xs font-bold text-signal-foreground"
          style={{ left: `${draft.x}%`, top: `${draft.y}%` }}
        >
          {spots.length + 1}
        </span>
      )}
    </div>
  )
}

export function spotColor(pin: Decision) {
  if (pin.status === "approved") return "var(--success)"
  if (pin.progress === "done") return "var(--success)"
  return DECISION_STYLE[pin.status].color
}

function SpotMarker({ n, pin, active, onClick }: { n: number; pin: Decision; active: boolean; onClick: () => void }) {
  const color = spotColor(pin)
  return (
    <button
      type="button"
      aria-label={`Pin ${n}: ${pin.note}`}
      className={cn(
        "absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-background text-xs font-bold text-background transition-transform duration-150 hover:scale-110",
        active && "scale-125 ring-3 ring-foreground/40"
      )}
      style={{ left: `${pin.spot!.x}%`, top: `${pin.spot!.y}%`, background: color }}
      onClick={onClick}
    >
      {pin.progress === "done" || pin.status === "approved" ? <IconCheck size={14} stroke={3} /> : n}
    </button>
  )
}

function SpotRow({
  index,
  pinKey,
  pin,
  active,
  onSelect,
}: {
  index: number
  pinKey: string
  pin: Decision
  active: boolean
  onSelect: () => void
}) {
  const { setDecision } = useCanvas()
  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-2xl border p-3 transition-colors duration-150",
        active ? "border-foreground bg-muted" : "border-border"
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onSelect}
          className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-background"
          style={{ background: spotColor(pin) }}
          aria-label={`Select pin ${index}`}
        >
          {index}
        </button>
        <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          <span className="text-xs font-semibold" style={{ color: DECISION_STYLE[pin.status].color }}>
            {DECISION_STYLE[pin.status].label}
          </span>
          <span className="text-sm leading-relaxed text-foreground">{pin.note || "(no note)"}</span>
        </button>
        <button
          type="button"
          aria-label={`Delete pin ${index}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
          onClick={() => setDecision(pinKey, null)}
        >
          <IconX size={14} />
        </button>
      </div>
      <PinLifecycle pinKey={pinKey} pin={pin} />
    </li>
  )
}

function Compare({ before, after, at }: { before: string; after: string; at: string }) {
  return (
    <div className="grid grid-cols-2 gap-6">
      {[
        ["Before", before],
        [`After · ${new Date(at).toLocaleString()}`, after],
      ].map(([label, src]) => (
        <figure key={label} className="flex flex-col items-center gap-2">
          <figcaption className="text-xs font-semibold text-muted-foreground">{label}</figcaption>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={label} className="max-h-[calc(100cqh-3rem)] max-w-[calc(50cqw-0.75rem)] rounded-[20px] border border-border" />
        </figure>
      ))}
    </div>
  )
}
