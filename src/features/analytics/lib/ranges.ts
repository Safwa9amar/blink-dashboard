import type { Granularity, RangeKey, RangeWindow } from "../types";

export const RANGE_KEYS: RangeKey[] = ["7d", "8w", "12m"];
export const DEFAULT_RANGE: RangeKey = "8w";

const DAY = 24 * 60 * 60 * 1000;
const ALGIERS_OFFSET = 60 * 60 * 1000; // UTC+1, no DST

const DAYS: Record<RangeKey, number> = { "7d": 7, "8w": 56, "12m": 365 };
// Mirrors the SQL bucket rule: day when range <= 14 days, week <= 120, else month.
const GRANULARITY: Record<RangeKey, Granularity> = { "7d": "day", "8w": "week", "12m": "month" };

export function parseRange(raw: string | string[] | undefined): RangeKey {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return RANGE_KEYS.includes(v as RangeKey) ? (v as RangeKey) : DEFAULT_RANGE;
}

/** Free-text wilaya from the URL: trimmed, no control chars, capped. "" means all. */
export function parseWilaya(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40);
}

/**
 * The window ends now and starts at Africa/Algiers midnight, N-1 days back, so the
 * first bucket is a whole day (same approach as promotions' daysAgoISO).
 */
export function rangeWindow(key: RangeKey, now: Date = new Date()): RangeWindow {
  const algiersNow = now.getTime() + ALGIERS_OFFSET;
  const midnight = Math.floor(algiersNow / DAY) * DAY;
  const from = new Date(midnight - (DAYS[key] - 1) * DAY - ALGIERS_OFFSET);
  return { key, granularity: GRANULARITY[key], from: from.toISOString(), to: now.toISOString() };
}
