import { z } from "zod"

// The .userflow/ contract. Any session that maps a project writes these files;
// the canvas only reads them (and writes decisions.json + layout.json back).
//
//   <project>/.userflow/flow.json        the map (this schema)
//   <project>/.userflow/screens/*.png    one screenshot per screen state
//   <project>/.userflow/decisions.json   the director's pins (written by the canvas)
//   <project>/.userflow/layout.json      dragged node positions (written by the canvas)
//   <project>/.userflow/brainstorm.json  team brainstorm sessions (written by the canvas)
//   <project>/.userflow/capture.json     optional Playwright recipe (scripts/capture.mjs)

export const STATE_KINDS = [
  "default",
  "loading",
  "empty",
  "error",
  "success",
  "filled",
  "disabled",
  "locked",
  "edge",
] as const

export const EDGE_KINDS = ["primary", "branch", "error", "system", "back"] as const

export const SCREEN_KINDS = ["screen", "modal", "sheet", "system", "external"] as const

export const SCREEN_STATUS = ["built", "partial", "placeholder", "missing"] as const

const State = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(STATE_KINDS).default("default"),
  // What makes this state appear ("API returns []", "OTP wrong 3 times").
  when: z.string().optional(),
  note: z.string().optional(),
  // Path relative to .userflow/, e.g. "screens/login--error.png".
  image: z.string().optional(),
})

const Screen = z.object({
  id: z.string(),
  name: z.string(),
  flow: z.string(),
  kind: z.enum(SCREEN_KINDS).default("screen"),
  status: z.enum(SCREEN_STATUS).default("built"),
  route: z.string().optional(),
  // Source file relative to the project root, e.g. "app/(auth)/login.tsx".
  file: z.string().optional(),
  platforms: z.array(z.string()).optional(),
  description: z.string().optional(),
  // Marks the first screen of its flow; layout starts each lane here.
  entry: z.boolean().optional(),
  states: z.array(State).min(1),
})

const Edge = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  // The user action or system event, written the way a designer would say it.
  trigger: z.string(),
  kind: z.enum(EDGE_KINDS).default("primary"),
  // Which state of `from` the edge leaves from, when it matters.
  fromState: z.string().optional(),
  condition: z.string().optional(),
  note: z.string().optional(),
})

const Flow = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
})

export const FlowSpec = z.object({
  version: z.literal(1),
  project: z.object({
    name: z.string(),
    platform: z.enum(["mobile", "web", "desktop"]).default("mobile"),
    viewport: z
      .object({ width: z.number(), height: z.number() })
      .default({ width: 390, height: 844 }),
    summary: z.string().optional(),
    generatedAt: z.string().optional(),
    commit: z.string().optional(),
  }),
  flows: z.array(Flow).min(1),
  screens: z.array(Screen).min(1),
  edges: z.array(Edge).default([]),
  // Open questions the mapping session found (missing screens, dead ends...).
  notes: z.array(z.string()).default([]),
})

export const DECISION_STATUS = ["approved", "rework", "question"] as const

// Where a pin is in the handoff loop. The director opens it on the canvas; the
// coding session moves it to "doing" and "done" (with a resolution) via
// `pnpm pin`; the director then accepts (becomes approved) or reopens it.
export const PIN_PROGRESS = ["open", "doing", "done"] as const

export const Decision = z.object({
  status: z.enum(DECISION_STATUS),
  note: z.string().default(""),
  updatedAt: z.string(),
  progress: z.enum(PIN_PROGRESS).default("open"),
  // What the coding session changed, in one line.
  resolution: z.string().optional(),
  resolvedAt: z.string().optional(),
  // A pin on one spot of a screenshot: x/y are 0-100 % of the image.
  spot: z.object({ state: z.string(), x: z.number(), y: z.number() }).optional(),
  // A pin made from a brainstorm item: a short title, and the screen to jump to.
  idea: z.object({ title: z.string(), screen: z.string().optional() }).optional(),
})

// Keys: "screen:<id>", "edge:<id>", "spot:<screenId>:<random>", "idea:<brainstorm item id>".
export const Decisions = z.record(z.string(), Decision)

