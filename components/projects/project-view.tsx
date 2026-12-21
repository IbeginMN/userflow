"use client"

import Link from "next/link"
import * as React from "react"

import { FlowCanvas, type ProjectPayload } from "@/components/canvas/flow-canvas"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { IconArrowLeft } from "@/lib/icons"

type Loaded = (ProjectPayload & { ok: true }) | { ok: false; error: string; project?: { name: string } }

// Loads a project and keeps it live: when another session rewrites flow.json or
// adds screenshots, the canvas picks it up within two seconds.
export function ProjectView({ id }: { id: string }) {
  const [data, setData] = React.useState<Loaded | null>(null)
  const version = React.useRef(0)

  const load = React.useCallback(async () => {
    const res = await fetch(`/api/projects/${id}`, { cache: "no-store" })
    const json = await res.json()
    if (!res.ok) return setData({ ok: false, error: json.error ?? "Could not load the project" })
    version.current = json.version
    setData(json)
  }, [id])

  React.useEffect(() => {
    const first = setTimeout(load, 0)
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${id}/version`, { cache: "no-store" })
        const { version: v } = await res.json()
        if (v && v !== version.current) load()
      } catch {}
    }, 2000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [id, load])

  if (!data) {
    return (
      <main className="grid h-svh place-items-center bg-background">
        <Spinner />
      </main>
    )
  }
  if (!data.ok) {
    return (
      <main className="grid h-svh place-items-center bg-background px-4">
        <div className="panel flex max-w-lg flex-col gap-4 rounded-xl p-8">
          <h1 className="text-2xl font-bold">This map can&apos;t be read</h1>
          <p className="text-sm text-secondary-foreground">
            The project&apos;s .userflow/flow.json doesn&apos;t match the format. Fix it from the project&apos;s
            session (run /userflow again), and this page reloads by itself.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-muted p-4 font-mono text-xs whitespace-pre-wrap text-destructive">
            {data.error}
          </pre>
          <Button asChild variant="outline" className="self-start">
            <Link href="/">
              <IconArrowLeft /> All projects
            </Link>
          </Button>
        </div>
      </main>
    )
  }
  return <FlowCanvas data={data} live />
}
