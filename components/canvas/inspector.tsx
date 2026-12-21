"use client"

import * as React from "react"

import { useCanvas } from "@/components/canvas/canvas-context"
import { PinLifecycle } from "@/components/canvas/pin-lifecycle"
import { Button } from "@/components/ui/button"
import { StatusChip } from "@/components/ui/status-chip"
import { Textarea } from "@/components/ui/textarea"
import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCheck,
  IconCopy,
  IconFileCode,
  IconMaximize,
  IconPin,
  IconRoute,
  IconX,
} from "@/lib/icons"
import { DECISION_STATUS, type Edge, type Screen } from "@/lib/spec"
import { cn } from "@/lib/utils"
import { DECISION_STYLE, EDGE_STYLE, laneColor, STATE_TONE, STATUS_LABEL, coverState } from "@/lib/visual"

export function Inspector() {
  const { selection, spec, select } = useCanvas()
  if (!selection) return null
  const screen = selection.type === "screen" ? spec.screens.find((s) => s.id === selection.id) : undefined
  const edge = selection.type === "edge" ? spec.edges.find((e) => e.id === selection.id) : undefined
  if (!screen && !edge) return null

  return (
    <aside className="panel absolute top-20 right-4 bottom-4 z-20 flex w-[400px] flex-col overflow-hidden rounded-xl max-md:inset-x-4 max-md:top-auto max-md:bottom-32 max-md:h-[50vh] max-md:w-auto">
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label="Close panel"
        className="absolute top-4 right-4 z-10"
        onClick={() => select(null)}
      >
        <IconX />
      </Button>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {screen ? <ScreenPanel screen={screen} /> : <EdgePanel edge={edge!} />}
      </div>
    </aside>
  )
}

function FlowLabel({ flowId }: { flowId: string }) {
  const { spec } = useCanvas()
  const index = spec.flows.findIndex((f) => f.id === flowId)
  const flow = spec.flows[index]
  return (
    <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
      <span className="size-2 rounded-full" style={{ background: laneColor(index) }} />
      {flow?.name ?? flowId}
    </span>
  )
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border px-6 py-5">
      <h3 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        {title}
        {count !== undefined && <span className="tabular-nums">{count}</span>}
      </h3>
      {children}
    </section>
  )
}

