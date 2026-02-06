"use client";

import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { toolComponents } from "./tool-registry";
import { ToolCardWrapper } from "./tool-card-wrapper";

// =============================================================================
// Types
// =============================================================================

export interface ToolInstance {
  id: string;
  toolId: string;
  minimized: boolean;
}

export interface GenUICanvasProps {
  instances: ToolInstance[];
  onDismiss: (id: string) => void;
  onToggleMinimize: (id: string) => void;
}

// =============================================================================
// Loading Skeleton
// =============================================================================

function ToolLoadingSkeleton() {
  return (
    <div className="p-4 animate-pulse">
      <div className="h-4 bg-white/5 rounded w-2/3 mb-3" />
      <div className="h-3 bg-white/5 rounded w-1/2" />
    </div>
  );
}

// =============================================================================
// Empty State
// =============================================================================

function EmptyState() {
  return (
    <div
      className="flex flex-col items-center justify-center h-full min-h-[400px] md:min-h-[500px]"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      <p className="text-muted text-sm mb-3">
        Click a component below to spawn it
      </p>
      <svg
        className="w-5 h-5 text-muted animate-pulse"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19 14l-7 7m0 0l-7-7m7 7V3"
        />
      </svg>
    </div>
  );
}

// =============================================================================
// Component
// =============================================================================

/**
 * GenUICanvas
 *
 * Renders all active tool instances in a responsive grid.
 * Shows an empty state with a dot grid pattern when no instances exist.
 */
export function GenUICanvas({
  instances,
  onDismiss,
  onToggleMinimize,
}: GenUICanvasProps) {
  if (instances.length === 0) {
    return <EmptyState />;
  }

  return (
    <div
      className={cn(
        "grid gap-4 p-4 overflow-y-auto max-h-[600px] md:max-h-[700px]",
        instances.length === 1
          ? "grid-cols-1"
          : "grid-cols-1 md:grid-cols-2"
      )}
    >
      {instances.map((instance) => {
        const LazyComponent = toolComponents[instance.toolId];
        if (!LazyComponent) return null;

        return (
          <ToolCardWrapper
            key={instance.id}
            toolId={instance.toolId}
            instanceId={instance.id}
            minimized={instance.minimized}
            onClose={() => onDismiss(instance.id)}
            onToggleMinimize={() => onToggleMinimize(instance.id)}
          >
            <Suspense fallback={<ToolLoadingSkeleton />}>
              <LazyComponent instanceId={instance.id} />
            </Suspense>
          </ToolCardWrapper>
        );
      })}
    </div>
  );
}
