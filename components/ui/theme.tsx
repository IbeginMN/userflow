"use client"

import * as React from "react"

export type Theme = "light" | "dark"

// The <html> class is the single source of truth. The script in app/layout.tsx sets
// it before first paint; this module reads it and flips it.
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const current = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light")

function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.documentElement.style.colorScheme = theme
  try {
    localStorage.setItem("theme", theme)
  } catch {}
  listeners.forEach((notify) => notify())
}

export function useTheme() {
  const resolvedTheme = React.useSyncExternalStore(subscribe, current, () => "dark" as Theme)
  return { resolvedTheme, setTheme }
}

// Press D anywhere outside a text field to switch light / dark.
export function ThemeHotkey() {
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() !== "d") return
      const t = e.target as HTMLElement | null
      if (t?.closest?.("input, textarea, select, [contenteditable=true]")) return
      setTheme(current() === "dark" ? "light" : "dark")
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
  return null
}
