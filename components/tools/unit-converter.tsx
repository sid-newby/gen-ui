"use client";

import { useState, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";
import type { ToolComponentProps } from "../tool-registry";

// =============================================================================
// Types
// =============================================================================

type Category = "Length" | "Weight" | "Temperature" | "Time" | "Data Size" | "Speed";

interface UnitDef {
  label: string;
  symbol: string;
  toBase: number; // multiply by this to get base unit (ignored for Temperature)
}

// =============================================================================
// Unit definitions per category (base unit has toBase = 1)
// =============================================================================

const UNITS: Record<Category, UnitDef[]> = {
  Length: [
    { label: "Millimeter", symbol: "mm", toBase: 0.001 },
    { label: "Centimeter", symbol: "cm", toBase: 0.01 },
    { label: "Meter", symbol: "m", toBase: 1 },
    { label: "Kilometer", symbol: "km", toBase: 1000 },
    { label: "Inch", symbol: "in", toBase: 0.0254 },
    { label: "Foot", symbol: "ft", toBase: 0.3048 },
    { label: "Yard", symbol: "yd", toBase: 0.9144 },
    { label: "Mile", symbol: "mi", toBase: 1609.344 },
  ],
  Weight: [
    { label: "Milligram", symbol: "mg", toBase: 0.000001 },
    { label: "Gram", symbol: "g", toBase: 0.001 },
    { label: "Kilogram", symbol: "kg", toBase: 1 },
    { label: "Pound", symbol: "lb", toBase: 0.45359237 },
    { label: "Ounce", symbol: "oz", toBase: 0.02834952 },
    { label: "Ton", symbol: "ton", toBase: 907.18474 },
  ],
  Temperature: [
    { label: "Celsius", symbol: "\u00B0C", toBase: 0 },
    { label: "Fahrenheit", symbol: "\u00B0F", toBase: 0 },
    { label: "Kelvin", symbol: "K", toBase: 0 },
  ],
  Time: [
    { label: "Millisecond", symbol: "ms", toBase: 0.001 },
    { label: "Second", symbol: "s", toBase: 1 },
    { label: "Minute", symbol: "min", toBase: 60 },
    { label: "Hour", symbol: "hr", toBase: 3600 },
    { label: "Day", symbol: "day", toBase: 86400 },
    { label: "Week", symbol: "week", toBase: 604800 },
    { label: "Year", symbol: "year", toBase: 31557600 },
  ],
  "Data Size": [
    { label: "Byte", symbol: "B", toBase: 1 },
    { label: "Kilobyte", symbol: "KB", toBase: 1024 },
    { label: "Megabyte", symbol: "MB", toBase: 1048576 },
    { label: "Gigabyte", symbol: "GB", toBase: 1073741824 },
    { label: "Terabyte", symbol: "TB", toBase: 1099511627776 },
    { label: "Petabyte", symbol: "PB", toBase: 1125899906842624 },
  ],
  Speed: [
    { label: "Meters/sec", symbol: "m/s", toBase: 1 },
    { label: "Km/hour", symbol: "km/h", toBase: 0.277778 },
    { label: "Miles/hour", symbol: "mph", toBase: 0.44704 },
    { label: "Knots", symbol: "knots", toBase: 0.514444 },
  ],
};

const CATEGORIES: Category[] = [
  "Length",
  "Weight",
  "Temperature",
  "Time",
  "Data Size",
  "Speed",
];

// =============================================================================
// Conversion logic
// =============================================================================

function convertTemperature(
  value: number,
  fromSymbol: string,
  toSymbol: string
): number {
  // Normalize to Celsius first
  let celsius: number;
  switch (fromSymbol) {
    case "\u00B0C":
      celsius = value;
      break;
    case "\u00B0F":
      celsius = (value - 32) * (5 / 9);
      break;
    case "K":
      celsius = value - 273.15;
      break;
    default:
      celsius = value;
  }

  // Convert from Celsius to target
  switch (toSymbol) {
    case "\u00B0C":
      return celsius;
    case "\u00B0F":
      return celsius * (9 / 5) + 32;
    case "K":
      return celsius + 273.15;
    default:
      return celsius;
  }
}

function convert(
  value: number,
  fromUnit: UnitDef,
  toUnit: UnitDef,
  category: Category
): number {
  if (category === "Temperature") {
    return convertTemperature(value, fromUnit.symbol, toUnit.symbol);
  }
  // value * fromUnit.toBase gives base units, divide by toUnit.toBase for target
  const baseValue = value * fromUnit.toBase;
  return baseValue / toUnit.toBase;
}

// =============================================================================
// Number formatting
// =============================================================================

function formatNumber(n: number): string {
  if (n === 0) return "0";
  if (!Number.isFinite(n)) return "---";

  const abs = Math.abs(n);

  // Very large or very small: use exponential
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) {
    return n.toExponential(4);
  }

  // Determine decimal places based on magnitude
  let decimals: number;
  if (abs >= 1000) decimals = 2;
  else if (abs >= 1) decimals = 4;
  else if (abs >= 0.01) decimals = 6;
  else decimals = 8;

  // Format and strip trailing zeros
  const formatted = n.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });

  return formatted;
}

