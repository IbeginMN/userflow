import { connection, NextResponse } from "next/server"

import { addProject, listProjects, summarize } from "@/lib/projects"

export async function GET() {
  await connection()
  const projects = await listProjects()
  return NextResponse.json(await Promise.all(projects.map(summarize)))
}

export async function POST(request: Request) {
  const { path, name } = (await request.json()) as { path?: string; name?: string }
  if (!path) return NextResponse.json({ error: "Path is required" }, { status: 400 })
  try {
    return NextResponse.json({ id: await addProject(path, name) })
  } catch {
    return NextResponse.json(
      { error: "No .userflow/flow.json in that folder yet. Run /userflow in that project first." },
      { status: 404 }
    )
  }
}
