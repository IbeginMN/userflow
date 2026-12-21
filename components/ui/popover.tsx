"use client"

import { Popover as Primitive } from "radix-ui"
import * as React from "react"

import { cn } from "@/lib/utils"

export const Popover = Primitive.Root
export const PopoverTrigger = Primitive.Trigger

export function PopoverContent({ className, sideOffset = 10, ...props }: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={sideOffset}
        collisionPadding={16}
        className={cn(
          "panel z-50 max-w-[calc(100vw-2rem)] rounded-xl p-4 text-sm outline-none data-[state=open]:animate-in data-[state=open]:duration-150 data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:duration-100 data-[state=closed]:fade-out-0",
          className
        )}
        {...props}
      />
    </Primitive.Portal>
  )
}
