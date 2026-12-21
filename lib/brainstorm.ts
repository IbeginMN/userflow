import type { BrainstormItem, BrainstormSession, FlowSpec, NoteTone } from "@/lib/spec"

export const NOTE_STYLE: Record<NoteTone, { label: string; color: string }> = {
  idea: { label: "Idea", color: "var(--warning)" },
  problem: { label: "Problem", color: "var(--destructive)" },
  question: { label: "Question", color: "var(--info)" },
}

// Proposals (new screens and paths) share one colour so they never read as the real flow.
export const PROPOSAL_COLOR = "var(--pink)"

export const newId = () => Math.random().toString(36).slice(2, 10)

export function sessionTitle(date = new Date()) {
  return `Brainstorm, ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
}

// Name of anything an item can point at: a screen id, "new:<id>", "screen:<id>",
// "edge:<id>" or "flow:<id>".
export function nameOf(ref: string | undefined, spec: FlowSpec, items: BrainstormItem[]) {
  if (!ref) return "the canvas"
  const [type, id] = ref.includes(":") ? [ref.slice(0, ref.indexOf(":")), ref.slice(ref.indexOf(":") + 1)] : ["screen", ref]
  if (type === "new") {
    const s = items.find((i) => i.id === id)
    return `"${s?.kind === "screen" ? s.name || "Untitled screen" : "new screen"}" (new)`
  }
  if (type === "flow") return `the ${spec.flows.find((f) => f.id === id)?.name ?? id} flow`
  if (type === "edge") {
    const e = spec.edges.find((x) => x.id === id)
    return e ? `"${e.trigger}"` : id
  }
  return `"${spec.screens.find((s) => s.id === id)?.name ?? id}"`
}

const screenOf = (ref: string | undefined) =>
  ref?.startsWith("screen:") ? ref.slice(7) : ref && !ref.includes(":") ? ref : undefined

// One line for lists, plus the full instruction that becomes the pin's note.
export function describe(item: BrainstormItem, spec: FlowSpec, items: BrainstormItem[]) {
  const name = (ref?: string) => nameOf(ref, spec, items)
  switch (item.kind) {
    case "note":
      return {
        title: item.text || "(empty note)",
        where: `On ${name(item.on)}`,
        pin: `Team ${NOTE_STYLE[item.tone].label.toLowerCase()} about ${name(item.on)}: ${item.text}`,
        screen: screenOf(item.on),
      }
    case "screen": {
      const flow = spec.flows.find((f) => f.id === item.flow)?.name
      const ref = `new:${item.id}`
      const ins = items.filter((i) => i.kind === "link" && i.to === ref) as Extract<BrainstormItem, { kind: "link" }>[]
      const outs = items.filter((i) => i.kind === "link" && i.from === ref) as Extract<BrainstormItem, { kind: "link" }>[]
      const paths = [
        ...ins.map((l) => `reached from ${name(l.from)} when the user "${l.trigger || "..."}"`),
        ...outs.map((l) => `leads to ${name(l.to)} when the user "${l.trigger || "..."}"`),
      ]
      return {
        title: `New screen: ${item.name || "Untitled screen"}`,
        where: flow ? `In ${flow}` : "Outside any flow",
        pin: `Add a new screen "${item.name || "Untitled screen"}"${flow ? ` to the ${flow} flow` : ""}${paths.length ? `, ${paths.join(", ")}` : ""}. Add it to .userflow/flow.json too.`,
        screen: undefined,
      }
    }
    case "link":
      return {
        title: `New path: ${name(item.from)} → ${name(item.to)}`,
        where: item.trigger ? `When the user "${item.trigger}"` : "Trigger not named yet",
        pin: `Add a way from ${name(item.from)} to ${name(item.to)}${item.trigger ? ` when the user "${item.trigger}"` : ""}. Add the edge to .userflow/flow.json too.`,
        screen: screenOf(item.from),
      }
    case "remove": {
      const isEdge = item.target.startsWith("edge:")
      const e = isEdge ? spec.edges.find((x) => x.id === item.target.slice(5)) : undefined
      const path = e ? ` (${name(e.from)} → ${name(e.to)})` : ""
      return {
        title: `Remove ${isEdge ? "path" : "screen"}: ${name(item.target)}`,
        where: isEdge ? path.trim() : "Proposed removal",
        pin: `The team proposes removing the ${isEdge ? "trigger" : "screen"} ${name(item.target)}${path}. Check what depends on it, propose how to remove it, and update .userflow/flow.json.`,
        screen: isEdge ? e?.from : screenOf(item.target),
      }
    }
  }
}

// Plain text the director can paste into chat or a doc after the meeting.
export function summaryText(session: BrainstormSession, spec: FlowSpec) {
  const items = session.items
  const line = (i: BrainstormItem) => {
    const d = describe(i, spec, items)
    return i.kind === "note" ? `- ${d.where}: ${i.text}` : `- ${d.title}${i.kind === "screen" || i.kind === "link" ? ` (${d.where})` : ""}`
  }
  const changes = items.filter((i) => i.kind !== "note")
  let out = `${session.title}\n${spec.project.name}\n`
  if (changes.length) out += `\nFlow changes\n${changes.map(line).join("\n")}\n`
  for (const tone of ["problem", "question", "idea"] as const) {
    const notes = items.filter((i) => i.kind === "note" && i.tone === tone && i.text.trim())
    if (notes.length) out += `\n${NOTE_STYLE[tone].label}s\n${notes.map(line).join("\n")}\n`
  }
  return out
}
