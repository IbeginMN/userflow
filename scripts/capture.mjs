#!/usr/bin/env node
// Takes one screenshot per screen state, driven by <project>/.userflow/capture.json,
// and writes the image paths back into flow.json.
//
//   node scripts/capture.mjs <project-path> [--only <screenId>] [--dry]
//
// capture.json:
// {
//   "baseUrl": "http://localhost:8099",          // the running app
//   "viewport": { "width": 390, "height": 844 },   // defaults to flow.json's viewport
//   "scale": 2,                                    // device pixel ratio
//   "colorScheme": "dark",
//   "permissions": ["camera"],                     // granted to the page
//   "launchArgs": ["--use-fake-device-for-media-stream"],
//   "init": "localStorage.setItem('x','1')",       // JS run before every page script
//                                                  (a shot's own "init" runs after it)
//   "routes": [ Stub ],                            // network stubs for every shot
//   "shots": [
//     {
//       "screen": "login", "state": "error",       // must exist in flow.json
//       "path": "/login?phone=99112233",
//       "init": "sessionStorage.setItem('y','1')", // extra init for this shot only
//       "routes": [ Stub ],                        // extra stubs for this shot only
//       "steps": [ Step ],                         // what to do before the shot
//       "waitFor": "text=Wrong code",              // optional selector to wait for
//       "delay": 400                               // settle time before the shot (ms)
//     }
//   ]
// }
// Stub: { "url": "**/v1/tips*", "method": "GET", "status": 200, "json": [...],
//         "body": "text", "delay": 30000 }    (a long delay holds a loading state)
//       { "url": "...", "abort": true }       (fails like a dropped connection)
// Step: { "click": sel } | { "fill": [sel, text] } | { "type": text } | { "press": key }
//       | { "wait": ms } | { "waitFor": sel } | { "goto": path } | { "eval": js }
//       | { "hover": sel }
import { promises as fs } from "node:fs"
import path from "node:path"
import pixelmatch from "pixelmatch"
import { chromium } from "playwright"
import { PNG } from "pngjs"

const args = process.argv.slice(2)
const project = args.find((a) => !a.startsWith("--"))
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null
const dry = args.includes("--dry")
if (!project) {
  console.error("Usage: node scripts/capture.mjs <project-path> [--only <screenId>] [--dry]")
  process.exit(1)
}

const dir = path.join(path.resolve(project), ".userflow")
const flow = JSON.parse(await fs.readFile(path.join(dir, "flow.json"), "utf8"))
const recipe = JSON.parse(await fs.readFile(path.join(dir, "capture.json"), "utf8"))
const viewport = recipe.viewport ?? flow.project.viewport ?? { width: 390, height: 844 }
await fs.mkdir(path.join(dir, "screens"), { recursive: true })

const screens = new Map(flow.screens.map((s) => [s.id, s]))
const shots = recipe.shots.filter((s) => !only || s.screen === only)
for (const shot of shots) {
  const screen = screens.get(shot.screen)
  if (!screen) throw new Error(`capture.json: unknown screen "${shot.screen}"`)
  if (!screen.states.some((st) => st.id === shot.state)) {
    throw new Error(`capture.json: screen "${shot.screen}" has no state "${shot.state}"`)
  }
}
if (dry) {
  console.log(`${shots.length} shots look valid.`)
  process.exit(0)
}

const browser = await chromium.launch({ args: recipe.launchArgs ?? [] })
const results = []
const failed = []

async function applyStubs(page, stubs = []) {
  // Later stubs win, so per-shot stubs override the global ones.
  for (const stub of stubs) {
    await page.route(stub.url, async (route) => {
      const method = route.request().method()
      // CORS preflights get the generic answer below, never a stub's body.
      if (method === "OPTIONS") return route.fallback()
      if (stub.method && method !== stub.method.toUpperCase()) return route.fallback()
      if (stub.delay) await new Promise((r) => setTimeout(r, stub.delay))
      if (stub.abort) return route.abort("internetdisconnected").catch(() => {})
      // A long delay can outlive the shot: its page is closed by then.
      await route
        .fulfill({
          status: stub.status ?? 200,
          contentType: stub.json !== undefined ? "application/json" : "text/plain",
          headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
          body: stub.json !== undefined ? JSON.stringify(stub.json) : (stub.body ?? ""),
        })
        .catch(() => {})
    })
  }
}

