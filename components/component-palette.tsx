"use client";

import { cn } from "@/lib/utils";
import { toolRegistry } from "./tool-registry";

// =============================================================================
// Types
// =============================================================================

export interface ComponentPaletteProps {
  onSpawn: (toolId: string) => void;
}

// =============================================================================
// Component
// =============================================================================

/**
 * ComponentPalette
 *
 * Horizontal scrolling strip of tool cards. Clicking a card spawns
 * the corresponding tool into the canvas. Supports keyboard shortcuts 1-6.
 */
export function ComponentPalette({ onSpawn }: ComponentPaletteProps) {
  return (
    <div className="relative bg-surface/30 backdrop-blur-sm rounded-lg p-3">
      {/* Left fade gradient */}
      <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-surface/30 to-transparent z-10 pointer-events-none rounded-l-lg" />

      {/* Right fade gradient */}
      <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-surface/30 to-transparent z-10 pointer-events-none rounded-r-lg" />

      {/* Scrollable strip */}
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar">
        {toolRegistry.map((tool, index) => (
          <button
            key={tool.id}
            onClick={() => onSpawn(tool.id)}
            className={cn(
              "bg-surface/50 border border-border rounded-lg px-4 py-3",
              "hover:border-accent-teal hover:scale-105 transition-all",
              "flex-shrink-0 snap-start",
              "flex flex-col items-start gap-1 text-left min-w-[140px]"
            )}
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-lg">{tool.icon}</span>
              <span className="text-[10px] font-mono text-muted bg-white/5 px-1.5 py-0.5 rounded">
                {index + 1}
              </span>
            </div>
            <span className="text-xs font-medium text-foreground">
              {tool.name}
            </span>
            <span className="text-[10px] text-muted leading-tight">
              {tool.description}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
