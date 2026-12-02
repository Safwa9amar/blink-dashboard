import type { Bucket, Granularity } from "../types";

/** Coerce anything numeric-ish to a finite number (0 when missing / NaN). */
export const num = (v: unknown): number => {
  const x = typeof v === "number" ? v : typeof v === "string" ? Number(v) : 0;
  return Number.isFinite(x) ? x : 0;
};

/** Like num, but keeps "no value" as null (ratings, medians). */
export const numOrNull = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : null;
};

/** Change against the previous period in %, or null when there is nothing to compare to. */
export function changePct(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Change in percentage points between two rates (for "no rider" rate). */
export function changePoints(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  return Math.round((current - previous) * 10) / 10;
}

/** a / b as a 0..100 percentage, 0 when b is 0. */
export function share(a: number, b: number): number {
  return b > 0 ? Math.round((a / b) * 1000) / 10 : 0;
}

export const SERVICE_KEYS = ["merchant", "shopper", "courier", "ride"] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];

export interface StackRow {
  label: string;
  total: number;
  [key: string]: number | string;
}

const tag = (locale: string) => (locale === "en" ? "en-GB" : locale);

/** "12 Nov" / "Nov 26" in Africa/Algiers, identical on server and browser. */
export function bucketLabel(startIso: string, granularity: Granularity, locale: string): string {
  const d = new Date(startIso);
  if (Number.isNaN(d.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions =
    granularity === "month"
      ? { month: "short", year: "2-digit", timeZone: "Africa/Algiers" }
      : { day: "numeric", month: "short", timeZone: "Africa/Algiers" };
  return d.toLocaleDateString(tag(locale), opts);
}

/** Buckets -> rows with a label and a total. Oldest first, as delivered. */
export function stackRows(buckets: Bucket[], granularity: Granularity, locale: string): StackRow[] {
  return buckets.map((b) => ({
    label: bucketLabel(b.start, granularity, locale),
    merchant: b.merchant,
    shopper: b.shopper,
    courier: b.courier,
    ride: b.ride,
    total: b.merchant + b.shopper + b.courier + b.ride,
  }));
}

/** True when every value in every row is zero: show an empty state, not a flat chart. */
export function allZero(rows: StackRow[], keys: readonly string[]): boolean {
  return rows.every((r) => keys.every((k) => num(r[k]) === 0));
}

/** Width of a bar as a 0..100 share of the maximum; 0 for empty data. */
export function barWidth(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.max(2, Math.min(100, (value / max) * 100));
}

/** Heatmap step 0..4 for a 0..100 percentage; null for "no data". Step 0 is also a true 0. */
export function heatStep(pct: number | null): number | null {
  if (pct == null || !Number.isFinite(pct)) return null;
  if (pct <= 0) return 0;
  if (pct < 10) return 1;
  if (pct < 25) return 2;
  if (pct < 50) return 3;
  return 4;
}

/** Sequential pink steps, light to dark; every step takes the same dark text. */
export const HEAT_COLORS = ["#FBEAEE", "#F9CDD7", "#F5A1B3", "#F2708C", "#EE335F"] as const;
export const HEAT_TEXT = "#2A0610";

/** Compact axis tick: 12400 -> "12K". */
export function compact(n: number, locale: string): string {
  return new Intl.NumberFormat(tag(locale), { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function fmtInt(n: number, locale: string): string {
  return Math.round(n).toLocaleString(tag(locale));
}

/** "1,250 Da". */
export function fmtDa(n: number, locale: string, unit: string): string {
  return `${Math.round(n).toLocaleString(tag(locale), { maximumFractionDigits: 0 })} ${unit}`;
}

export const fmtDec = (n: number, locale: string, digits = 1): string =>
  n.toLocaleString(tag(locale), { maximumFractionDigits: digits });

/** Sort helper that keeps nulls last. */
export function byNumberDesc<T>(rows: T[], pick: (r: T) => number | null): T[] {
  return [...rows].sort((a, b) => (pick(b) ?? -Infinity) - (pick(a) ?? -Infinity));
}
