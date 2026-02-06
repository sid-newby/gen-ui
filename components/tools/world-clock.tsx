"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ToolComponentProps } from "../tool-registry";
import { cn } from "@/lib/utils";

// =============================================================================
// Data
// =============================================================================

interface CityEntry {
  name: string;
  timezone: string;
}

const CITIES: CityEntry[] = [
  { name: "New York", timezone: "America/New_York" },
  { name: "Los Angeles", timezone: "America/Los_Angeles" },
  { name: "Chicago", timezone: "America/Chicago" },
  { name: "London", timezone: "Europe/London" },
  { name: "Paris", timezone: "Europe/Paris" },
  { name: "Berlin", timezone: "Europe/Berlin" },
  { name: "Tokyo", timezone: "Asia/Tokyo" },
  { name: "Shanghai", timezone: "Asia/Shanghai" },
  { name: "Sydney", timezone: "Australia/Sydney" },
  { name: "Dubai", timezone: "Asia/Dubai" },
  { name: "Mumbai", timezone: "Asia/Kolkata" },
  { name: "Singapore", timezone: "Asia/Singapore" },
  { name: "Hong Kong", timezone: "Asia/Hong_Kong" },
  { name: "Seoul", timezone: "Asia/Seoul" },
  { name: "Moscow", timezone: "Europe/Moscow" },
  { name: "São Paulo", timezone: "America/Sao_Paulo" },
  { name: "Mexico City", timezone: "America/Mexico_City" },
  { name: "Cairo", timezone: "Africa/Cairo" },
  { name: "Istanbul", timezone: "Europe/Istanbul" },
  { name: "Bangkok", timezone: "Asia/Bangkok" },
  { name: "Jakarta", timezone: "Asia/Jakarta" },
  { name: "Lagos", timezone: "Africa/Lagos" },
  { name: "Nairobi", timezone: "Africa/Nairobi" },
  { name: "Auckland", timezone: "Pacific/Auckland" },
  { name: "Honolulu", timezone: "Pacific/Honolulu" },
  { name: "Denver", timezone: "America/Denver" },
  { name: "Toronto", timezone: "America/Toronto" },
  { name: "Vancouver", timezone: "America/Vancouver" },
  { name: "Amsterdam", timezone: "Europe/Amsterdam" },
  { name: "Stockholm", timezone: "Europe/Stockholm" },
];

const MAX_ZONES = 6;

// =============================================================================
// Helpers
// =============================================================================

function getLocalTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function getLocalCityName(tz: string): string {
  const match = CITIES.find((c) => c.timezone === tz);
  if (match) return match.name;
  // Fallback: extract city from IANA ID
  const parts = tz.split("/");
  return parts[parts.length - 1].replace(/_/g, " ");
}

interface TimeInfo {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  isDaytime: boolean;
  offsetLabel: string;
}

function getTimeForZone(timezone: string, localTimezone: string): TimeInfo {
  const now = new Date();

  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const hours = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
  const minutes = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
  const seconds = parseInt(parts.find((p) => p.type === "second")?.value ?? "0", 10);

  const pad = (n: number) => n.toString().padStart(2, "0");
  const formatted = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const isDaytime = hours >= 6 && hours < 18;

  // Compute offset from local time
  const localFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: localTimezone,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  });
  const localParts = localFmt.formatToParts(now);
  const localHours = parseInt(localParts.find((p) => p.type === "hour")?.value ?? "0", 10);
  const localMinutes = parseInt(localParts.find((p) => p.type === "minute")?.value ?? "0", 10);

  const zoneTotal = hours * 60 + minutes;
  const localTotal = localHours * 60 + localMinutes;
  let diffMinutes = zoneTotal - localTotal;

  // Normalize to [-720, 720] range to handle day boundaries
  if (diffMinutes > 720) diffMinutes -= 1440;
  if (diffMinutes < -720) diffMinutes += 1440;

  let offsetLabel: string;
  if (diffMinutes === 0) {
    offsetLabel = "local";
  } else {
    const sign = diffMinutes > 0 ? "+" : "-";
    const absDiff = Math.abs(diffMinutes);
    const h = Math.floor(absDiff / 60);
    const m = absDiff % 60;
    offsetLabel = m === 0 ? `${sign}${h}h` : `${sign}${h}h${m}m`;
  }

  return { hours, minutes, seconds, formatted, isDaytime, offsetLabel };
}

