import type { Edge, EdgeKind, FlowSpec } from "@/lib/spec"

export type Highlight = { nodes: Set<string>; edges: Set<string>; order?: Map<string, number> }

export function indexEdges(edges: Edge[]) {
  const out = new Map<string, Edge[]>()
  const into = new Map<string, Edge[]>()
  for (const e of edges) {
    if (!out.has(e.from)) out.set(e.from, [])
    if (!into.has(e.to)) into.set(e.to, [])
    out.get(e.from)!.push(e)
    into.get(e.to)!.push(e)
  }
  return { out, into }
}

export function visibleEdges(spec: FlowSpec, kinds: Set<EdgeKind>) {
  return spec.edges.filter((e) => kinds.has(e.kind))
}

// Direct neighbours: what hover shows.
export function neighbours(id: string, edges: Edge[]): Highlight {
  const nodes = new Set([id])
  const ids = new Set<string>()
  for (const e of edges) {
    if (e.from === id || e.to === id) {
      nodes.add(e.from)
      nodes.add(e.to)
      ids.add(e.id)
    }
  }
  return { nodes, edges: ids }
}

// Everything reachable downstream (where can the user go from here) or upstream
// (every way the user can arrive here). Back edges are skipped: they'd make the
// whole app reachable from anywhere and hide the real story.
export function reach(id: string, edges: Edge[], dir: "down" | "up"): Highlight {
  const { out, into } = indexEdges(edges.filter((e) => e.kind !== "back"))
  const nodes = new Set([id])
  const ids = new Set<string>()
  const queue = [id]
  while (queue.length) {
    const cur = queue.shift()!
    const next = dir === "down" ? out.get(cur) : into.get(cur)
    for (const e of next ?? []) {
      ids.add(e.id)
      const n = dir === "down" ? e.to : e.from
      if (!nodes.has(n)) {
        nodes.add(n)
        queue.push(n)
      }
    }
  }
  return { nodes, edges: ids }
}

// Shortest directed path a → b, as a numbered journey. Undefined when the user
// can't get there.
export function route(a: string, b: string, edges: Edge[]): Highlight | undefined {
  const { out } = indexEdges(edges)
  const prev = new Map<string, Edge>()
  const seen = new Set([a])
  const queue = [a]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === b) break
    for (const e of out.get(cur) ?? []) {
      if (seen.has(e.to)) continue
      seen.add(e.to)
      prev.set(e.to, e)
      queue.push(e.to)
    }
  }
  if (a !== b && !prev.has(b)) return undefined
  const path: Edge[] = []
  for (let cur = b; cur !== a; ) {
    const e = prev.get(cur)!
    path.unshift(e)
    cur = e.from
  }
  const nodes = new Set([a, ...path.map((e) => e.to)])
  const order = new Map(path.map((e, i) => [e.id, i + 1]))
  return { nodes, edges: new Set(path.map((e) => e.id)), order }
}
