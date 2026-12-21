"use client"

import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { IconPlus } from "@/lib/icons"

export function AddProject() {
  const router = useRouter()
  const [path, setPath] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!path.trim()) return
    setBusy(true)
    setError(null)
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: path.trim() }),
    })
    const json = await res.json()
    setBusy(false)
    if (!res.ok) return setError(json.error)
    router.push(`/p/${json.id}`)
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={path}
          onChange={(e) => setPath(e.target.value)}
          placeholder="/path/to/project"
          aria-label="Project folder"
          className="h-11 font-mono text-sm"
        />
        <Button type="submit" size="lg" loading={busy}>
          <IconPlus /> Add
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  )
}
