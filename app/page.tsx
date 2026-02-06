"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GenUICanvas,
  ComponentPalette,
  toolRegistry,
  type ToolInstance,
} from "@/components";

const MAX_INSTANCES = 8;

// =============================================================================
// HEADER COMPONENT
// =============================================================================

/**
 * Gen UI Page Header
 *
 * Stacked "GEN UI" header with multiple colored layers.
 * Matches the sandbox page styling pattern.
 */
function GenUIHeader() {
  return (
    <section className="mt-8 mb-8 relative overflow-hidden">
      <div className="flex flex-col">
        {/* Stacked text layers */}
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-teal opacity-30 select-none">
          GEN UI
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-pink opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          GEN UI
        </span>
        <h1 className="text-4xl md:text-6xl lg:text-7xl stack-text text-foreground -mt-3 md:-mt-5 lg:-mt-6 relative z-10">
          GEN UI
        </h1>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-blue opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          GEN UI
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-surface opacity-30 select-none -mt-3 md:-mt-5 lg:-mt-6">
          GEN UI
        </span>
      </div>
      <p className="mt-6 text-sm md:text-base text-muted font-medium tracking-tight max-w-[300px] md:max-w-md">
        Spawnable components on demand. Generative UI without the AI.
      </p>
    </section>
  );
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

/**
 * Gen UI Sandbox Experiment Page
 *
 * A generative UI playground where visitors spawn interactive tool
 * components into a canvas area via a component palette or keyboard shortcuts.
 */
export default function GenUIPage() {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const [activeInstances, setActiveInstances] = useState<ToolInstance[]>([]);
  const [limitToast, setLimitToast] = useState(false);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  /**
   * Spawn a new tool instance into the canvas.
   * Generates a unique ID and appends to active instances.
   */
  const spawnComponent = useCallback(
    (toolId: string) => {
      if (activeInstances.length >= MAX_INSTANCES) {
        setLimitToast(true);
        return;
      }

      const newInstance: ToolInstance = {
        id: crypto.randomUUID(),
        toolId,
        minimized: false,
      };

      setActiveInstances((prev) => [...prev, newInstance]);
    },
    [activeInstances.length]
  );

  /**
   * Dismiss (remove) a tool instance by ID.
   */
  const dismissComponent = useCallback((instanceId: string) => {
    setActiveInstances((prev) => prev.filter((inst) => inst.id !== instanceId));
  }, []);

  /**
   * Toggle minimized state of a tool instance.
   */
  const toggleMinimize = useCallback((instanceId: string) => {
    setActiveInstances((prev) =>
      prev.map((inst) =>
        inst.id === instanceId
          ? { ...inst, minimized: !inst.minimized }
          : inst
      )
    );
  }, []);

  // ---------------------------------------------------------------------------
  // Limit toast auto-dismiss
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!limitToast) return;
    const timer = setTimeout(() => setLimitToast(false), 2000);
    return () => clearTimeout(timer);
  }, [limitToast]);

  // ---------------------------------------------------------------------------
  // Keyboard shortcuts
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when user is typing in an input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Digit1-6: spawn corresponding tool
      const digitMatch = e.code.match(/^Digit([1-6])$/);
      if (digitMatch) {
        const index = parseInt(digitMatch[1], 10) - 1;
        const tool = toolRegistry[index];
        if (tool) {
          e.preventDefault();
          spawnComponent(tool.id);
        }
        return;
      }

      // Escape: dismiss last-spawned instance
      if (e.code === "Escape") {
        setActiveInstances((prev) => {
          if (prev.length === 0) return prev;
          return prev.slice(0, -1);
        });
        return;
      }

      // Backspace: clear all instances
      if (e.code === "Backspace") {
        e.preventDefault();
        setActiveInstances([]);
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [spawnComponent]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-6 pb-24">
      {/* Stacked header */}
      <GenUIHeader />

      {/* Canvas section */}
      <section className="relative">
        <div className="w-full bg-black rounded-lg border border-border overflow-hidden min-h-[400px] md:min-h-[500px]">
          <GenUICanvas
            instances={activeInstances}
            onDismiss={dismissComponent}
            onToggleMinimize={toggleMinimize}
          />
        </div>

        {/* Limit toast */}
        {limitToast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-surface/90 backdrop-blur-sm border border-border rounded-lg px-4 py-2 text-xs text-muted animate-pulse">
            Maximum {MAX_INSTANCES} components reached
          </div>
        )}
      </section>

      {/* Component palette */}
      <section className="mt-6">
        <ComponentPalette onSpawn={spawnComponent} />
      </section>

      {/* About section */}
      <section className="mt-12 pt-8 border-t border-border">
        <p className="text-xs text-muted font-medium uppercase tracking-widest mb-2">
          About This Experiment
        </p>
        <p className="text-sm text-muted font-medium max-w-prose">
          Generative UI is the idea that interfaces can be assembled on-the-fly
          from modular, self-contained components. Instead of navigating fixed
          layouts, you compose your workspace by spawning tools as you need them.
          This sandbox explores that concept without any AI — just a palette of
          interactive widgets you can mix, arrange, and dismiss at will. Press
          1-6 to spawn tools, Escape to dismiss, or Backspace to clear.
        </p>
      </section>
    </div>
  );
}
