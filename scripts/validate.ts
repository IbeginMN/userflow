// Checks a project's .userflow/flow.json against the schema:
//   pnpm validate <project-path>
import { readFileSync } from "node:fs"
import path from "node:path"

import { crossCheck, FlowSpec } from "../lib/spec"

const project = process.argv[2]
if (!project) {
  console.error("Usage: pnpm validate <project-path>")
  process.exit(1)
}
const file = path.join(path.resolve(project), ".userflow", "flow.json")
const parsed = FlowSpec.safeParse(JSON.parse(readFileSync(file, "utf8")))
if (!parsed.success) {
  for (const i of parsed.error.issues) console.error(`✗ ${i.path.join(".")}: ${i.message}`)
  process.exit(1)
}
const problems = crossCheck(parsed.data)
for (const p of problems) console.error(`✗ ${p}`)
const s = parsed.data
const states = s.screens.flatMap((x) => x.states)
console.log(
  `${problems.length ? "✗" : "✓"} ${s.project.name}: ${s.flows.length} flows, ${s.screens.length} screens, ` +
    `${states.length} states (${states.filter((x) => x.image).length} captured), ${s.edges.length} triggers`
)
process.exit(problems.length ? 1 : 0)