// =============================================================================
// Analog Clock SVG
// =============================================================================

function AnalogClock({ hours, minutes, isDaytime }: { hours: number; minutes: number; isDaytime: boolean }) {
  const cx = 24;
  const cy = 24;

  // Hour hand: short, thick
  const hourAngle = ((hours % 12) + minutes / 60) * 30 - 90;
  const hourRad = (hourAngle * Math.PI) / 180;
  const hourX = cx + Math.cos(hourRad) * 12;
  const hourY = cy + Math.sin(hourRad) * 12;

  // Minute hand: longer, thinner
  const minAngle = minutes * 6 - 90;
  const minRad = (minAngle * Math.PI) / 180;
  const minX = cx + Math.cos(minRad) * 17;
  const minY = cy + Math.sin(minRad) * 17;

  return (
    <svg
      width={48}
      height={48}
      viewBox="0 0 48 48"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Clock face */}
      <circle
        cx={cx}
        cy={cy}
        r={22}
        className={cn(
          "stroke-border",
          isDaytime ? "fill-surface" : "fill-[var(--color-surface,#1a1a2e)]"
        )}
        strokeWidth={1.5}
      />
      {/* Hour markers */}
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i * 30 - 90) * (Math.PI / 180);
        const x1 = cx + Math.cos(angle) * 19;
        const y1 = cy + Math.sin(angle) * 19;
        const x2 = cx + Math.cos(angle) * 21;
        const y2 = cy + Math.sin(angle) * 21;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            className="stroke-muted"
            strokeWidth={1}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hour hand */}
      <line
        x1={cx}
        y1={cy}
        x2={hourX}
        y2={hourY}
        className="stroke-accent-teal"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1={cx}
        y1={cy}
        x2={minX}
        y2={minY}
        className="stroke-foreground"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      {/* Center dot */}
      <circle cx={cx} cy={cy} r={2} className="fill-accent-teal" />
    </svg>
  );
}

// =============================================================================
// Timezone Row
// =============================================================================

interface TimezoneRowProps {
  cityName: string;
  timezone: string;
  localTimezone: string;
  now: number; // timestamp to trigger re-render
  onRemove?: () => void;
  isLocal?: boolean;
}

function TimezoneRow({ cityName, timezone, localTimezone, now, onRemove, isLocal }: TimezoneRowProps) {
  const info = useMemo(
    () => getTimeForZone(timezone, localTimezone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timezone, localTimezone, now]
  );

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2",
        "transition-colors hover:border-accent-teal/30"
      )}
    >
      <AnalogClock hours={info.hours} minutes={info.minutes} isDaytime={info.isDaytime} />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {cityName}
          </span>
          <span className="text-xs" aria-label={info.isDaytime ? "Daytime" : "Nighttime"}>
            {info.isDaytime ? "☀️" : "🌙"}
          </span>
          <span className="ml-auto shrink-0 text-xs text-muted">
            {info.offsetLabel}
          </span>
        </div>
        <span className="font-mono text-lg tabular-nums text-accent-teal">
          {info.formatted}
        </span>
      </div>

      {!isLocal && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className={cn(
            "shrink-0 rounded p-1 text-xs text-muted transition-colors",
            "hover:bg-accent-pink/10 hover:text-accent-pink"
          )}
          aria-label={`Remove ${cityName}`}
        >
          ✕
        </button>
      )}
    </div>
  );
}

// =============================================================================
// City Search Dropdown
// =============================================================================

