import { lazy, type ComponentType } from "react";

// =============================================================================
// Types
// =============================================================================

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  icon: string; // emoji
  category: string;
}

export interface ToolComponentProps {
  instanceId: string;
}

// =============================================================================
// Registry
// =============================================================================

export const toolRegistry: ToolDefinition[] = [
  { id: "weather", name: "Weather", description: "Live weather with auto-location", icon: "🌤", category: "Data" },
  { id: "calculator", name: "Calculator", description: "Scientific calculator", icon: "🧮", category: "Utility" },
  { id: "color-lab", name: "Color Lab", description: "Color picker & harmony generator", icon: "🎨", category: "Design" },
  { id: "unit-converter", name: "Unit Converter", description: "Convert between units", icon: "📐", category: "Utility" },
  { id: "world-clock", name: "World Clock", description: "Multi-timezone clocks", icon: "🕐", category: "Data" },
  { id: "notepad", name: "Notepad", description: "Markdown editor with preview", icon: "📝", category: "Utility" },
];

// =============================================================================
// Lazy-loaded component map
// =============================================================================

export const toolComponents: Record<string, React.LazyExoticComponent<ComponentType<ToolComponentProps>>> = {
  weather: lazy(() => import("./tools/weather-widget")),
  calculator: lazy(() => import("./tools/calculator")),
  "color-lab": lazy(() => import("./tools/color-lab")),
  "unit-converter": lazy(() => import("./tools/unit-converter")),
  "world-clock": lazy(() => import("./tools/world-clock")),
  notepad: lazy(() => import("./tools/markdown-notepad")),
};
