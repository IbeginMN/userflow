"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

import { useTheme } from "@/components/ui/theme"

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme()
  return <Sonner theme={resolvedTheme} closeButton {...props} />
}
