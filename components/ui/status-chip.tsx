import * as React from "react"

import { cn } from "@/lib/utils"

const COLOR = {
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
  info: "var(--info)",
  accent: "var(--foreground)",
  neutral: "var(--muted-foreground)",
} as const

export type StatusTone = keyof typeof COLOR

// A flat sign: coloured dot + plain text. `coin={false}` drops the dot.
export function StatusChip({
  tone = "neutral",
  coin = true,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone?: StatusTone; coin?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md border border-border bg-popover px-2 text-xs font-semibold whitespace-nowrap text-foreground",
        className
      )}
      {...props}
    >
      {coin && <span className="size-2 shrink-0 rounded-full" style={{ background: COLOR[tone] }} />}
      {children}
    </span>
  )
}
