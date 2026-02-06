/**
 * Gen UI Components - Barrel Export
 *
 * Exports all components, types, and utilities for the
 * Gen UI sandbox experiment.
 */

// Canvas
export { GenUICanvas } from "./gen-ui-canvas";
export type { GenUICanvasProps, ToolInstance } from "./gen-ui-canvas";

// Component Palette
export { ComponentPalette } from "./component-palette";
export type { ComponentPaletteProps } from "./component-palette";

// Tool Card Wrapper
export { ToolCardWrapper } from "./tool-card-wrapper";
export type { ToolCardWrapperProps } from "./tool-card-wrapper";

// Tool Registry
export { toolRegistry, toolComponents } from "./tool-registry";
export type { ToolDefinition, ToolComponentProps } from "./tool-registry";
