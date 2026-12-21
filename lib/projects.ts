import "server-only"

import { createHash } from "node:crypto"
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"

import { Brainstorm, crossCheck, Decisions, FlowSpec, History, Layout } from "@/lib/spec"

// Projects live wherever they live on disk. The registry is one small file in the
// home folder, so any Claude session can register its project with one line:
//   node <userflow>/scripts/register.mjs <project-path>
const REGISTRY = path.join(os.homedir(), ".userflow", "projects.json")

export type ProjectEntry = { id: string; name: string; path: string }

export type ProjectSummary = ProjectEntry & {
  ok: boolean
  error?: string
  screens: number
  flows: number
  edges: number
  states: number
  shots: number
  pins: number
  updatedAt?: string
}

export function projectId(projectPath: string) {
  return createHash("sha1").update(path.resolve(projectPath)).digest("hex").slice(0, 10)
}

async function readJson(file: string): Promise<unknown | undefined> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw e
  }
}

export async function listProjects(): Promise<ProjectEntry[]> {
  const raw = (await readJson(REGISTRY)) as { path: string; name?: string }[] | undefined
  return (raw ?? []).map((p) => ({
    id: projectId(p.path),
    name: p.name ?? path.basename(p.path),
    path: path.resolve(p.path),
  }))
}

export async function addProject(projectPath: string, name?: string) {
  const resolved = path.resolve(projectPath)
  await fs.access(path.join(resolved, ".userflow", "flow.json"))
  const raw = ((await readJson(REGISTRY)) as { path: string; name?: string }[] | undefined) ?? []
  if (!raw.some((p) => path.resolve(p.path) === resolved)) {
    raw.push({ path: resolved, ...(name ? { name } : {}) })
    await fs.mkdir(path.dirname(REGISTRY), { recursive: true })
    await fs.writeFile(REGISTRY, JSON.stringify(raw, null, 2))
  }
  return projectId(resolved)
}

export async function getProject(id: string) {
  return (await listProjects()).find((p) => p.id === id)
}

const dir = (p: ProjectEntry) => path.join(p.path, ".userflow")

export async function loadProject(p: ProjectEntry) {
  const file = path.join(dir(p), "flow.json")
  const stat = await fs.stat(file)
  const parsed = FlowSpec.safeParse(await readJson(file))
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues
        .slice(0, 6)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("\n"),
      version: stat.mtimeMs,
    }
  }
  const spec = parsed.data
  const decisions = Decisions.safeParse((await readJson(path.join(dir(p), "decisions.json"))) ?? {})
  const layout = Layout.safeParse((await readJson(path.join(dir(p), "layout.json"))) ?? {})
  const history = History.safeParse((await readJson(path.join(dir(p), "history.json"))) ?? [])
  const brainstorm = Brainstorm.safeParse((await readJson(path.join(dir(p), "brainstorm.json"))) ?? {})
  return {
    ok: true as const,
    spec,
    problems: crossCheck(spec),
    decisions: decisions.success ? decisions.data : {},
    layout: layout.success ? layout.data : {},
    history: history.success ? history.data : [],
    brainstorm: brainstorm.success ? brainstorm.data : { sessions: [] },
    version: await version(p),
  }
}

// Changes when flow.json or any screenshot changes, so the canvas can live-reload
// while another session is still mapping or capturing.
export async function version(p: ProjectEntry) {
  const files = ["flow.json", "decisions.json", "history.json"].map((f) => path.join(dir(p), f))
  try {
    for (const f of await fs.readdir(path.join(dir(p), "screens"))) {
      files.push(path.join(dir(p), "screens", f))
    }
  } catch {}
  let latest = 0
  for (const f of files) {
    try {
      latest = Math.max(latest, (await fs.stat(f)).mtimeMs)
    } catch {}
  }
  return latest
}

export async function summarize(p: ProjectEntry): Promise<ProjectSummary> {
  const base = { ...p, screens: 0, flows: 0, edges: 0, states: 0, shots: 0, pins: 0 }
  try {
    const loaded = await loadProject(p)
    if (!loaded.ok) return { ...base, ok: false, error: loaded.error }
    const { spec, decisions } = loaded
    const states = spec.screens.flatMap((s) => s.states)
    return {
      ...base,
      ok: true,
      name: spec.project.name || p.name,
      screens: spec.screens.length,
      flows: spec.flows.length,
      edges: spec.edges.length,
      states: states.length,
      shots: states.filter((s) => s.image).length,
      pins: Object.keys(decisions).length,
      updatedAt: new Date(loaded.version).toISOString(),
    }
  } catch (e) {
    return { ...base, ok: false, error: (e as Error).message }
  }
}

export async function writeDecisions(p: ProjectEntry, data: unknown) {
  const parsed = Decisions.parse(data)
  await fs.writeFile(path.join(dir(p), "decisions.json"), JSON.stringify(parsed, null, 2) + "\n")
}

export async function markReviewed(p: ProjectEntry, ats: string[]) {
  const file = path.join(dir(p), "history.json")
  const parsed = History.safeParse((await readJson(file)) ?? [])
  if (!parsed.success) return
  const set = new Set(ats)
  const next = parsed.data.map((h) => (set.has(`${h.screen}/${h.state}@${h.at}`) ? { ...h, reviewed: true } : h))
  await fs.writeFile(file, JSON.stringify(next, null, 2) + "\n")
}

export async function writeBrainstorm(p: ProjectEntry, data: unknown) {
  const parsed = Brainstorm.parse(data)
  await fs.writeFile(path.join(dir(p), "brainstorm.json"), JSON.stringify(parsed, null, 2) + "\n")
}

export async function writeLayout(p: ProjectEntry, data: unknown) {
  const parsed = Layout.parse(data)
  await fs.writeFile(path.join(dir(p), "layout.json"), JSON.stringify(parsed, null, 2) + "\n")
}

// Only files inside <project>/.userflow/ are ever served.
export function resolveAsset(p: ProjectEntry, rel: string) {
  const root = dir(p)
  const full = path.resolve(root, rel)
  if (!full.startsWith(root + path.sep)) return undefined
  return full
}
