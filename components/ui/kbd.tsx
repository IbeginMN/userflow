import * as React from "react"

import { cn } from "@/lib/utils"

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-grid h-5 min-w-5 place-items-center rounded border border-current/30 px-1 font-mono text-[11px] font-medium",
        className
      )}
      {...props}
    />
  )
}
