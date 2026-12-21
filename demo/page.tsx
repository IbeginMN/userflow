import type { Metadata } from "next"
import { readFileSync } from "node:fs"
import path from "node:path"

import { DemoCanvas } from "@/demo/demo-canvas"
import { crossCheck, Decisions, FlowSpec, History } from "@/lib/spec"

// The online demo: the real canvas with the sample app baked in at build time.
// scripts/build-demo.mjs puts this file in place of app/page.tsx.
const BASE = "/userflow"
const title = "Userflow demo: a bakery app as a map"
const description = "See any app as a map of its screens, states and triggers."

export const metadata: Metadata = {
  metadataBase: new URL("https://ibeginmn.github.io"),
  title,
  description,
  icons: `${BASE}/icon.svg`,
  openGraph: { title, description, images: `${BASE}/share.png` },
  twitter: { card: "summary_large_image" },
}

const read = (file: string) =>
  JSON.parse(readFileSync(path.join(process.cwd(), "examples/bakery/.userflow", file), "utf8"))

export default function DemoPage() {
  const spec = FlowSpec.parse(read("flow.json"))
  return (
    <DemoCanvas
      data={{
        project: { id: "demo", name: spec.project.name, path: "examples/bakery" },
        spec,
        decisions: Decisions.parse(read("decisions.json")),
        history: History.parse(read("history.json")),
        layout: {},
        brainstorm: { sessions: [] },
        problems: crossCheck(spec),
        version: 1,
        assetBase: `${BASE}/sample`,
      }}
    />
  )
}
