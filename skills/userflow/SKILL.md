---
name: userflow
description: Map the current project's user flows (every screen, state, trigger and edge case) into .userflow/ and capture real screenshots, so the user can review it as a UX director on their local Userflow canvas. Use when the user types /userflow, asks to "map the flows", "show this project on the canvas", "update the userflow", "capture the screens", or asks to apply the decisions/pins they made on the canvas.
---

# /userflow - map this project for the Userflow canvas

This skill lives inside the Userflow repo, at `skills/userflow`, and `pnpm skill` links it
into the agents' skills folders (`~/.claude/skills`, `~/.agents/skills` or
`~/.copilot/skills`). Find the repo (call it `UF`) by following the link from the folder
this file was loaded from, for example:
`UF=$(cd -P ~/.agents/skills/userflow && cd ../.. && pwd)`. If `$UF/lib/spec.ts` doesn't
exist, the skill was copied instead of linked: ask the user where they cloned Userflow.
Run every `pnpm` command below from inside `UF`.

It reads `<project>/.userflow/` and live-reloads within 2 seconds of any change.
The user reviews the map visually, like a UX director, so write for a designer.

## What you produce, inside the CURRENT project only

```
.userflow/flow.json        the map (schema: UF/lib/spec.ts, read it first)
.userflow/capture.json     Playwright recipe for the screenshots (format: top of UF/scripts/capture.mjs)
.userflow/screens/*.png    one screenshot per screen state (written by the capture script)
.userflow/decisions.json   written by the CANVAS, never by you (the director's pins)
.userflow/layout.json      written by the canvas (dragged positions), never by you
```

Never edit the project's source to make mapping or capture work. If the app can't
render a screen in a browser, work on a throwaway copy outside the project (see Capture).

## Steps

1. **Read the schema**: `UF/lib/spec.ts`. Every field there is the contract.
2. **Map** (read every route/screen file, navigation call, guard, query and form):
   - `flows`: the user journeys (auth, onboarding, core loop, payments, settings...). Order = the order a new user meets them.
   - `screens`: every route, plus modals, sheets, dialogs, OS/system screens and external hops (payment provider, store, browser) as `kind`. `status`: built / partial / placeholder / missing (missing = the code or plan needs it but it doesn't exist). `entry: true` on each flow's first screen. `file` relative to the project root.
   - `states` per screen: default, loading, empty, error, success, filled, disabled, locked, edge. `when` = the concrete trigger in plain words ("OTP endpoint returns 429"). Add `kind: "edge"` with a note starting "Not handled:" for real cases the code ignores. Never invent states the code can't produce.
   - `edges`: every navigation, redirect, guard, deep link, back. `trigger` in designer words ("Tap Pay", "OTP wrong 3 times"). `kind`: primary (happy path), branch (choice/condition), error, system (redirect/guard/deep link), back. `fromState` when the edge leaves a specific state; `condition` for guards.
   - `notes`: the UX risks you found (dead ends, missing confirmations, placeholders on the critical path, silent failures). Short and specific; this is the most valuable part for the director.
   - `project`: name, platform (mobile/web/desktop), viewport (390x844 mobile, 1440x900 web), summary, generatedAt, commit.
   - Plain, short words, in the language the team uses.
   - When updating an existing map: keep ids stable (decisions.json and layout.json key on them).
3. **Validate**: `cd UF && pnpm -s validate <project>`. Must print ✓.
4. **Capture**:
   - Find how the app renders in a browser (web dev server, Expo web, Storybook). If guards, native-only code or auth block it, write `.userflow/shadow.sh` that copies the project to `~/.userflow/shadows/<name>` (rsync source, `cp -R` node_modules), patches only the copy, and starts its dev server with env vars on the command line. Never write .env files.
   - Write `.userflow/capture.json`: the default state of every renderable screen first, then other states. Force states with network stubs (`routes`: long delay = loading, `[]` = empty, 500 = error), form steps and query params.
   - Run `cd UF && pnpm -s capture <project>` (`--only <screenId>` to redo one).
   - **Look at every PNG** you produced (open each image file and view it). It must show that screen in that state: not a redirect, not a blank or half-loaded frame, not an error overlay. Fix and recapture; delete wrong PNGs and remove their `image` field.
   - Stop any server you started.
5. **Register** (once): `cd UF && pnpm -s register <project> "<Name>"`.
6. **Tell the user**: open http://localhost:4400 (start it with `cd UF && pnpm dev` if it isn't running). Report in visual terms: flows, screens, states, how many captured, the top 3-5 notes, and what couldn't be captured and why.

## Applying the director's pins (the handoff loop)

The user pastes a "Userflow handoff" prompt from the canvas, or says "apply my pins".
Pins live in `.userflow/decisions.json`. Keys: `screen:<id>`, `edge:<id>`, and
`spot:<screenId>:<random>` (a spot on a screenshot: `spot.state`, `spot.x`/`spot.y` in %
of the image; open the PNG to see exactly where). Each pin has `status`
(approved / rework / question), `note` and `progress` (open / doing / done).

Never edit decisions.json by hand. From the userflow folder:
```
pnpm pin <project> list                          the open work
pnpm pin <project> doing <key>                   when you start a pin
pnpm pin <project> done <key> "<what changed>"   when it's fixed or answered
```
- `question`: answer in chat with file:line evidence, then mark it done with a one-line answer.
- `rework`: propose the change for ONE pin, wait for approval, build it, update flow.json, recapture
  with `pnpm capture <project> --only <screenId>` (the old screenshot is kept automatically for the
  canvas's before/after view), then mark it done. Next pin.
- `approved` or `done`: leave alone. The director accepts or reopens done pins on the canvas.
