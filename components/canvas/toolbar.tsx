"use client";

import { useReactFlow } from "@xyflow/react";
import Link from "next/link";
import * as React from "react";

import { useCanvas } from "@/components/canvas/canvas-context";
import { ChangesPopover, PinsPopover } from "@/components/canvas/review-popovers";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useTheme } from "@/components/ui/theme";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowUp,
  IconBulb,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconFocusCentered,
  IconMessageQuestion,
  IconMinus,
  IconMoon,
  IconPlus,
  IconPresentation,
  IconRefresh,
  IconRoute,
  IconSearch,
  IconSun,
  IconTag,
  IconX,
} from "@/lib/icons";
import { EDGE_KINDS, STATE_KINDS, type EdgeKind } from "@/lib/spec";
import { cn } from "@/lib/utils";
import { EDGE_STYLE, laneColor, STATE_DOT } from "@/lib/visual";

export type ToolbarProps = {
  project: { id: string; name: string; path: string };
  problems: string[];
  live: boolean;
  kinds: Set<EdgeKind>;
  setKinds: (k: Set<EdgeKind>) => void;
  finderOpen: boolean;
  setFinderOpen: (o: boolean) => void;
  presenting: boolean;
  setPresenting: (p: boolean) => void;
  fitLane: (i: number) => void;
  lane: number;
  resetLayout: () => void;
  fitAll: () => void;
  allLabels: boolean;
  setAllLabels: (v: boolean) => void;
  brainstorming: boolean;
  toggleBrainstorm: () => void;
  routeHint: string | null;
  clear: () => void;
};

const bar = "panel flex items-center gap-1 rounded-xl p-1.5";
// On a phone the three tool groups melt into one grid, so every tool stays on screen.
const toolGroup = cn(bar, "max-md:contents");

