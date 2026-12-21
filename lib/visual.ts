import type { StatusTone } from "@/components/ui/status-chip"
import type { EdgeKind, Screen, StateKind } from "@/lib/spec"

// One meaning per color, everywhere on the canvas.
export const EDGE_STYLE: Record<EdgeKind, { label: string; hint: string; color: string; dashed?: boolean }> = {
  primary: { label: "Main path", hint: "The happy path", color: "var(--info)" },
  branch: { label: "Branch", hint: "A choice or condition", color: "var(--warning)" },
  error: { label: "Error", hint: "Something failed", color: "var(--destructive)" },
  system: { label: "System", hint: "Redirects, guards, deep links", color: "var(--violet)", dashed: true },
  back: { label: "Back", hint: "Back, close, cancel", color: "var(--muted-foreground)", dashed: true },
}

export const STATE_TONE: Record<StateKind, StatusTone> = {
  default: "neutral",
  loading: "info",
  empty: "neutral",
  error: "danger",
  success: "success",
  filled: "accent",
  disabled: "neutral",
  locked: "warning",
  edge: "warning",
}

export const STATE_DOT: Record<StateKind, string> = {
  default: "var(--muted-foreground)",
  loading: "var(--info)",
  empty: "var(--state-empty)",
  error: "var(--destructive)",
  success: "var(--success)",
  filled: "var(--foreground)",
  disabled: "var(--state-disabled)",
  locked: "var(--warning)",
  edge: "var(--pink)",
}

export const STATUS_LABEL: Record<Screen["status"], { label: string; tone: StatusTone }> = {
  built: { label: "Built", tone: "success" },
  partial: { label: "Partial", tone: "info" },
  placeholder: { label: "Placeholder", tone: "warning" },
  missing: { label: "Not built", tone: "danger" },
}

export const DECISION_STYLE = {
  approved: { label: "Approved", tone: "success" as StatusTone, color: "var(--success)" },
  rework: { label: "Rework", tone: "warning" as StatusTone, color: "var(--warning)" },
  question: { label: "Question", tone: "info" as StatusTone, color: "var(--info)" },
}

export const laneColor = (index: number) => `var(--line-${(index % 8) + 1})`

// The state a frame shows by default: the normal look with a screenshot, if any.
export function coverState(screen: Screen) {
  const s = screen.states
  return (
    s.find((x) => x.kind === "default" && x.image) ??
    s.find((x) => x.image) ??
    s.find((x) => x.kind === "default") ??
    s[0]
  )
}
