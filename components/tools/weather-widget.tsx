"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import type { ToolComponentProps } from "../tool-registry";

// =============================================================================
// Types
// =============================================================================

interface GeoResult {
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

interface WeatherData {
  city: string;
  current: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    weatherCode: number;
  };
  daily: {
    date: string;
    dayName: string;
    high: number;
    low: number;
    weatherCode: number;
  }[];
}

type WeatherCategory = "clear" | "cloudy" | "rain" | "snow" | "storm" | "fog";

// =============================================================================
// Weather Code Helpers
// =============================================================================

function weatherCodeToEmoji(code: number): string {
  if (code === 0) return "☀️";
  if (code === 1) return "🌤";
  if (code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code >= 45 && code <= 48) return "🌫";
  if (code >= 51 && code <= 55) return "🌦";
  if (code >= 61 && code <= 65) return "🌧";
  if (code >= 71 && code <= 75) return "🌨";
  if (code >= 80 && code <= 82) return "🌧";
  if (code >= 95 && code <= 99) return "⛈";
  return "🌡";
}

function weatherCodeToCondition(code: number): string {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code >= 45 && code <= 48) return "Fog";
  if (code >= 51 && code <= 53) return "Light drizzle";
  if (code >= 54 && code <= 55) return "Dense drizzle";
  if (code === 61) return "Light rain";
  if (code === 63) return "Moderate rain";
  if (code === 65) return "Heavy rain";
  if (code === 71) return "Light snow";
  if (code === 73) return "Moderate snow";
  if (code === 75) return "Heavy snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Unknown";
}

function weatherCodeToCategory(code: number): WeatherCategory {
  if (code <= 1) return "clear";
  if (code <= 3) return "cloudy";
  if (code >= 45 && code <= 48) return "fog";
  if (code >= 71 && code <= 75) return "snow";
  if (code >= 95 && code <= 99) return "storm";
  if (code >= 51) return "rain";
  return "clear";
}

function getDayName(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.getTime() === today.getTime()) return "Today";
  if (date.getTime() === tomorrow.getTime()) return "Tmrw";
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

// =============================================================================
// Gradient backgrounds by weather category
// =============================================================================

const gradientClasses: Record<WeatherCategory, string> = {
  clear: "from-amber-500/8 via-orange-400/5 to-yellow-300/8",
  cloudy: "from-slate-400/8 via-gray-300/5 to-zinc-400/8",
  rain: "from-blue-500/8 via-sky-400/5 to-cyan-400/8",
  snow: "from-sky-200/10 via-blue-100/5 to-white/8",
  storm: "from-indigo-600/8 via-purple-500/5 to-slate-600/8",
  fog: "from-gray-400/8 via-slate-300/5 to-zinc-300/8",
};

// =============================================================================
// Component
// =============================================================================