// =============================================================================
// Swap icon (inline SVG)
// =============================================================================

function SwapIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 4L6 16M6 16L3 13M6 16L9 13" />
      <path d="M14 16L14 4M14 4L11 7M14 4L17 7" />
    </svg>
  );
}

// =============================================================================
// Component
// =============================================================================

export default function UnitConverter({ instanceId }: ToolComponentProps) {
  const [category, setCategory] = useState<Category>("Length");
  const [fromIdx, setFromIdx] = useState(0);
  const [toIdx, setToIdx] = useState(1);
  const [fromValue, setFromValue] = useState("1");
  const [toValue, setToValue] = useState("");
  const [activeField, setActiveField] = useState<"from" | "to">("from");

  const units = UNITS[category];

  // Recompute the derived value whenever inputs change
  const computedFrom = useMemo(() => {
    if (activeField === "to") {
      const num = parseFloat(toValue);
      if (isNaN(num) || toValue === "") return "";
      return formatNumber(convert(num, units[toIdx], units[fromIdx], category));
    }
    return fromValue;
  }, [activeField, toValue, fromValue, units, fromIdx, toIdx, category]);

  const computedTo = useMemo(() => {
    if (activeField === "from") {
      const num = parseFloat(fromValue);
      if (isNaN(num) || fromValue === "") return "";
      return formatNumber(convert(num, units[fromIdx], units[toIdx], category));
    }
    return toValue;
  }, [activeField, fromValue, toValue, units, fromIdx, toIdx, category]);

  // Compute visual comparison bar widths
  const barWidths = useMemo(() => {
    const fromNum = parseFloat(activeField === "from" ? fromValue : computedFrom);
    const toNum = parseFloat(activeField === "to" ? toValue : computedTo);

    if (isNaN(fromNum) || isNaN(toNum) || (fromNum === 0 && toNum === 0)) {
      return { left: 50, right: 50 };
    }

    const absFrom = Math.abs(fromNum);
    const absTo = Math.abs(toNum);
    const total = absFrom + absTo;

    if (total === 0) return { left: 50, right: 50 };

    const left = Math.max(5, Math.min(95, (absFrom / total) * 100));
    const right = 100 - left;

    return { left, right };
  }, [fromValue, toValue, computedFrom, computedTo, activeField]);

  const handleFromChange = useCallback((val: string) => {
    setFromValue(val);
    setActiveField("from");
  }, []);

  const handleToChange = useCallback((val: string) => {
    setToValue(val);
    setActiveField("to");
  }, []);

  const handleCategoryChange = useCallback(
    (cat: Category) => {
      setCategory(cat);
      setFromIdx(0);
      setToIdx(Math.min(1, UNITS[cat].length - 1));
      setFromValue("1");
      setToValue("");
      setActiveField("from");
    },
    []
  );

  const handleSwap = useCallback(() => {
    setFromIdx(toIdx);
    setToIdx(fromIdx);
    // Keep the active field's value, recompute the other
    if (activeField === "from") {
      setFromValue(fromValue);
    } else {
      setToValue(toValue);
    }
  }, [fromIdx, toIdx, fromValue, toValue, activeField]);

  const handleFromUnitChange = useCallback(
    (idx: number) => {
      setFromIdx(idx);
      setActiveField("from");
    },
    []
  );

  const handleToUnitChange = useCallback(
    (idx: number) => {
      setToIdx(idx);
      setActiveField("from");
    },
    []
  );

  const displayFrom = activeField === "from" ? fromValue : computedFrom;
  const displayTo = activeField === "to" ? toValue : computedTo;

  return (
    <div
      className="flex flex-col gap-3 p-4"
      data-instance={instanceId}
    >
      {/* Category pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => handleCategoryChange(cat)}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
              "border border-border",
              category === cat
                ? "bg-accent-teal text-black border-transparent"
                : "bg-surface text-muted hover:text-foreground"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Conversion fields */}
      <div className="flex flex-col gap-2">
        {/* From row */}
        <div className="flex gap-2 items-center">
          <input
            type="text"
            inputMode="decimal"
            value={displayFrom}
            onChange={(e) => handleFromChange(e.target.value)}
            onFocus={() => {
              if (activeField !== "from") {
                setFromValue(computedFrom);
                setActiveField("from");
              }
            }}
            placeholder="0"
            className={cn(
              "flex-1 min-w-0 rounded-md border border-border bg-surface px-3 py-2",
              "text-sm text-foreground placeholder:text-muted",
              "outline-none focus:ring-1 focus:ring-accent-teal",
              "font-mono tabular-nums"
            )}
            aria-label="From value"
          />
          <select
            value={fromIdx}
            onChange={(e) => handleFromUnitChange(Number(e.target.value))}
            className={cn(
              "w-20 shrink-0 rounded-md border border-border bg-surface px-2 py-2",
              "text-sm text-foreground",
              "outline-none focus:ring-1 focus:ring-accent-teal",
              "cursor-pointer"
            )}
            aria-label="From unit"
          >
            {units.map((u, i) => (
              <option key={u.symbol} value={i}>
                {u.symbol}
              </option>
            ))}
          </select>
        </div>

        {/* Swap button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSwap}
            className={cn(
              "rounded-full p-1.5 border border-border bg-surface",
              "text-muted hover:text-accent-teal hover:border-accent-teal",
              "transition-colors"
            )}
            aria-label="Swap units"
          >
            <SwapIcon className="w-4 h-4" />
          </button>
        </div>

        {/* To row */}
        <div className="flex gap-2 items-center">
          <input
            type="text"
            inputMode="decimal"
            value={displayTo}
            onChange={(e) => handleToChange(e.target.value)}
            onFocus={() => {
              if (activeField !== "to") {
                setToValue(computedTo);
                setActiveField("to");
              }
            }}
            placeholder="0"
            className={cn(
              "flex-1 min-w-0 rounded-md border border-border bg-surface px-3 py-2",
              "text-sm text-foreground placeholder:text-muted",
              "outline-none focus:ring-1 focus:ring-accent-teal",
              "font-mono tabular-nums"
            )}
            aria-label="To value"
          />
          <select
            value={toIdx}
            onChange={(e) => handleToUnitChange(Number(e.target.value))}
            className={cn(
              "w-20 shrink-0 rounded-md border border-border bg-surface px-2 py-2",
              "text-sm text-foreground",
              "outline-none focus:ring-1 focus:ring-accent-teal",
              "cursor-pointer"
            )}
            aria-label="To unit"
          >
            {units.map((u, i) => (
              <option key={u.symbol} value={i}>
                {u.symbol}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick formula reference */}
      <p className="text-xs text-muted text-center">
        {displayFrom && displayTo
          ? `${displayFrom} ${units[fromIdx].symbol} = ${displayTo} ${units[toIdx].symbol}`
          : `Enter a value to convert`}
      </p>

      {/* Visual comparison bar */}
      <div className="flex gap-0.5 h-3 rounded-full overflow-hidden bg-surface border border-border">
        <div
          className="bg-accent-teal rounded-l-full transition-all duration-300 ease-out"
          style={{ width: `${barWidths.left}%` }}
          title={`${displayFrom} ${units[fromIdx].symbol}`}
        />
        <div
          className="bg-accent-pink rounded-r-full transition-all duration-300 ease-out"
          style={{ width: `${barWidths.right}%` }}
          title={`${displayTo} ${units[toIdx].symbol}`}
        />
      </div>

      {/* Bar labels */}
      <div className="flex justify-between text-[10px] text-muted px-0.5">
        <span className="text-accent-teal font-medium">
          {units[fromIdx].symbol}
        </span>
        <span className="text-accent-pink font-medium">
          {units[toIdx].symbol}
        </span>
      </div>
    </div>
  );
}
