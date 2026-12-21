import { NextResponse } from "next/server"

import { getProject, writeBrainstorm } from "@/lib/projects"

export async function PUT(request: Request, ctx: RouteContext<"/api/projects/[id]/brainstorm">) {
  const project = await getProject((await ctx.params).id)
  if (!project) return NextResponse.json({ error: "Unknown project" }, { status: 404 })
  try {
    await writeBrainstorm(project, await request.json())
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 })
  }
}
