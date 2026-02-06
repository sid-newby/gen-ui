"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import type { ToolComponentProps } from "../tool-registry";

// =============================================================================
// Color math utilities
// =============================================================================

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sN = s / 100;
  const lN = l / 100;
  const c = (1 - Math.abs(2 * lN - 1)) * sN;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lN - c / 2;

  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(lum1: number, lum2: number): number {
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function hslToOklch(h: number, s: number, l: number): string {
  const [r, g, b] = hslToRgb(h, s, l);
  const [lr, lg, lb] = [r, g, b].map((c) => {
    const srgb = c / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });

  const l_ = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m_ = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s_ = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const lc = Math.cbrt(l_);
  const mc = Math.cbrt(m_);
  const sc = Math.cbrt(s_);

  const L = 0.2104542553 * lc + 0.793617785 * mc - 0.0040720468 * sc;
  const a = 1.9779984951 * lc - 2.428592205 * mc + 0.4505937099 * sc;
  const bOk = 0.0259040371 * lc + 0.7827717662 * mc - 0.808675766 * sc;

  const C = Math.sqrt(a * a + bOk * bOk);
  let H = (Math.atan2(bOk, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${H.toFixed(1)})`;
}

// =============================================================================
// Harmony generators
// =============================================================================

type HarmonyMode = "complementary" | "triadic" | "analogous" | "split-complementary";

function generateHarmony(
  h: number,
  s: number,
  l: number,
  mode: HarmonyMode
): Array<[number, number, number]> {
  const wrap = (deg: number) => ((deg % 360) + 360) % 360;
  switch (mode) {
    case "complementary":
      return [[h, s, l], [wrap(h + 180), s, l]];
    case "triadic":
      return [[h, s, l], [wrap(h + 120), s, l], [wrap(h + 240), s, l]];
    case "analogous":
      return [
        [wrap(h - 30), s, l],
        [h, s, l],
        [wrap(h + 30), s, l],
        [wrap(h + 60), s, l],
      ];
    case "split-complementary":
      return [[h, s, l], [wrap(h + 150), s, l], [wrap(h + 210), s, l]];
  }
}

// =============================================================================
// Sub-components
// =============================================================================

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors",
        "border border-border hover:bg-surface",
        copied ? "text-accent-teal" : "text-muted"
      )}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function ContrastBadge({
  ratio,
  level,
  threshold,
}: {
  ratio: number;
  level: string;
  threshold: number;
}) {
  const pass = ratio >= threshold;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold",
        pass
          ? "bg-accent-teal/15 text-accent-teal"
          : "bg-accent-pink/15 text-accent-pink"
      )}
    >
      {level} {pass ? "Pass" : "Fail"}
    </span>
  );
}

// =============================================================================
// Main component
// =============================================================================

export default function ColorLab({ instanceId }: ToolComponentProps) {
  const [hue, setHue] = useState(210);
  const [saturation, setSaturation] = useState(80);
  const [lightness, setLightness] = useState(55);
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>("complementary");
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Refs for drag containers
  const slRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const draggingTarget = useRef<"sl" | "hue" | null>(null);

  // Derived values
  const [r, g, b] = hslToRgb(hue, saturation, lightness);
  const hex = rgbToHex(r, g, b);
  const hslStr = `hsl(${Math.round(hue)}, ${Math.round(saturation)}%, ${Math.round(lightness)}%)`;
  const rgbStr = `rgb(${r}, ${g}, ${b})`;
  const oklchStr = hslToOklch(hue, saturation, lightness);

  // Contrast
  const lum = relativeLuminance(r, g, b);
  const contrastBlack = contrastRatio(lum, 0);
  const contrastWhite = contrastRatio(lum, 1);

  // Harmony
  const harmonyColors = generateHarmony(hue, saturation, lightness, harmonyMode);

  // Drag handlers using window-level mouse events
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingTarget.current) return;

      if (draggingTarget.current === "sl") {
        const el = slRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        setSaturation(Math.round(x * 100));
        setLightness(Math.round((1 - y) * 100));
      } else if (draggingTarget.current === "hue") {
        const el = hueRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        setHue(Math.round(x * 360));
      }
    };

    const handleMouseUp = () => {
      draggingTarget.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const handleSlMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingTarget.current = "sl";
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setSaturation(Math.round(x * 100));
    setLightness(Math.round((1 - y) * 100));
  }, []);

  const handleHueMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingTarget.current = "hue";
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHue(Math.round(x * 360));
  }, []);

  // Random color
  const handleRandom = useCallback(() => {
    setIsTransitioning(true);
    setTimeout(() => {
      setHue(Math.floor(Math.random() * 360));
      setSaturation(40 + Math.floor(Math.random() * 55));
      setLightness(30 + Math.floor(Math.random() * 40));
      setTimeout(() => setIsTransitioning(false), 350);
    }, 10);
  }, []);

  const harmonyModes: { value: HarmonyMode; label: string }[] = [
    { value: "complementary", label: "Compl." },
    { value: "triadic", label: "Triadic" },
    { value: "analogous", label: "Analog." },
    { value: "split-complementary", label: "Split-C." },
  ];

  return (
    <div
      id={instanceId}
      className="flex w-full flex-col gap-3 p-3 text-foreground"
    >
      {/* Saturation / Lightness 2D area */}
      <div
        ref={slRef}
        onMouseDown={handleSlMouseDown}
        className="relative h-40 w-full cursor-crosshair rounded-md border border-border"
        style={{
          background: `
            linear-gradient(to bottom, transparent, #000),
            linear-gradient(to right, #fff, hsl(${hue}, 100%, 50%))
          `,
        }}
      >
        <div
          className={cn(
            "pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]",
            isTransitioning && "transition-all duration-300 ease-out"
          )}
          style={{
            left: `${saturation}%`,
            top: `${100 - lightness}%`,
          }}
        />
      </div>

      {/* Hue bar */}
      <div
        ref={hueRef}
        onMouseDown={handleHueMouseDown}
        className="relative h-4 w-full cursor-pointer rounded-full border border-border"
        style={{
          background:
            "linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)",
        }}
      >
        <div
          className={cn(
            "pointer-events-none absolute top-1/2 h-5 w-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]",
            isTransitioning && "transition-all duration-300 ease-out"
          )}
          style={{ left: `${(hue / 360) * 100}%` }}
        />
      </div>

      {/* Preview swatch + formats */}
      <div className="flex gap-3">
        <div
          className={cn(
            "h-20 w-20 shrink-0 rounded-lg border border-border",
            isTransitioning && "transition-colors duration-300 ease-out"
          )}
          style={{ backgroundColor: hex }}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {[
            { label: "HEX", value: hex },
            { label: "RGB", value: rgbStr },
            { label: "HSL", value: hslStr },
            { label: "OKLCH", value: oklchStr },
          ].map((fmt) => (
            <div
              key={fmt.label}
              className="flex items-center gap-1.5 text-[11px]"
            >
              <span className="w-10 shrink-0 font-semibold text-muted">
                {fmt.label}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-foreground">
                {fmt.value}
              </span>
              <CopyButton text={fmt.value} />
            </div>
          ))}
        </div>
      </div>

      {/* Harmony palette */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1">
          {harmonyModes.map((mode) => (
            <button
              key={mode.value}
              onClick={() => setHarmonyMode(mode.value)}
              className={cn(
                "rounded px-2 py-0.5 text-[10px] font-medium transition-colors",
                "border",
                harmonyMode === mode.value
                  ? "border-accent-teal bg-accent-teal/10 text-accent-teal"
                  : "border-border text-muted hover:text-foreground"
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {harmonyColors.map(([hh, ss, ll], i) => {
            const [hr, hg, hb] = hslToRgb(hh, ss, ll);
            const hHex = rgbToHex(hr, hg, hb);
            return (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <div
                  className="h-8 w-10 rounded border border-border"
                  style={{ backgroundColor: hHex }}
                />
                <span className="text-[9px] font-mono text-muted">{hHex}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Contrast checker */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold text-muted">
          Contrast Ratio
        </span>
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <div className="flex h-6 w-6 items-center justify-center rounded border border-border bg-black">
              <span
                className="text-[10px] font-bold"
                style={{ color: hex }}
              >
                A
              </span>
            </div>
            <span className="text-[10px] font-mono text-muted">
              {contrastBlack.toFixed(2)}:1
            </span>
            <ContrastBadge ratio={contrastBlack} level="AA" threshold={4.5} />
            <ContrastBadge ratio={contrastBlack} level="AAA" threshold={7} />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex h-6 w-6 items-center justify-center rounded border border-border bg-white">
              <span
                className="text-[10px] font-bold"
                style={{ color: hex }}
              >
                A
              </span>
            </div>
            <span className="text-[10px] font-mono text-muted">
              {contrastWhite.toFixed(2)}:1
            </span>
            <ContrastBadge ratio={contrastWhite} level="AA" threshold={4.5} />
            <ContrastBadge ratio={contrastWhite} level="AAA" threshold={7} />
          </div>
        </div>
      </div>

      {/* Random button */}
      <button
        onClick={handleRandom}
        className={cn(
          "w-full rounded-md border border-border py-1.5 text-xs font-medium transition-colors",
          "text-muted hover:bg-surface hover:text-foreground"
        )}
      >
        Random Color
      </button>
    </div>
  );
}
