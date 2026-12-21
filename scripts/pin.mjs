#!/usr/bin/env node
// Lets a coding session move a director's pin through the handoff loop:
//   pnpm pin <project> list                          open + in-progress pins
//   pnpm pin <project> doing <key>                   started working on it
//   pnpm pin <project> done <key> "<what changed>"   fixed, waiting for review
// <key> is the pin's key in .userflow/decisions.json, e.g. screen:verify
import { promises as fs } from "node:fs"
import path from "node:path"

const [project, action, key, ...rest] = process.argv.slice(2)
if (!project || !action) {
  console.error('Usage: pnpm pin <project> list | doing <key> | done <key> "<resolution>"')
  process.exit(1)
}
const file = path.join(path.resolve(project), ".userflow", "decisions.json")
const pins = JSON.parse(await fs.readFile(file, "utf8").catch(() => "{}"))

if (action === "list") {
  const open = Object.entries(pins).filter(([, d]) => d.status !== "approved" && (d.progress ?? "open") !== "done")
  if (!open.length) console.log("No open pins.")
  for (const [k, d] of open) {
    const spot = d.spot ? ` (state ${d.spot.state}, at ${Math.round(d.spot.x)}% / ${Math.round(d.spot.y)}%)` : ""
    console.log(`${k}  [${d.status}, ${d.progress ?? "open"}]${spot}\n  ${d.note || "(no note)"}`)
  }
  process.exit(0)
}

if (!pins[key]) {
  console.error(`No pin "${key}". Run: pnpm pin ${project} list`)
  process.exit(1)
}
if (action === "doing") {
  pins[key] = { ...pins[key], progress: "doing", updatedAt: new Date().toISOString() }
} else if (action === "done") {
  const resolution = rest.join(" ").trim()
  if (!resolution) {
    console.error("Say in one line what changed.")
    process.exit(1)
  }
  const now = new Date().toISOString()
  pins[key] = { ...pins[key], progress: "done", resolution, resolvedAt: now, updatedAt: now }
} else {
  console.error(`Unknown action "${action}"`)
  process.exit(1)
}
await fs.writeFile(file, JSON.stringify(pins, null, 2) + "\n")
console.log(`${key} → ${pins[key].progress}`)
