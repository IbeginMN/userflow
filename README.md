# Userflow

**See any app as a map of its screens, states and triggers.** Then review it flow by flow,
pin what needs to change, and hand the pins back to your AI coding agent.

**[Try the live demo](https://ibeginmn.github.io/userflow/)** - nothing to install.

**Works with** Claude Code, Codex, Gemini CLI, Cursor and GitHub Copilot. Userflow is an
[Agent Skill](https://agentskills.io) (a `SKILL.md` file), the format all five read.

![Mapping a sample bakery app, pinning a problem, handing it to Claude Code, then comparing before and after](docs/demo.gif)

Drawn like a metro map: each flow is a coloured line, each screen a station. The screens
are real screenshots of your app, one for each state: empty, loading, error and so on.

Userflow runs on your own computer. Your maps and screenshots stay in your project folder.

## Try it with the sample app

You need [Node.js](https://nodejs.org) 22 or newer and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/IbeginMN/userflow.git
cd userflow
pnpm install
pnpm register examples/bakery
pnpm dev
```

Open http://localhost:4400 and pick **Crumb Bakery**, a made-up app that comes with the repo.

## Map your own app

You need one AI coding agent. From the userflow folder, set up once:

```bash
pnpm skill                              # adds /userflow to every agent it finds
pnpm exec playwright install chromium   # the browser that takes screenshots
```

`pnpm skill` links the skill into each agent's skills folder and never replaces a skill you
already have. For an agent you haven't opened yet, name it: `pnpm skill --agent codex`.

Then open your app's project in your agent and ask for Userflow:

| Agent | How to start it | Skill folder `pnpm skill` links |
|---|---|---|
| Claude Code | type `/userflow` | `~/.claude/skills` |
| Cursor | type `/userflow` in Agent chat | `~/.claude/skills` |
| Codex (CLI, IDE) | type `$userflow` | `~/.agents/skills` |
| Gemini CLI | ask "map the flows with userflow" | `~/.agents/skills` |
| GitHub Copilot (CLI, VS Code) | type `/userflow` in your prompt | `~/.agents/skills`, `~/.copilot/skills` |

The agent reads the code, maps every flow, takes the screenshots, and your project shows up
on the canvas. It needs to run shell commands and open images, which all five can do.

## What you can do

![A selected screen with its links, states and decision](docs/review.png)

- **Follow the links.** See every way into and out of a screen, or the shortest route
  between two.
- **Check every state**, not only the happy path. Missing screens are marked too.
- **Pin decisions.** Mark a screen Approved, Rework or Question, or pin one exact spot on
  its screenshot.
- **Hand off.** Copy your pins as one prompt for your agent, then compare before and after.
- **Present and brainstorm.** Walk the team through each flow, and add notes and proposed
  screens live.

## Using the canvas

| Do | How |
|---|---|
| See a screen's links | Hover it |
| Open details, states, decision | Click it |
| Preview another state | Hover or click a dot under the frame |
| Every way in / out | Select a screen, then `I` / `O` |
| Shortest route A to B | `R`, click start, click destination |
| Show every trigger label | `T` |
| Filter by trigger type | Lens panel (bottom left) |
| Jump to a flow | `1`-`9`, or `/` to find |
| Present flow by flow | `F`, then arrow keys |
| Brainstorm with the team | `B` (see below) |
| Light / dark | `D` |
| Clear | `Esc` |

Selections, reach, routes and lens are kept in the URL, so a link reopens the same view.

## The handoff loop

1. Pin on the canvas: select a screen or trigger and choose Rework or Question, or open a
   screen large (double-click it) and click a spot on the screenshot.
2. Pins button → **Copy handoff** → paste into your agent, in that project.
3. The session works each pin, recaptures the screen and marks the pin done (`pnpm pin`).
4. The canvas shows it live: a green **Review** badge on the screen, a "Done, waiting for
   your review" group in Pins, and the old vs new screenshot under **Before / after**.
5. You **Accept** (becomes Approved) or **Reopen** it.

## Brainstorm with the team

Press `B` (or the bulb button) while presenting. A dock appears at the bottom with tools:

| Tool | Key | What it does |
|---|---|---|
| Select | `V` | Move notes and proposed screens |
| Note | `N` | Click a screen, trigger or empty space and type what someone said. Switch it between Idea, Problem and Question |
| New screen | `S` | Click inside a flow to place a proposed screen, then name it |
| New path | `C` | Click the start screen, then where it leads, then name the trigger |
| Remove | `X` | Mark a screen or trigger the team wants gone. Click again to undo |

Proposals are pink and dashed: they never change the real map, which must match the app.
After the meeting, open the notes button in the dock: **Copy summary** for chat or a doc,
and **Pin** (or **Pin all**) to turn items into pins for the handoff loop. Sessions are
saved in `.userflow/brainstorm.json`; pick an older one from the session menu in the dock.

## The files

`/userflow` writes a `.userflow/` folder inside your project:

| File | Written by | What |
|---|---|---|
| `flow.json` | the project session | flows, screens, states, triggers, notes (schema: `lib/spec.ts`) |
| `capture.json` | the project session | Playwright recipe for screenshots |
| `screens/*.png` | `pnpm capture` | one image per screen state |
| `decisions.json` | canvas + `pnpm pin` | your pins: Approved / Rework / Question, note, progress (open / doing / done) |
| `history.json`, `history/` | `pnpm capture` | old screenshots kept when a screen changes (before / after) |
| `layout.json` | the canvas | positions of screens you dragged |
| `brainstorm.json` | the canvas | notes and proposals from team sessions |

The canvas picks up changes within 2 seconds. You can also run the steps yourself, from the
userflow folder:

```bash
pnpm validate <project>          # check flow.json
pnpm capture <project> [--only <screenId>]
pnpm register <project> [name]   # add it to ~/.userflow/projects.json
pnpm pin <project> list | doing <key> | done <key> "<what changed>"
```

To retake the sample app's screenshots, serve it first:
`python3 -m http.server 8099 -d examples/bakery`

## Good to know

- Userflow has no login. It's made for your own computer, so don't put it on a public server.
- While it runs, other devices on your network can open it. To stop that, start it with
  `pnpm dev --hostname 127.0.0.1`.

The live demo is built from the sample app with `pnpm build:demo`, which writes plain files to `out/`.

Ideas for the tool are in [BACKLOG.md](BACKLOG.md). Issues and pull requests are welcome.

Built with Next.js, React Flow, Tailwind CSS and Tabler icons.

## Licence

[MIT](LICENSE)
