import * as React from "react"

import { cn } from "@/lib/utils"

export const field =
  "w-full min-w-0 rounded-lg border border-border bg-popover px-3 text-sm text-foreground transition-colors duration-150 placeholder:text-muted-foreground hover:border-foreground/40 focus-visible:border-foreground disabled:opacity-50"

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...props} />
}
