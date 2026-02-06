"use client";

import { useState, useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { toolRegistry } from "./tool-registry";

// =============================================================================
// Types
// =============================================================================

export interface ToolCardWrapperProps {
  toolId: string;
  instanceId: string;
  minimized: boolean;
  onClose: () => void;
  onToggleMinimize: () => void;
  children: ReactNode;
}

// =============================================================================
// Accent colors cycling
// =============================================================================

const ACCENT_COLORS = [
  "border-l-accent-teal",
  "border-l-accent-pink",
  "border-l-accent-blue",
];

// =============================================================================
// Component
// =============================================================================

/**
 * ToolCardWrapper
 *
 * Glassmorphism card wrapper for spawned tool instances.
 * Includes a title bar with tool icon/name, minimize/close controls,
 * and entrance animation.
 */
export function ToolCardWrapper({
  toolId,
  instanceId,
  minimized,
  onClose,
  onToggleMinimize,
  children,
}: ToolCardWrapperProps) {
  const [mounted, setMounted] = useState(false);

  // Entrance animation trigger
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 10);
    return () => clearTimeout(timer);
  }, []);

  const tool = toolRegistry.find((t) => t.id === toolId);
  if (!tool) return null;

  // Derive accent index from instanceId hash for consistent color
  const accentIndex =
    instanceId.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) %
    ACCENT_COLORS.length;
  const accentClass = ACCENT_COLORS[accentIndex];

  return (
    <div
      className={cn(
        "bg-surface/80 backdrop-blur-xl border border-border/50 rounded-lg overflow-hidden border-l-2 transition-all duration-300",
        accentClass,
        mounted ? "opacity-100 scale-100" : "opacity-0 scale-95"
      )}
    >
      {/* Title bar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm flex-shrink-0">{tool.icon}</span>
          <span className="text-xs font-medium text-foreground truncate">
            {tool.name}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Minimize button */}
          <button
            onClick={onToggleMinimize}
            className="p-1 rounded hover:bg-white/10 transition-colors text-muted hover:text-foreground"
            aria-label={minimized ? "Expand" : "Minimize"}
          >
            <svg
              className={cn(
                "w-3.5 h-3.5 transition-transform",
                minimized && "rotate-180"
              )}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {/* Close button */}
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 transition-colors text-muted hover:text-accent-pink"
            aria-label="Close"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Content area — hidden when minimized */}
      {!minimized && <div>{children}</div>}
    </div>
  );
}