// Written by the capture script when a screenshot changes; the canvas marks
// entries reviewed. Paths are relative to .userflow/.
export const HistoryEntry = z.object({
  screen: z.string(),
  state: z.string(),
  before: z.string(),
  after: z.string(),
  at: z.string(),
  reviewed: z.boolean().default(false),
})
export const History = z.array(HistoryEntry)

// Brainstorm: while presenting to the team, the director writes down what people
// say (notes) and sketches flow changes (proposals). Proposals never touch
// flow.json; the director turns the good ones into pins after the meeting.
export const NOTE_TONES = ["idea", "problem", "question"] as const

const ItemBase = { id: z.string(), at: z.string() }

export const BrainstormItem = z.discriminatedUnion("kind", [
  // A sticky note. `on` is what it was written about: "screen:<id>",
  // "edge:<id>", "flow:<id>" or "new:<item id>".
  z.object({
    ...ItemBase,
    kind: z.literal("note"),
    tone: z.enum(NOTE_TONES),
    text: z.string(),
    x: z.number(),
    y: z.number(),
    on: z.string().optional(),
  }),
  // A proposed new screen, placed on the canvas.
  z.object({
    ...ItemBase,
    kind: z.literal("screen"),
    name: z.string(),
    flow: z.string().optional(),
    x: z.number(),
    y: z.number(),
  }),
  // A proposed new path. from/to are screen ids or "new:<item id>".
  z.object({ ...ItemBase, kind: z.literal("link"), from: z.string(), to: z.string(), trigger: z.string() }),
  // A proposal to remove a screen or trigger: "screen:<id>" or "edge:<id>".
  z.object({ ...ItemBase, kind: z.literal("remove"), target: z.string() }),
])

export const BrainstormSession = z.object({
  id: z.string(),
  title: z.string(),
  startedAt: z.string(),
  endedAt: z.string().optional(),
  items: z.array(BrainstormItem).default([]),
})

export const Brainstorm = z.object({ sessions: z.array(BrainstormSession).default([]) })

export const Layout = z.record(z.string(), z.object({ x: z.number(), y: z.number() }))

export type FlowSpec = z.infer<typeof FlowSpec>
export type Screen = z.infer<typeof Screen>
export type State = z.infer<typeof State>
export type Edge = z.infer<typeof Edge>
export type Flow = z.infer<typeof Flow>
export type EdgeKind = (typeof EDGE_KINDS)[number]
export type StateKind = (typeof STATE_KINDS)[number]
export type Decision = z.infer<typeof Decision>
export type Decisions = z.infer<typeof Decisions>
export type Layout = z.infer<typeof Layout>
export type HistoryEntry = z.infer<typeof HistoryEntry>
export type BrainstormItem = z.infer<typeof BrainstormItem>
export type BrainstormSession = z.infer<typeof BrainstormSession>
export type Brainstorm = z.infer<typeof Brainstorm>
export type NoteTone = (typeof NOTE_TONES)[number]
export type PinProgress = (typeof PIN_PROGRESS)[number]

// Cross-reference checks zod can't express: every edge and screen points at
// something that exists. Returns human-readable problems, empty when valid.
export function crossCheck(spec: FlowSpec): string[] {
  const problems: string[] = []
  const flows = new Set(spec.flows.map((f) => f.id))
  const screens = new Map(spec.screens.map((s) => [s.id, s]))
  const seen = new Set<string>()
  for (const s of spec.screens) {
    if (seen.has(s.id)) problems.push(`Duplicate screen id "${s.id}"`)
    seen.add(s.id)
    if (!flows.has(s.flow)) problems.push(`Screen "${s.id}" uses unknown flow "${s.flow}"`)
  }
  for (const e of spec.edges) {
    if (!screens.has(e.from)) problems.push(`Edge "${e.id}" starts at unknown screen "${e.from}"`)
    if (!screens.has(e.to)) problems.push(`Edge "${e.id}" ends at unknown screen "${e.to}"`)
    const from = screens.get(e.from)
    if (from && e.fromState && !from.states.some((st) => st.id === e.fromState)) {
      problems.push(`Edge "${e.id}" leaves unknown state "${e.fromState}" of "${e.from}"`)
    }
  }
  return problems
}
