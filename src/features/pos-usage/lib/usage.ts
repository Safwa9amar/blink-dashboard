import type { PosUsageReport, RangePreset, UsageDay, UsageQuery, UsageRanked } from "../types";

const DAY = 86_400_000;
const PRESETS: RangePreset[] = ["7", "30", "90", "custom"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validDay = (v: string | undefined): v is string => !!v && DAY_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Today in Africa/Algiers (UTC+1, no DST), as YYYY-MM-DD. */
export const algiersToday = (now: Date = new Date()) => isoDay(now.getTime() + 3_600_000);

/** The query from the URL: a preset (default 30 days) or a custom from/to (max 366 days, from <= to). */
export function parseQuery(raw: { range?: string; from?: string; to?: string; store?: string }, now: Date = new Date()): UsageQuery {
  const today = algiersToday(now);
  const storeId = raw.store && UUID_RE.test(raw.store) ? raw.store : "";
  const preset = PRESETS.includes(raw.range as RangePreset) ? (raw.range as RangePreset) : "30";
  if (preset === "custom" && validDay(raw.from) && validDay(raw.to)) {
    let from = Date.parse(`${raw.from}T00:00:00Z`);
    let to = Date.parse(`${raw.to}T00:00:00Z`);
    if (from > to) [from, to] = [to, from];
    if ((to - from) / DAY + 1 > 366) from = to - 365 * DAY;
    return { preset, from: isoDay(from), to: isoDay(to), storeId };
  }
  const days = preset === "custom" ? 30 : Number(preset);
  const end = Date.parse(`${today}T00:00:00Z`);
  return { preset: preset === "custom" ? "30" : preset, from: isoDay(end - (days - 1) * DAY), to: today, storeId };
}

export const sum = (rows: { count: number }[]) => rows.reduce((a, r) => a + r.count, 0);
export const sharePct = (count: number, total: number) => (total > 0 ? (count / total) * 100 : 0);

/** Views per active store per day: page views over the store-days that had any activity. */
export function avgViewsPerStoreDay(report: Pick<PosUsageReport, "totals" | "daily">): number {
  const storeDays = report.daily.reduce((a, d) => a + d.active_stores, 0);
  return storeDays > 0 ? report.totals.page_views / storeDays : 0;
}

/** `rows` plus every known key that has no row (count 0), so dead features show up. */
export function withKnown(rows: UsageRanked[], known: readonly string[]): UsageRanked[] {
  const seen = new Set(rows.map((r) => r.key));
  return [...rows, ...known.filter((k) => !seen.has(k)).map((key) => ({ key, count: 0, stores: 0 }))];
}

/** The bottom of the ranking: fewest uses first (ties by key). */
export function leastUsed(rows: UsageRanked[], known: readonly string[], n = 10): UsageRanked[] {
  return withKnown(rows, known)
    .sort((a, b) => a.count - b.count || a.key.localeCompare(b.key))
    .slice(0, n);
}

/** Daily rows for the chart: every day of the range, zero where nothing was recorded. */
export function fillDays(daily: UsageDay[], from: string, to: string): UsageDay[] {
  const by = new Map(daily.map((d) => [d.day, d]));
  const out: UsageDay[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`); t <= end; t += DAY) {
    const day = isoDay(t);
    out.push(by.get(day) ?? { day, page_views: 0, feature_uses: 0, active_stores: 0 });
  }
  return out;
}

export const hasAnyData = (r: PosUsageReport) => r.totals.page_views + r.totals.feature_uses + r.operations.length > 0;
