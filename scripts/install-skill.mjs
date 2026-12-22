#!/usr/bin/env node
// Links the /userflow skill into the skills folders that AI coding agents read, so
// Claude Code, Codex, Gemini CLI, Cursor and GitHub Copilot can all use it.
//   pnpm skill                      link for every agent found (by its settings folder)
//   pnpm skill --agent codex        link for one agent, even if it isn't set up yet
// It only adds links. An existing skill with the same name is never replaced.

import { existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync, symlinkSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const home = os.homedir()
const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "userflow")

// Three folders cover the five agents (from each agent's docs, December 2026):
//   ~/.claude/skills   Claude Code; Cursor reads it too
//   ~/.agents/skills   the shared folder read by Codex, Gemini CLI and GitHub Copilot CLI
//   ~/.copilot/skills  GitHub Copilot in VS Code
const AGENTS = [
  { id: "claude", name: "Claude Code", home: ".claude", folder: ".claude/skills" },
  { id: "cursor", name: "Cursor", home: ".cursor", folder: ".claude/skills" },
  { id: "codex", name: "Codex", home: ".codex", folder: ".agents/skills" },
  { id: "gemini", name: "Gemini CLI", home: ".gemini", folder: ".agents/skills" },
  { id: "copilot", name: "GitHub Copilot", home: ".copilot", folder: ".agents/skills" },
  { id: "copilot", name: "GitHub Copilot in VS Code", home: ".copilot", folder: ".copilot/skills" },
]
const ids = [...new Set(AGENTS.map((a) => a.id))]

const flag = process.argv.indexOf("--agent")
const only = flag > -1 ? process.argv[flag + 1] : null
if (only && !ids.includes(only)) {
  console.error(`Unknown agent "${only}". Use one of: ${ids.join(", ")}`)
  process.exit(1)
}

const chosen = AGENTS.filter((a) => (only ? a.id === only : existsSync(path.join(home, a.home))))
if (!chosen.length) {
  console.log("No AI coding agent found in your home folder.")
  console.log(`Pick one: pnpm skill --agent <${ids.join("|")}>`)
  process.exit(0)
}

// One link per folder, shared by every agent that reads it.
const folders = new Map()
for (const a of chosen) folders.set(a.folder, [...(folders.get(a.folder) ?? []), a.name])

for (const [folder, names] of folders) {
  const dir = path.join(home, folder)
  const target = path.join(dir, "userflow")
  const shown = `~/${folder}/userflow`
  const who = names.join(", ")
  let stat = null
  try { stat = lstatSync(target) } catch {}
  if (stat) {
    const same = stat.isSymbolicLink() && existsSync(target) && realpathSync(target) === realpathSync(skill)
    if (same) console.log(`  ${who}: already linked (${shown})`)
    else console.log(`  ${who}: skipped, ${shown} already exists${stat.isSymbolicLink() ? ` (links to ${readlinkSync(target)})` : ""}. Move it away and run again to link this one.`)
    continue
  }
  mkdirSync(dir, { recursive: true })
  symlinkSync(skill, target, "dir")
  console.log(`  ${who}: linked ${shown}`)
}

console.log("\nRestart the agent, then ask it for /userflow in your app's project.")
