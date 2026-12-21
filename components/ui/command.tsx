"use client"

import { Command as Primitive } from "cmdk"
import * as React from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { IconSearch } from "@/lib/icons"
import { cn } from "@/lib/utils"

export function Command({ className, ...props }: React.ComponentProps<typeof Primitive>) {
  return <Primitive className={cn("flex w-full flex-col overflow-hidden", className)} {...props} />
}

export function CommandDialog({
  title = "Find",
  description = "Type to search",
  children,
  className,
  ...props
}: React.ComponentProps<typeof Dialog> & { title?: string; description?: string; className?: string }) {
  return (
    <Dialog {...props}>
      <DialogContent showCloseButton={false} className={cn("top-[18%] max-w-xl translate-y-0 overflow-hidden", className)}>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export function CommandInput({ className, ...props }: React.ComponentProps<typeof Primitive.Input>) {
  return (
    <div className="flex items-center gap-3 border-b border-border px-4">
      <IconSearch className="size-5 shrink-0 text-muted-foreground" />
      <Primitive.Input
        className={cn("h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground", className)}
        {...props}
      />
    </div>
  )
}

export function CommandList({ className, ...props }: React.ComponentProps<typeof Primitive.List>) {
  return <Primitive.List className={cn("overflow-y-auto overscroll-contain p-2", className)} {...props} />
}

export function CommandEmpty(props: React.ComponentProps<typeof Primitive.Empty>) {
  return <Primitive.Empty className="py-8 text-center text-sm text-muted-foreground" {...props} />
}

export function CommandGroup({ className, ...props }: React.ComponentProps<typeof Primitive.Group>) {
  return (
    <Primitive.Group
      className={cn(
        "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export function CommandItem({ className, ...props }: React.ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium select-none data-[selected=true]:bg-muted",
        className
      )}
      {...props}
    />
  )
}
