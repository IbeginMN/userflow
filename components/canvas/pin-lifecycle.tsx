"use client"

import { useCanvas } from "@/components/canvas/canvas-context"
import { Button } from "@/components/ui/button"
import { StatusChip } from "@/components/ui/status-chip"
import { IconArrowBackUp, IconCheck } from "@/lib/icons"
import type { Decision } from "@/lib/spec"

export const PROGRESS_LABEL = {
  open: { label: "Open", tone: "neutral" as const },
  doing: { label: "In progress", tone: "info" as const },
  done: { label: "Done, review it", tone: "success" as const },
}

// Where a Rework/Question pin stands in the handoff loop, plus the director's
// two moves once the coding session says it's done: accept or reopen.
export function PinLifecycle({ pinKey, pin }: { pinKey: string; pin: Decision }) {
  const { setDecision } = useCanvas()
  if (pin.status === "approved") return null
  const p = PROGRESS_LABEL[pin.progress]
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <StatusChip tone={p.tone}>{p.label}</StatusChip>
        {pin.progress === "doing" && <span className="text-xs text-muted-foreground">A session is working on it</span>}
      </div>
      {pin.progress === "done" && (
        <>
          {pin.resolution && (
            <p className="rounded-xl bg-success/12 px-3 py-2 text-sm leading-relaxed text-foreground">
              <span className="font-semibold">What changed: </span>
              {pin.resolution}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setDecision(pinKey, { status: "approved" })}>
              <IconCheck /> Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDecision(pinKey, { progress: "open", resolution: undefined, resolvedAt: undefined })}
            >
              <IconArrowBackUp /> Reopen
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