export default function WeatherWidget({ instanceId }: ToolComponentProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [useFahrenheit, setUseFahrenheit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GeoResult[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch weather data for a given location
  // ---------------------------------------------------------------------------
  const fetchWeather = useCallback(async (lat: number, lng: number, cityName: string) => {
    setLoading(true);
    setError(null);

    try {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
        `&timezone=auto&forecast_days=3`;

      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error("Failed to fetch weather data");

      const data = await res.json();

      const dailyForecast = data.daily.time.map((date: string, i: number) => ({
        date,
        dayName: getDayName(date),
        high: data.daily.temperature_2m_max[i],
        low: data.daily.temperature_2m_min[i],
        weatherCode: data.daily.weather_code[i],
      }));

      setWeather({
        city: cityName,
        current: {
          temperature: data.current.temperature_2m,
          humidity: data.current.relative_humidity_2m,
          windSpeed: data.current.wind_speed_10m,
          weatherCode: data.current.weather_code,
        },
        daily: dailyForecast,
      });
      setShowSearch(false);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Auto-detect location on mount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    if (!navigator.geolocation) {
      setLoading(false);
      setShowSearch(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (cancelled) return;
        const { latitude, longitude } = pos.coords;

        // Try to get city name from a nearby search
        try {
          // Use the forecast API timezone to infer location name
          const forecastUrl =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
            `&timezone=auto&forecast_days=3`;

          const res = await fetch(forecastUrl);
          const data = await res.json();
          if (cancelled) return;

          // Extract city from timezone (e.g., "America/New_York" -> "New York")
          const tz: string = data.timezone || "";
          const cityFromTz = tz.split("/").pop()?.replace(/_/g, " ") || "My Location";

          const dailyForecast = data.daily.time.map((date: string, i: number) => ({
            date,
            dayName: getDayName(date),
            high: data.daily.temperature_2m_max[i],
            low: data.daily.temperature_2m_min[i],
            weatherCode: data.daily.weather_code[i],
          }));

          setWeather({
            city: cityFromTz,
            current: {
              temperature: data.current.temperature_2m,
              humidity: data.current.relative_humidity_2m,
              windSpeed: data.current.wind_speed_10m,
              weatherCode: data.current.weather_code,
            },
            daily: dailyForecast,
          });
          setLoading(false);
        } catch {
          if (!cancelled) {
            await fetchWeather(latitude, longitude, "My Location");
          }
        }
      },
      () => {
        if (!cancelled) {
          setLoading(false);
          setShowSearch(true);
        }
      },
      { timeout: 5000 }
    );

    return () => {
      cancelled = true;
    };
  }, [fetchWeather]);

  // ---------------------------------------------------------------------------
  // Debounced city search
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchQuery.trim())}&count=5`
        );
        const data = await res.json();
        setSearchResults(data.results || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  // ---------------------------------------------------------------------------
  // Temperature conversion
  // ---------------------------------------------------------------------------
  const toDisplay = (tempC: number): number => {
    if (useFahrenheit) return Math.round(tempC * 9 / 5 + 32);
    return Math.round(tempC);
  };

  const unit = useFahrenheit ? "F" : "C";

  // ---------------------------------------------------------------------------
  // Loading skeleton
  // ---------------------------------------------------------------------------
  if (loading && !weather) {
    return (
      <div className={cn("relative overflow-hidden rounded-xl p-4 space-y-4")}>
        {/* City name skeleton */}
        <div className="skeleton h-5 w-28 rounded-md" />
        {/* Temperature skeleton */}
        <div className="flex items-end gap-3">
          <div className="skeleton h-14 w-24 rounded-lg" />
          <div className="skeleton h-6 w-20 rounded-md" />
        </div>
        {/* Stats skeleton */}
        <div className="flex gap-4">
          <div className="skeleton h-4 w-20 rounded-md" />
          <div className="skeleton h-4 w-24 rounded-md" />
        </div>
        {/* Forecast skeleton */}
        <div className="flex gap-2 pt-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-20 flex-1 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Error state
  // ---------------------------------------------------------------------------
  if (error && !weather) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="text-2xl">⚠️</span>
        <p className="text-sm text-muted">{error}</p>
        <button
          onClick={() => {
            setError(null);
            setShowSearch(true);
            setLoading(false);
          }}
          className={cn(
            "rounded-lg border border-border bg-surface px-4 py-1.5",
            "text-xs font-medium text-foreground",
            "transition-colors hover:bg-border/50"
          )}
        >
          Retry
        </button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Search fallback UI
  // ---------------------------------------------------------------------------
  if (showSearch && !weather) {
    return (
      <div className="space-y-3 p-4">
        <p className="text-xs text-muted">
          Search for a city to see the weather
        </p>
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Enter city name..."
            className={cn(
              "w-full rounded-lg border border-border bg-surface px-3 py-2",
              "text-sm text-foreground placeholder:text-muted",
              "outline-none focus:ring-2 focus:ring-accent-teal/40"
            )}
          />
          {searchLoading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-accent-teal" />
            </div>
          )}
        </div>
        {searchResults.length > 0 && (
          <ul className="space-y-0.5 rounded-lg border border-border bg-surface overflow-hidden">
            {searchResults.map((r, i) => (
              <li key={`${r.latitude}-${r.longitude}-${i}`}>
                <button
                  onClick={() => {
                    const label = r.admin1
                      ? `${r.name}, ${r.admin1}`
                      : `${r.name}, ${r.country}`;
                    setSearchQuery("");
                    setSearchResults([]);
                    fetchWeather(r.latitude, r.longitude, label);
                  }}
                  className={cn(
                    "w-full px-3 py-2 text-left text-sm",
                    "hover:bg-border/30 transition-colors",
                    "text-foreground"
                  )}
                >
                  <span className="font-medium">{r.name}</span>
                  <span className="text-muted">
                    {r.admin1 ? `, ${r.admin1}` : ""}, {r.country}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Main weather display
  // ---------------------------------------------------------------------------
  if (!weather) return null;

  const category = weatherCodeToCategory(weather.current.weatherCode);

  return (
    <div className={cn("relative overflow-hidden rounded-xl p-4")}>
      {/* Background gradient based on weather */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br",
          gradientClasses[category]
        )}
      />

      <div className="relative space-y-3">
        {/* Header: city name + unit toggle */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              setShowSearch(true);
              setWeather(null);
            }}
            className={cn(
              "text-sm font-medium text-foreground",
              "hover:text-accent-teal transition-colors",
              "flex items-center gap-1"
            )}
            title="Change city"
          >
            <span className="text-xs">📍</span>
            {weather.city}
          </button>

          <button
            onClick={() => setUseFahrenheit((p) => !p)}
            className={cn(
              "rounded-md border border-border px-2 py-0.5",
              "text-[11px] font-medium text-muted",
              "hover:bg-surface transition-colors"
            )}
          >
            °{unit === "C" ? "C" : "F"} / °{unit === "C" ? "F" : "C"}
          </button>
        </div>

        {/* Current weather */}
        <div className="flex items-end gap-3">
          <span className="text-4xl leading-none">
            {weatherCodeToEmoji(weather.current.weatherCode)}
          </span>
          <div>
            <div className="text-4xl font-bold tracking-tight text-foreground leading-none">
              {toDisplay(weather.current.temperature)}°{unit}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {weatherCodeToCondition(weather.current.weatherCode)}
            </p>
          </div>
        </div>

        {/* Humidity + wind */}
        <div className="flex gap-4 text-xs text-muted">
          <span>💧 {weather.current.humidity}%</span>
          <span>💨 {Math.round(weather.current.windSpeed)} km/h</span>
        </div>

        {/* Divider */}
        <div className="border-t border-border/60" />

        {/* 3-day forecast */}
        <div className="grid grid-cols-3 gap-2">
          {weather.daily.map((day) => (
            <div
              key={day.date}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg py-2",
                "bg-surface/50 border border-border/40"
              )}
            >
              <span className="text-[11px] font-medium text-muted">
                {day.dayName}
              </span>
              <span className="text-lg leading-none">
                {weatherCodeToEmoji(day.weatherCode)}
              </span>
              <div className="text-[11px] leading-tight">
                <span className="font-medium text-foreground">
                  {toDisplay(day.high)}°
                </span>
                <span className="text-muted"> / {toDisplay(day.low)}°</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
