import { NextResponse } from "next/server"

import { getProject, markReviewed } from "@/lib/projects"

// Body: { reviewed: ["<screen>/<state>@<at>", ...] }
export async function PUT(request: Request, ctx: RouteContext<"/api/projects/[id]/history">) {
  const project = await getProject((await ctx.params).id)
  if (!project) return NextResponse.json({ error: "Unknown project" }, { status: 404 })
  const { reviewed } = (await request.json()) as { reviewed?: string[] }
  await markReviewed(project, reviewed ?? [])
  return NextResponse.json({ ok: true })
}
