"use client"

import { Tooltip as Primitive } from "radix-ui"
import * as React from "react"

import { cn } from "@/lib/utils"

export const TooltipProvider = Primitive.Provider
export const Tooltip = Primitive.Root
export const TooltipTrigger = Primitive.Trigger

export function TooltipContent({ className, sideOffset = 8, ...props }: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={sideOffset}
        className={cn(
          "z-50 max-w-xs animate-in rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background duration-150 fade-in-0",
          className
        )}
        {...props}
      />
    </Primitive.Portal>
  )
}