async function run(page, step) {
  if (step.click) await page.click(step.click)
  else if (step.fill) await page.fill(step.fill[0], step.fill[1])
  else if (step.type) await page.keyboard.type(step.type)
  else if (step.press) await page.keyboard.press(step.press)
  else if (step.wait) await page.waitForTimeout(step.wait)
  else if (step.waitFor) await page.waitForSelector(step.waitFor, { timeout: 15000 })
  else if (step.goto) await page.goto(new URL(step.goto, recipe.baseUrl).toString())
  else if (step.eval) await page.evaluate(step.eval)
  else if (step.hover) await page.hover(step.hover)
}

// A screenshot counts as changed when more than 0.3% of its pixels differ, so
// clock text or a blinking caret doesn't flood the before/after history.
function changed(a, b) {
  const pa = PNG.sync.read(a)
  const pb = PNG.sync.read(b)
  if (pa.width !== pb.width || pa.height !== pb.height) return true
  const diff = pixelmatch(pa.data, pb.data, null, pa.width, pa.height, { threshold: 0.1 })
  return diff / (pa.width * pa.height) > 0.003
}

// Keeps the old image in history/ and logs it, so the canvas can show before/after.
async function keepBefore(shot, name, previous) {
  const at = new Date().toISOString()
  const before = `history/${name.replace(/\.png$/, "")}--${at.replace(/[:.]/g, "-")}.png`
  await fs.mkdir(path.join(dir, "history"), { recursive: true })
  await fs.writeFile(path.join(dir, before), previous)
  const file = path.join(dir, "history.json")
  const log = JSON.parse(await fs.readFile(file, "utf8").catch(() => "[]"))
  // The image an older entry called "after" is now this entry's "before".
  for (const h of log) if (h.after === `screens/${name}`) h.after = before
  log.push({ screen: shot.screen, state: shot.state, before, after: `screens/${name}`, at, reviewed: false })
  await fs.writeFile(file, JSON.stringify(log, null, 2) + "\n")
  console.log(`  ↺ ${name} changed, old version kept`)
}

for (const shot of shots) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: recipe.scale ?? 2,
    colorScheme: recipe.colorScheme ?? "dark",
    isMobile: flow.project.platform === "mobile",
    hasTouch: flow.project.platform === "mobile",
    permissions: recipe.permissions ?? [],
  })
  if (recipe.init) await context.addInitScript(recipe.init)
  if (shot.init) await context.addInitScript(shot.init)
  const page = await context.newPage()
  // Preflight requests from a stubbed origin need an answer too. The "*"
  // wildcard doesn't cover Authorization, so the asked-for headers are echoed.
  await page.route("**/*", (route) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-headers":
              route.request().headers()["access-control-request-headers"] || "*",
            "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          },
        })
      : route.fallback()
  )
  await applyStubs(page, recipe.routes)
  await applyStubs(page, shot.routes)
  const name = `${shot.screen}--${shot.state}.png`
  try {
    await page.goto(new URL(shot.path ?? "/", recipe.baseUrl).toString(), { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {})
    for (const step of shot.steps ?? []) await run(page, step)
    if (shot.waitFor) await page.waitForSelector(shot.waitFor, { timeout: 15000 })
    await page.waitForTimeout(shot.delay ?? 600)
    const target = path.join(dir, "screens", name)
    const previous = await fs.readFile(target).catch(() => null)
    const next = await page.screenshot()
    if (previous && changed(previous, next)) await keepBefore(shot, name, previous)
    await fs.writeFile(target, next)
    results.push({ ...shot, image: `screens/${name}` })
    console.log(`✓ ${name}`)
  } catch (e) {
    console.log(`✗ ${name}: ${e.message.split("\n")[0]}`)
    failed.push(shot)
  }
  await context.close()
}
await browser.close()

// Write the images into flow.json (re-read it: a mapping session may have changed it).
const fresh = JSON.parse(await fs.readFile(path.join(dir, "flow.json"), "utf8"))
for (const r of results) {
  const st = fresh.screens.find((s) => s.id === r.screen)?.states.find((x) => x.id === r.state)
  if (st) st.image = r.image
}
// A failed shot drops its old picture: it may no longer match the screen.
for (const f of failed) {
  const st = fresh.screens.find((s) => s.id === f.screen)?.states.find((x) => x.id === f.state)
  if (st?.image) {
    await fs.rm(path.join(dir, st.image), { force: true })
    delete st.image
  }
}
await fs.writeFile(path.join(dir, "flow.json"), JSON.stringify(fresh, null, 2) + "\n")
console.log(`\n${results.length} of ${shots.length} shots saved to ${path.join(dir, "screens")}`)