interface CitySearchProps {
  excludedTimezones: Set<string>;
  onSelect: (city: CityEntry) => void;
  onClose: () => void;
}

function CitySearch({ excludedTimezones, onSelect, onClose }: CitySearchProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return CITIES.filter(
      (c) => !excludedTimezones.has(c.timezone) && c.name.toLowerCase().includes(q)
    );
  }, [query, excludedTimezones]);

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="rounded-lg border border-border bg-surface p-2">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search cities..."
        className={cn(
          "mb-2 w-full rounded border border-border bg-transparent px-2 py-1.5 text-sm text-foreground",
          "placeholder:text-muted outline-none focus:border-accent-teal"
        )}
      />
      <div className="max-h-48 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-2 py-1 text-xs text-muted">No cities found</p>
        ) : (
          filtered.map((city) => (
            <button
              key={city.timezone}
              type="button"
              onClick={() => {
                onSelect(city);
                onClose();
              }}
              className={cn(
                "flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-foreground",
                "transition-colors hover:bg-accent-teal/10"
              )}
            >
              <span className="truncate">{city.name}</span>
              <span className="ml-auto text-xs text-muted">{city.timezone.split("/").pop()?.replace(/_/g, " ")}</span>
            </button>
          ))
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-1 w-full rounded px-2 py-1 text-xs text-muted transition-colors hover:text-foreground"
      >
        Cancel
      </button>
    </div>
  );
}

// =============================================================================
// Main Component
// =============================================================================

interface ClockEntry {
  id: string;
  cityName: string;
  timezone: string;
  isLocal: boolean;
}

export default function WorldClock({ instanceId }: ToolComponentProps) {
  const localTimezone = useMemo(() => getLocalTimezone(), []);
  const localCityName = useMemo(() => getLocalCityName(localTimezone), [localTimezone]);

  const [clocks, setClocks] = useState<ClockEntry[]>(() => [
    {
      id: `${instanceId}-local`,
      cityName: localCityName,
      timezone: localTimezone,
      isLocal: true,
    },
  ]);

  const [showSearch, setShowSearch] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Single interval for all clocks
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const excludedTimezones = useMemo(
    () => new Set(clocks.map((c) => c.timezone)),
    [clocks]
  );

  const handleAddCity = useCallback(
    (city: CityEntry) => {
      if (clocks.length >= MAX_ZONES) return;
      setClocks((prev) => [
        ...prev,
        {
          id: `${instanceId}-${city.timezone}-${Date.now()}`,
          cityName: city.name,
          timezone: city.timezone,
          isLocal: false,
        },
      ]);
    },
    [clocks.length, instanceId]
  );

  const handleRemove = useCallback((id: string) => {
    setClocks((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const atLimit = clocks.length >= MAX_ZONES;

  return (
    <div className="flex flex-col gap-2 p-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">
          World Clock
        </h3>
        <span className="text-xs text-muted">
          {clocks.length}/{MAX_ZONES}
        </span>
      </div>

      {/* Clock rows */}
      <div className="flex flex-col gap-2">
        {clocks.map((clock) => (
          <TimezoneRow
            key={clock.id}
            cityName={clock.cityName}
            timezone={clock.timezone}
            localTimezone={localTimezone}
            now={now}
            isLocal={clock.isLocal}
            onRemove={() => handleRemove(clock.id)}
          />
        ))}
      </div>

      {/* Add city */}
      {showSearch ? (
        <CitySearch
          excludedTimezones={excludedTimezones}
          onSelect={handleAddCity}
          onClose={() => setShowSearch(false)}
        />
      ) : (
        <button
          type="button"
          disabled={atLimit}
          onClick={() => setShowSearch(true)}
          className={cn(
            "rounded-lg border border-dashed border-border px-3 py-2 text-sm transition-colors",
            atLimit
              ? "cursor-not-allowed text-muted opacity-50"
              : "text-muted hover:border-accent-teal hover:text-accent-teal"
          )}
        >
          + Add City
        </button>
      )}
    </div>
  );
}