function Tip({
  label,
  keys,
  children,
}: {
  label: string;
  keys?: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        {keys && <Kbd>{keys}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

export function Toolbar(p: ToolbarProps) {
  const canvas = useCanvas();
  const [lensOpen, setLensOpen] = React.useState(true);
  const { spec, mode, selection } = canvas;
  const { resolvedTheme, setTheme } = useTheme();
  const rf = useReactFlow();
  const screenSelected = selection?.type === "screen";
  const notes = [...spec.notes, ...p.problems];
  const stateCount = spec.screens.reduce((n, s) => n + s.states.length, 0);

  if (p.presenting) {
    const flow = spec.flows[p.lane];
    return (
      <div className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2">
        <div className={cn(bar, "gap-2 pl-4")}>
          <span
            className="size-2.5 rounded-full"
            style={{ background: laneColor(p.lane) }}
          />
          <span className="text-sm font-semibold text-foreground">
            {flow?.name}
          </span>
          <span className="px-2 text-xs text-muted-foreground tabular-nums">
            {p.lane + 1} / {spec.flows.length}
          </span>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Previous flow"
            onClick={() => p.fitLane(Math.max(p.lane - 1, 0))}
          >
            <IconChevronLeft />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next flow"
            onClick={() =>
              p.fitLane(Math.min(p.lane + 1, spec.flows.length - 1))
            }
          >
            <IconChevronRight />
          </Button>
          <Tip
            label={p.brainstorming ? "Hide brainstorm tools" : "Brainstorm with the team"}
            keys="B"
          >
            <Button
              variant={p.brainstorming ? "default" : "secondary"}
              size="icon"
              aria-label="Brainstorm"
              aria-pressed={p.brainstorming}
              onClick={p.toggleBrainstorm}
            >
              <IconBulb />
            </Button>
          </Tip>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Exit presentation"
            onClick={() => p.setPresenting(false)}
          >
            <IconX />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Top-left: identity */}
      <div className="absolute top-4 left-4 z-20 flex max-w-[calc(100%-2rem)] items-center gap-2">
        <div className={cn(bar, "pr-4")}>
          <Tip label="All projects">
            <Button
              asChild
              variant="secondary"
              size="icon"
              aria-label="All projects"
            >
              <Link href="/">
                <IconArrowLeft />
              </Link>
            </Button>
          </Tip>
          <div className="flex min-w-0 flex-col pl-2">
            <span className="flex items-center gap-2 truncate text-sm font-bold text-foreground">
              {spec.project.name}
              {p.live && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-success">
                  <span className="size-1.5 animate-pulse rounded-full bg-success" />
                  Live
                </span>
              )}
            </span>
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {spec.flows.length} flows · {spec.screens.length} screens ·{" "}
              {stateCount} states · {spec.edges.length} triggers
            </span>
          </div>
        </div>
      </div>

      {/* Top-right: tools */}
      <div className="absolute top-4 right-4 z-30 flex items-center gap-2 max-lg:top-auto max-lg:right-auto max-lg:bottom-4 max-lg:left-4 max-md:panel max-md:right-4 max-md:grid max-md:grid-cols-6 max-md:gap-1 max-md:rounded-xl max-md:p-1.5 max-md:[&_button]:w-full max-md:[&_button]:px-0">
        <div className={toolGroup}>
          <Tip
            label={screenSelected ? "Every way in" : "Select a screen first"}
            keys="I"
          >
            <Button
              variant={mode === "reach-up" ? "default" : "secondary"}
              size="icon"
              aria-label="Every way in"
              disabled={!screenSelected}
              onClick={() => canvas.setMode("reach-up")}
            >
              <IconArrowUp />
            </Button>
          </Tip>
          <Tip
            label={screenSelected ? "Every way out" : "Select a screen first"}
            keys="O"
          >
            <Button
              variant={mode === "reach-down" ? "default" : "secondary"}
              size="icon"
              aria-label="Every way out"
              disabled={!screenSelected}
              onClick={() => canvas.setMode("reach-down")}
            >
              <IconArrowDown />
            </Button>
          </Tip>
          <Tip
            label={
              p.allLabels ? "Hide trigger labels" : "Show every trigger label"
            }
            keys="T"
          >
            <Button
              variant={p.allLabels ? "default" : "secondary"}
              size="icon"
              aria-label="Show every trigger label"
              onClick={() => p.setAllLabels(!p.allLabels)}
            >
              <IconTag />
            </Button>
          </Tip>
          <Tip label="Route between two screens" keys="R">
            <Button
              variant={mode === "route" ? "default" : "secondary"}
              size="icon"
              aria-label="Route between two screens"
              onClick={() => canvas.setMode("route")}
            >
              <IconRoute />
            </Button>
          </Tip>
        </div>

        <div className={toolGroup}>
          <Popover>
            <Tip label="Open questions">
              <PopoverTrigger asChild>
                <Button
                  variant="secondary"
                  size="default"
                  aria-label="Open questions"
                  className="gap-1.5 px-3"
                >
                  <IconMessageQuestion />
                  <span className="tabular-nums">{notes.length}</span>
                </Button>
              </PopoverTrigger>
            </Tip>
            <PopoverContent align="end" className="w-96 p-0">
              <div className="border-b border-border px-4 py-3 text-sm font-semibold">
                Open questions from the mapping
              </div>
              <ul className="flex max-h-[60vh] flex-col overflow-y-auto p-2">
                {notes.length === 0 && (
                  <li className="px-2 py-3 text-sm text-muted-foreground">
                    Nothing flagged.
                  </li>
                )}
                {notes.map((n, i) => (
                  <li
                    key={i}
                    className={cn(
                      "rounded-xl px-3 py-2.5 text-sm leading-relaxed",
                      i >= spec.notes.length
                        ? "text-destructive"
                        : "text-secondary-foreground",
                    )}
                  >
                    {n}
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>

          <PinsPopover />
          <ChangesPopover />
        </div>

        <div className={toolGroup}>
          <Tip label="Find a screen or flow" keys="/">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Find"
              onClick={() => p.setFinderOpen(true)}
            >
              <IconSearch />
            </Button>
          </Tip>
          <Tip
            label={p.brainstorming ? "Hide brainstorm tools" : "Brainstorm with the team"}
            keys="B"
          >
            <Button
              variant={p.brainstorming ? "default" : "secondary"}
              size="icon"
              aria-label="Brainstorm"
              aria-pressed={p.brainstorming}
              onClick={p.toggleBrainstorm}
            >
              <IconBulb />
            </Button>
          </Tip>
          <Tip label="Present flow by flow" keys="F">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Present"
              onClick={() => p.setPresenting(true)}
            >
              <IconPresentation />
            </Button>
          </Tip>
          <Tip label="Light or dark" keys="D">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Toggle theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              {resolvedTheme === "dark" ? <IconSun /> : <IconMoon />}
            </Button>
          </Tip>
        </div>
      </div>

      {/* Mode hint */}
      {p.routeHint && (
        <div className="absolute top-24 left-1/2 z-20 -translate-x-1/2 max-lg:top-20">
          <div className={cn(bar, "gap-3 pl-4")}>
            <span className="size-2 rounded-full bg-info" />
            <span className="text-sm font-medium text-foreground">
              {p.routeHint}
            </span>
            <Button variant="secondary" size="sm" onClick={p.clear}>
              Clear <Kbd>Esc</Kbd>
            </Button>
          </div>
        </div>
      )}

      {/* Bottom-left: lens + legend */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col gap-2 max-lg:bottom-20">
        <div className="panel flex w-64 flex-col gap-3 rounded-xl p-4 max-md:hidden">
          <div className="flex items-center justify-between gap-6">
            <button
              type="button"
              aria-expanded={lensOpen}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              onClick={() => setLensOpen(!lensOpen)}
            >
              Lens
              <IconChevronDown
                size={14}
                className={cn(
                  "transition-transform duration-150",
                  !lensOpen && "-rotate-90",
                )}
              />
            </button>
            {p.kinds.size !== EDGE_KINDS.length && (
              <button
                type="button"
                className="text-xs font-semibold text-foreground hover:underline"
                onClick={() => p.setKinds(new Set(EDGE_KINDS))}
              >
                Show all
              </button>
            )}
          </div>
          {lensOpen && (
            <>
              <div className="flex flex-col gap-0.5">
                {EDGE_KINDS.map((k) => {
                  const on = p.kinds.has(k);
                  const s = EDGE_STYLE[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      className={cn(
                        "flex h-9 items-center gap-3 rounded-xl px-2 text-left text-sm transition-[background,opacity] duration-150 hover:bg-muted",
                        !on && "opacity-40",
                      )}
                      onClick={() => {
                        const next = new Set(p.kinds);
                        if (on) next.delete(k);
                        else next.add(k);
                        p.setKinds(next);
                      }}
                    >
                      <svg
                        width="28"
                        height="8"
                        aria-hidden
                        className="shrink-0"
                      >
                        <line
                          x1="0"
                          y1="4"
                          x2="28"
                          y2="4"
                          stroke={s.color}
                          strokeWidth="2"
                          strokeDasharray={s.dashed ? "4 4" : undefined}
                        />
                      </svg>
                      <span className="font-medium text-foreground">
                        {s.label}
                      </span>
                      <span className="ml-auto pl-3 text-xs text-muted-foreground tabular-nums">
                        {spec.edges.filter((e) => e.kind === k).length}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 border-t border-border pt-3">
                {STATE_KINDS.filter((k) =>
                  spec.screens.some((s) =>
                    s.states.some((st) => st.kind === k),
                  ),
                ).map((k) => (
                  <span
                    key={k}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground capitalize"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ background: STATE_DOT[k] }}
                    />
                    {k}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom-right: zoom */}
      <div
        className="absolute right-4 bottom-4 z-10 max-md:hidden"
        style={{ right: canvas.selection ? 432 : 16, bottom: 172 }}
      >
        <div className={cn(bar, "flex-col")}>
          <Tip label="Zoom in">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Zoom in"
              onClick={() => rf.zoomIn({ duration: 200 })}
            >
              <IconPlus />
            </Button>
          </Tip>
          <Tip label="Zoom out">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Zoom out"
              onClick={() => rf.zoomOut({ duration: 200 })}
            >
              <IconMinus />
            </Button>
          </Tip>
          <Tip label="Fit everything">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Fit everything"
              onClick={p.fitAll}
            >
              <IconFocusCentered />
            </Button>
          </Tip>
          <Tip label="Reset layout">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Reset layout"
              onClick={p.resetLayout}
            >
              <IconRefresh />
            </Button>
          </Tip>
        </div>
      </div>

      <Finder {...p} />
    </>
  );
}

function Finder(p: ToolbarProps) {
  const canvas = useCanvas();
  const { spec } = canvas;
  return (
    <CommandDialog
      open={p.finderOpen}
      onOpenChange={p.setFinderOpen}
      title="Find"
      description="Find a screen, flow or trigger"
    >
      <Command>
      <CommandInput placeholder="Find a screen, flow or trigger..." />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nothing matches.</CommandEmpty>
        <CommandGroup heading="Flows">
          {spec.flows.map((f, i) => (
            <CommandItem
              key={f.id}
              value={`flow ${f.name}`}
              onSelect={() => {
                p.setFinderOpen(false);
                p.fitLane(i);
              }}
            >
              <span
                className="size-2 rounded-full"
                style={{ background: laneColor(i) }}
              />
              {f.name}
              {i < 9 && <Kbd className="ml-auto">{i + 1}</Kbd>}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Screens">
          {spec.screens.map((s) => (
            <CommandItem
              key={s.id}
              value={`screen ${s.name} ${s.route ?? ""} ${s.id}`}
              onSelect={() => {
                p.setFinderOpen(false);
                canvas.focusNode(s.id);
              }}
            >
              <span
                className="size-2 rounded-full"
                style={{
                  background: laneColor(
                    spec.flows.findIndex((f) => f.id === s.flow),
                  ),
                }}
              />
              {s.name}
              {s.route && (
                <span className="ml-auto truncate font-mono text-xs text-muted-foreground">
                  {s.route}
                </span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Triggers">
          {spec.edges.map((e) => (
            <CommandItem
              key={e.id}
              value={`trigger ${e.trigger} ${e.id}`}
              onSelect={() => {
                p.setFinderOpen(false);
                canvas.select({ type: "edge", id: e.id });
              }}
            >
              <span
                className="size-2 rounded-full"
                style={{ background: EDGE_STYLE[e.kind].color }}
              />
              {e.trigger}
              <span className="ml-auto truncate text-xs text-muted-foreground">
                {spec.screens.find((s) => s.id === e.from)?.name} →{" "}
                {spec.screens.find((s) => s.id === e.to)?.name}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
