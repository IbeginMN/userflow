#!/usr/bin/env node
// Builds the online demo as plain files in out/ (hosted on GitHub Pages):
//   pnpm build:demo
// It copies the app into .demo/, swaps the server pages for demo/page.tsx and
// exports it. The app itself is not changed.
import { spawnSync } from "node:child_process"
import { promises as fs } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const work = path.join(root, ".demo")
const out = path.join(root, "out")
const sample = path.join(root, "examples/bakery/.userflow")

await fs.rm(work, { recursive: true, force: true })
await fs.mkdir(path.join(work, "app"), { recursive: true })
for (const dir of ["components", "lib", "demo", "public", "examples"]) {
  await fs.cp(path.join(root, dir), path.join(work, dir), { recursive: true })
}
for (const file of ["package.json", "tsconfig.json"]) await fs.copyFile(path.join(root, file), path.join(work, file))
await fs.copyFile(path.join(root, "app/layout.tsx"), path.join(work, "app/layout.tsx"))
await fs.copyFile(path.join(root, "demo/page.tsx"), path.join(work, "app/page.tsx"))
// .demo/ is git-ignored, and Tailwind skips ignored folders unless they are named.
const css = await fs.readFile(path.join(root, "app/globals.css"), "utf8")
const sources = ["app", "components", "demo", "lib"].map((d) => `@source "../${d}";`).join("\n")
await fs.writeFile(path.join(work, "app/globals.css"), css.replace('@import "tw-animate-css";', `$&\n${sources}`))
await fs.writeFile(
  path.join(work, "next.config.mjs"),
  `export default {
  output: "export",
  basePath: "/userflow",
  turbopack: {
    root: ${JSON.stringify(root)},
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
}
`
)
for (const dir of ["screens", "history"]) {
  await fs.cp(path.join(sample, dir), path.join(work, "public/sample", dir), { recursive: true })
}
await fs.copyFile(path.join(root, "docs/canvas.png"), path.join(work, "public/share.png"))

const next = path.join(root, "node_modules/next/dist/bin/next")
const { status } = spawnSync(process.execPath, [next, "build"], { cwd: work, stdio: "inherit" })
if (status === 0) {
  await fs.rm(out, { recursive: true, force: true })
  await fs.rename(path.join(work, "out"), out)
  // GitHub Pages hides folders that start with "_" unless this file exists.
  await fs.writeFile(path.join(out, ".nojekyll"), "")
  console.log(`\nDemo ready in ${out}`)
}
await fs.rm(work, { recursive: true, force: true })
process.exit(status ?? 1)
