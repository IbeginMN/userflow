import type { Decisions, FlowSpec } from "@/lib/spec"

// Turns the open pins into one prompt the director pastes into the project's
// coding agent session. The session works them through the /userflow skill.
export function handoffPrompt(spec: FlowSpec, decisions: Decisions, projectPath: string) {
  const open = Object.entries(decisions).filter(
    ([, d]) => d.status !== "approved" && d.progress !== "done"
  )
  if (!open.length) return null

  const lines = open.map(([key, d], i) => {
    const [type, rest] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)]
    let where = key
    if (type === "screen" || type === "spot") {
      const screenId = type === "spot" ? rest.split(":")[0] : rest
      const screen = spec.screens.find((s) => s.id === screenId)
      where = `Screen "${screen?.name ?? screenId}"${screen?.file ? ` (${screen.file})` : ""}`
      if (d.spot) {
        const state = screen?.states.find((s) => s.id === d.spot!.state)
        where += `, state "${state?.name ?? d.spot.state}", the spot at ${Math.round(d.spot.x)}% from left and ${Math.round(d.spot.y)}% from top of its screenshot${state?.image ? ` (.userflow/${state.image})` : ""}`
      }
    } else if (type === "idea") {
      const screen = spec.screens.find((s) => s.id === d.idea?.screen)
      where = `Team brainstorm: ${d.idea?.title ?? rest}${screen ? ` (screen "${screen.name}"${screen.file ? `, ${screen.file}` : ""})` : ""}`
    } else if (type === "edge") {
      const e = spec.edges.find((x) => x.id === rest)
      const from = spec.screens.find((s) => s.id === e?.from)?.name
      const to = spec.screens.find((s) => s.id === e?.to)?.name
      where = `Trigger "${e?.trigger ?? rest}" (${from} → ${to})`
    }
    const tag = d.status === "question" ? "Question" : "Rework"
    const doing = d.progress === "doing" ? " [already in progress]" : ""
    return `${i + 1}. [${tag}]${doing} ${where}\n   Pin key: ${key}\n   Note: ${d.note || "(no note)"}`
  })

  return `Userflow handoff for ${spec.project.name} (${projectPath}).
Use the /userflow skill. ${open.length} open ${open.length === 1 ? "pin" : "pins"} from my canvas review:

${lines.join("\n\n")}

How to work them:
- Questions: answer in chat with file:line evidence, then mark the pin done.
- Rework: propose the change for one pin, wait for my approval, then build it.
- Before starting a pin: pnpm pin ${projectPath} doing <pin key>   (run in the userflow folder)
- When a pin is fixed: update .userflow/flow.json, recapture that screen with pnpm capture ${projectPath} --only <screenId>, then pnpm pin ${projectPath} done <pin key> "<what changed, one line>"`
}
