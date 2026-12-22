import { connection } from "next/server"
import Link from "next/link"

import { AddProject } from "@/components/projects/add-project"
import { StatusChip } from "@/components/ui/status-chip"
import { IconArrowRight } from "@/lib/icons"
import { listProjects, summarize } from "@/lib/projects"
import { laneColor } from "@/lib/visual"

// A local tool: always read the disk fresh, never prerender.
export const instant = false

export default async function Home() {
  await connection()
  const projects = await Promise.all((await listProjects()).map(summarize))

  return (
    <main className="min-h-svh bg-background px-4 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-10">
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="flex items-center gap-2.5 text-base font-extrabold text-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" className="size-7" /> Userflow
            </span>
            <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-balance text-foreground">Every screen, state and trigger, on one canvas.</h1>
            <p className="text-base leading-relaxed text-secondary-foreground">
              Run <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-sm">/userflow</code> in any
              project with your coding agent. It maps the flows, captures the screens and shows up here.
            </p>
          </div>
          <AddProject />
        </header>

        {projects.length === 0 ? (
          <div className="panel flex flex-col items-start gap-3 rounded-xl p-8">
            <h2 className="text-lg font-bold">No projects yet</h2>
            <p className="max-w-xl text-sm text-secondary-foreground">
              Open a project in Claude Code, Codex, Gemini CLI, Cursor or GitHub Copilot and run /userflow. When it finishes, the project appears here on its own.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/p/${p.id}`}
                  className="panel group flex h-full flex-col gap-5 rounded-xl p-6 transition-[border-color,translate] duration-150 hover:-translate-y-0.5 hover:border-foreground"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-xl font-extrabold tracking-tight text-foreground">{p.name}</span>
                      <span className="truncate font-mono text-xs text-muted-foreground">{p.path}</span>
                    </div>
                    <IconArrowRight size={20} className="mt-1 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
                  </div>
                  {p.ok ? (
                    <>
                      <FlowLine flows={p.flows} />
                      <dl className="grid grid-cols-4 gap-2">
                        {[
                          ["Flows", p.flows],
                          ["Screens", p.screens],
                          ["States", p.states],
                          ["Triggers", p.edges],
                        ].map(([label, value]) => (
                          <div key={label} className="flex flex-col-reverse">
                            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                            <dd className="text-2xl font-extrabold text-foreground tabular-nums">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  ) : (
                    <StatusChip tone="danger">Map has errors</StatusChip>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {p.ok && (
                      <StatusChip tone={p.shots === p.states ? "success" : p.shots ? "info" : "neutral"}>
                        {p.shots} of {p.states} states captured
                      </StatusChip>
                    )}
                    {p.pins > 0 && <StatusChip tone="warning">{p.pins} pins</StatusChip>}
                    {p.updatedAt && <span className="ml-auto">Updated {new Date(p.updatedAt).toLocaleString()}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}

// The project as a metro line: one numbered stop per flow, in the colours used on the canvas.
function FlowLine({ flows }: { flows: number }) {
  return (
    <div className="flex items-center" aria-hidden>
      {Array.from({ length: Math.min(flows, 8) }, (_, i) => (
        <span key={i} className="flex flex-1 items-center last:flex-none">
          <span
            className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold tabular-nums"
            style={{ background: laneColor(i), color: "var(--line-foreground)" }}
          >
            {i + 1}
          </span>
          {i < Math.min(flows, 8) - 1 && <span className="h-1 flex-1" style={{ background: laneColor(i) }} />}
        </span>
      ))}
    </div>
  )
}
