import { ProjectView } from "@/components/projects/project-view"

// A local tool: always read the disk fresh, never prerender.
export const instant = false

export default async function ProjectPage({ params }: PageProps<"/p/[id]">) {
  const { id } = await params
  return <ProjectView id={id} />
}
