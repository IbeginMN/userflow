#!/usr/bin/env node
// Registers a project with the userflow canvas: node scripts/register.mjs <project-path> [name]
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"

const [target, name] = process.argv.slice(2)
if (!target) {
  console.error("Usage: node scripts/register.mjs <project-path> [name]")
  process.exit(1)
}
const resolved = path.resolve(target)
await fs.access(path.join(resolved, ".userflow", "flow.json")).catch(() => {
  console.error(`No .userflow/flow.json in ${resolved}`)
  process.exit(1)
})
const registry = path.join(os.homedir(), ".userflow", "projects.json")
let list = []
try {
  list = JSON.parse(await fs.readFile(registry, "utf8"))
} catch {}
if (!list.some((p) => path.resolve(p.path) === resolved)) {
  list.push({ path: resolved, ...(name ? { name } : {}) })
  await fs.mkdir(path.dirname(registry), { recursive: true })
  await fs.writeFile(registry, JSON.stringify(list, null, 2))
  console.log(`Registered ${resolved}`)
} else {
  console.log(`Already registered: ${resolved}`)
}
