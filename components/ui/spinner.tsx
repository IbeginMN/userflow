import { IconLoader2 } from "@/lib/icons"
import { cn } from "@/lib/utils"

export function Spinner({ className }: { className?: string }) {
  return <IconLoader2 role="status" aria-label="Loading" className={cn("size-5 animate-spin", className)} />
}
