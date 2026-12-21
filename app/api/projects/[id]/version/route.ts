import { connection, NextResponse } from "next/server"

import { getProject, version } from "@/lib/projects"

export async function GET(_: Request, ctx: RouteContext<"/api/projects/[id]/version">) {
  await connection()
  const project = await getProject((await ctx.params).id)
  if (!project) return NextResponse.json({ error: "Unknown project" }, { status: 404 })
  return NextResponse.json({ version: await version(project) })
}
