import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import * as React from "react"

import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const button = cva(
  "relative inline-flex shrink-0 items-center justify-center rounded-lg border font-semibold whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-signal bg-signal text-signal-foreground hover:border-signal-hover hover:bg-signal-hover",
        // Quiet tool button: grey at rest, so the yellow one is the only one that shouts
        secondary: "border-transparent bg-muted text-foreground hover:border-foreground/40",
        outline: "border-border bg-popover text-foreground hover:border-foreground hover:bg-muted",
      },
      size: {
        default: "h-11 gap-2 px-4 text-sm [&_svg:not([class*='size-'])]:size-4.5",
        sm: "h-9 gap-1.5 px-3 text-[13px] [&_svg:not([class*='size-'])]:size-4",
        lg: "h-11 gap-2 px-5 text-sm [&_svg:not([class*='size-'])]:size-4.5",
        icon: "size-11 [&_svg:not([class*='size-'])]:size-5",
        "icon-sm": "size-9 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof button> & { asChild?: boolean; loading?: boolean }

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: ButtonProps) {
  const classes = cn(button({ variant, size }), className)
  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    )
  }
  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  )
}