function ScreenPanel({ screen }: { screen: Screen }) {
  const canvas = useCanvas()
  const { spec, preview } = canvas
  const incoming = spec.edges.filter((e) => e.to === screen.id)
  const outgoing = spec.edges.filter((e) => e.from === screen.id)
  const status = STATUS_LABEL[screen.status]
  const current = preview[screen.id] ?? coverState(screen).id

  return (
    <>
      <header className="flex flex-col gap-3 px-6 pt-6 pb-5 pr-16">
        <FlowLabel flowId={screen.flow} />
        <h2 className="text-2xl font-bold text-foreground">{screen.name}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={status.tone}>{status.label}</StatusChip>
          {screen.kind !== "screen" && <StatusChip tone="neutral" coin={false}>{screen.kind}</StatusChip>}
          {screen.platforms?.map((p) => (
            <StatusChip key={p} tone="neutral" coin={false}>
              {p}
            </StatusChip>
          ))}
        </div>
        {screen.description && <p className="text-sm leading-relaxed text-secondary-foreground">{screen.description}</p>}
        <SourceRows route={screen.route} file={screen.file} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={() => canvas.setMode("reach-up")}>
            <IconArrowUp /> Ways in
          </Button>
          <Button variant="outline" size="sm" onClick={() => canvas.setMode("reach-down")}>
            <IconArrowDown /> Ways out
          </Button>
          <Button variant="outline" size="sm" onClick={() => canvas.setMode("route")}>
            <IconRoute /> Route from here
          </Button>
          <Button variant="outline" size="sm" onClick={() => canvas.openViewer(screen.id, current)}>
            <IconMaximize /> Large view and spot pins
          </Button>
        </div>
      </header>

      <Section title="Decision">
        <DecisionEditor target={`screen:${screen.id}`} />
      </Section>

      <Section title="States" count={screen.states.length}>
        <ul className="flex flex-col gap-2">
          {screen.states.map((st) => {
            const pins = Object.entries(canvas.decisions).filter(
              ([k, d]) => k.startsWith(`spot:${screen.id}:`) && d.spot?.state === st.id
            ).length
            const isChanged = canvas.changed.has(`${screen.id}/${st.id}`)
            return (
            <li key={st.id} className="relative">
              {st.image && (
                <button
                  type="button"
                  aria-label={`Open ${st.name} large`}
                  className="absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                  onClick={() => canvas.openViewer(screen.id, st.id, isChanged ? "compare" : "pins")}
                >
                  <IconMaximize size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => canvas.setPreview(screen.id, st.id)}
                onDoubleClick={() => canvas.openViewer(screen.id, st.id)}
                className={cn(
                  "flex w-full gap-3 rounded-2xl border p-3 text-left transition-colors duration-150 hover:bg-muted",
                  st.id === current ? "border-foreground bg-muted" : "border-border"
                )}
              >
                {st.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={canvas.asset(st.image)}
                    alt=""
                    className="h-24 w-12 shrink-0 rounded-lg border border-border object-cover object-top"
                  />
                )}
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2 pr-8">
                    <span className="text-sm font-semibold text-foreground">{st.name}</span>
                    <StatusChip tone={STATE_TONE[st.kind]} className="text-[11px]">
                      {st.kind}
                    </StatusChip>
                    {isChanged && <StatusChip tone="info" className="text-[11px]">Changed</StatusChip>}
                    {pins > 0 && (
                      <span className="flex items-center gap-0.5 text-[11px] font-semibold text-warning">
                        <IconPin size={12} /> {pins}
                      </span>
                    )}
                  </div>
                  {st.when && <p className="text-xs leading-relaxed text-secondary-foreground">{st.when}</p>}
                  {st.note && <p className="text-xs leading-relaxed text-muted-foreground">{st.note}</p>}
                </div>
              </button>
            </li>
            )
          })}
        </ul>
      </Section>

      <Section title="Arrives from" count={incoming.length}>
        <EdgeList edges={incoming} side="from" />
      </Section>
      <Section title="Leads to" count={outgoing.length}>
        <EdgeList edges={outgoing} side="to" />
      </Section>
    </>
  )
}

