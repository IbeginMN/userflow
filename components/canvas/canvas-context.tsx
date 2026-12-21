"use client"

import * as React from "react"

import type { Highlight } from "@/lib/graph"
import type { BrainstormItem, BrainstormSession, Decision, Decisions, FlowSpec, HistoryEntry } from "@/lib/spec"

export type Selection = { type: "screen" | "edge"; id: string } | null
export type Mode = "explore" | "reach-down" | "reach-up" | "route"

export type BrainstormTool = "pointer" | "note" | "screen" | "link" | "remove"

// Present while brainstorm mode is on: the session being written, the tool in
// hand, and how to change its items.
export type BrainstormState = {
  session: BrainstormSession
  tool: BrainstormTool
  setTool: (tool: BrainstormTool) => void
  // First end of a path being drawn with the link tool.
  linkFrom: string | null
  // The item whose text field is open.
  editing: string | null
  setEditing: (id: string | null) => void
  update: (id: string, patch: Partial<BrainstormItem>) => void
  remove: (id: string) => void
  // "screen:<id>" / "edge:<id>" proposed for removal, to item id.
  removed: Map<string, string>
}

export type CanvasState = {
  spec: FlowSpec
  decisions: Decisions
  // Merges into the existing pin (keeps progress, resolution, spot unless given).
  setDecision: (key: string, value: Partial<Omit<Decision, "updatedAt">> | null) => void
  history: HistoryEntry[]
  // Unreviewed screenshot changes, by "<screen>/<state>".
  changed: Set<string>
  markReviewed: (entries: HistoryEntry[]) => void
  openViewer: (screenId: string, stateId?: string, tab?: "pins" | "compare") => void
  asset: (rel: string) => string
  hovered: string | null
  setHovered: (id: string | null) => void
  selection: Selection
  select: (s: Selection) => void
  mode: Mode
  setMode: (mode: Mode) => void
  routeFrom: string | null
  focusNode: (id: string) => void
  projectPath: string
  highlight: Highlight | null
  // Which state each screen currently previews (hovering a state dot swaps it).
  preview: Record<string, string>
  setPreview: (screenId: string, stateId: string | null) => void
  showLabels: boolean
  brainstorm: BrainstormState | null
}

export const CanvasContext = React.createContext<CanvasState | null>(null)

export function useCanvas() {
  const ctx = React.useContext(CanvasContext)
  if (!ctx) throw new Error("useCanvas outside CanvasContext")
  return ctx
}

export function decisionFor(decisions: Decisions, key: string): Decision | undefined {
  return decisions[key]
}

export const historyKey = (h: HistoryEntry) => `${h.screen}/${h.state}@${h.at}`

// Open = needs the coding session; done = waiting for the director's review.
export function pinPhase(d: Decision) {
  if (d.status === "approved") return "approved" as const
  return d.progress
}
