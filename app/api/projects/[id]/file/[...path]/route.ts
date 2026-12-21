import { connection } from "next/server"
import { promises as fs } from "node:fs"
import path from "node:path"

import { getProject, resolveAsset } from "@/lib/projects"

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
}

export async function GET(_: Request, ctx: RouteContext<"/api/projects/[id]/file/[...path]">) {
  await connection()
  const { id, path: parts } = await ctx.params
  const project = await getProject(id)
  const file = project && resolveAsset(project, parts.join("/"))
  const type = file && TYPES[path.extname(file).toLowerCase()]
  if (!file || !type) return new Response("Not found", { status: 404 })
  try {
    const body = await fs.readFile(file)
    return new Response(body, {
      headers: { "content-type": type, "cache-control": "no-cache" },
    })
  } catch {
    return new Response("Not found", { status: 404 })
  }
}
