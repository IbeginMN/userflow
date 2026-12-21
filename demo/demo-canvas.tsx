"use client"

import dynamic from "next/dynamic"

import type { ProjectPayload } from "@/components/canvas/flow-canvas"
import { Button } from "@/components/ui/button"
import { IconArrowRight } from "@/lib/icons"

// The canvas reads the address bar and the window size, so it only runs in the browser.
const FlowCanvas = dynamic(() => import("@/components/canvas/flow-canvas").then((m) => m.FlowCanvas), { ssr: false })

export function DemoCanvas({ data }: { data: ProjectPayload }) {
  return (
    <main className="h-svh bg-background">
      <FlowCanvas data={data} live={false} />
      <div className="fixed top-22 left-4 z-20 flex items-center gap-3">
        <Button asChild>
          <a href="https://github.com/IbeginMN/userflow">
            Get Userflow <IconArrowRight />
          </a>
        </Button>
        <span className="text-sm font-medium text-muted-foreground max-md:hidden">Demo: nothing is saved</span>
      </div>
    </main>
  )
}
