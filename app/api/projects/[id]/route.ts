import { connection, NextResponse } from "next/server"

import { getProject, loadProject } from "@/lib/projects"

export async function GET(_: Request, ctx: RouteContext<"/api/projects/[id]">) {
  await connection()
  const project = await getProject((await ctx.params).id)
  if (!project) return NextResponse.json({ error: "Unknown project" }, { status: 404 })
  try {
    return NextResponse.json({ project, ...(await loadProject(project)) })
  } catch (e) {
    return NextResponse.json({ project, ok: false, error: (e as Error).message })
  }
}