function EdgeList({ edges, side }: { edges: Edge[]; side: "from" | "to" }) {
  const canvas = useCanvas()
  if (!edges.length) {
    return (
      <p className="text-sm text-muted-foreground">
        {side === "from" ? "Nothing leads here. Is this screen reachable?" : "A dead end. Nothing leads out."}
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-1">
      {edges.map((e) => {
        const other = canvas.spec.screens.find((s) => s.id === (side === "from" ? e.from : e.to))
        return (
          <li key={e.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-muted"
              onClick={() => canvas.select({ type: "edge", id: e.id })}
              onMouseEnter={() => canvas.setHovered(`edge:${e.id}`)}
              onMouseLeave={() => canvas.setHovered(null)}
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: EDGE_STYLE[e.kind].color }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-foreground">{e.trigger}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {side === "from" ? "from " : "to "}
                  {other?.name ?? "?"}
                  {e.condition ? ` · ${e.condition}` : ""}
                </span>
              </span>
              <IconArrowRight size={14} className="shrink-0 text-muted-foreground" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function EdgePanel({ edge }: { edge: Edge }) {
  const canvas = useCanvas()
  const from = canvas.spec.screens.find((s) => s.id === edge.from)
  const to = canvas.spec.screens.find((s) => s.id === edge.to)
  const style = EDGE_STYLE[edge.kind]
  const fromState = from?.states.find((s) => s.id === edge.fromState)

  return (
    <>
      <header className="flex flex-col gap-3 px-6 pt-6 pb-5 pr-16">
        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: style.color }}>
          <span className="size-2 rounded-full" style={{ background: style.color }} />
          {style.label} · {style.hint}
        </span>
        <h2 className="text-2xl font-bold text-foreground">{edge.trigger}</h2>
        <div className="flex items-stretch gap-2">
          {[from, to].map((s, i) => (
            <React.Fragment key={i}>
              {i === 1 && <IconArrowRight size={16} className="shrink-0 self-center text-muted-foreground" />}
              <button
                type="button"
                className="flex min-h-11 flex-1 flex-col rounded-xl border border-border px-3 py-2 text-left transition-colors duration-150 hover:bg-muted"
                onClick={() => s && canvas.focusNode(s.id)}
              >
                <span className="text-[11px] text-muted-foreground">{i === 0 ? "From" : "To"}</span>
                <span className="truncate text-sm font-semibold text-foreground">{s?.name ?? "?"}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
        {fromState && (
          <p className="text-sm text-secondary-foreground">
            Leaves from the <span className="font-semibold text-foreground">{fromState.name}</span> state.
          </p>
        )}
        {edge.condition && (
          <p className="rounded-xl bg-muted px-3 py-2 text-sm text-secondary-foreground">
            <span className="font-semibold text-foreground">Condition: </span>
            {edge.condition}
          </p>
        )}
        {edge.note && <p className="text-sm leading-relaxed text-secondary-foreground">{edge.note}</p>}
      </header>
      <Section title="Decision">
        <DecisionEditor target={`edge:${edge.id}`} />
      </Section>
    </>
  )
}

function SourceRows({ route, file }: { route?: string; file?: string }) {
  const { projectPath } = useCanvas()
  const [copied, setCopied] = React.useState(false)
  if (!route && !file) return null
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-border p-3">
      {route && (
        <div className="flex items-center gap-2 text-xs">
          <span className="w-10 shrink-0 text-muted-foreground">Route</span>
          <code className="truncate font-mono text-foreground">{route}</code>
        </div>
      )}
      {file && (
        <div className="flex items-center gap-2 text-xs">
          <span className="w-10 shrink-0 text-muted-foreground">File</span>
          <a
            href={`vscode://file/${projectPath}/${file}`}
            className="flex min-w-0 items-center gap-1 font-mono text-foreground underline-offset-4 hover:underline"
            title="Open in VS Code"
          >
            <IconFileCode size={14} className="shrink-0" />
            <span className="truncate">{file}</span>
          </a>
          <button
            type="button"
            aria-label="Copy file path"
            className="ml-auto grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => {
              navigator.clipboard.writeText(file)
              setCopied(true)
              setTimeout(() => setCopied(false), 1200)
            }}
          >
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          </button>
        </div>
      )}
    </div>
  )
}

// The director's pin. Saved to .userflow/decisions.json, where the next coding
// session reads it.
function DecisionEditor({ target }: { target: string }) {
  const { decisions, setDecision } = useCanvas()
  const current = decisions[target]
  const [note, setNote] = React.useState(current?.note ?? "")
  // Switching target or a reload from disk resets the draft.
  const source = `${target}|${current?.note ?? ""}`
  const [loaded, setLoaded] = React.useState(source)
  if (loaded !== source) {
    setLoaded(source)
    setNote(current?.note ?? "")
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Decision">
        {DECISION_STATUS.map((status) => {
          const s = DECISION_STYLE[status]
          const active = current?.status === status
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={active}
              className={cn(
                "flex h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                active ? "border-transparent" : "border-foreground/15 text-secondary-foreground hover:bg-muted hover:text-foreground"
              )}
              style={
                active
                  ? { color: s.color, background: `color-mix(in srgb, ${s.color} 16%, transparent)` }
                  : undefined
              }
              onClick={() =>
                setDecision(target, active ? null : { status, note, progress: "open", resolution: undefined })
              }
            >
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          )
        })}
      </div>
      <Textarea
        placeholder={current ? "What should change, or what is unclear?" : "Pick a decision, then add a note"}
        value={note}
        disabled={!current}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => current && note !== current.note && setDecision(target, { status: current.status, note })}
      />
      {current && <PinLifecycle pinKey={target} pin={current} />}
      {current && (
        <span className="text-xs text-muted-foreground">
          Saved to .userflow/decisions.json · {new Date(current.updatedAt).toLocaleString()}
        </span>
      )}
    </div>
  )
}
