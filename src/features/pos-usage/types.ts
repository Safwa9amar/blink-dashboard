export interface UsageRanked {
  key: string;
  count: number;
  stores: number;
}
export interface UsageOperation {
  kind: string;
  count: number;
  stores: number;
}
export interface UsageDay {
  day: string;
  page_views: number;
  feature_uses: number;
  active_stores: number;
}
export interface UsageStore {
  store_id: string;
  name: string;
  page_views: number;
  feature_uses: number;
  last_day: string | null;
}
/** Response of blink-server GET /admin/pos-usage. */
export interface PosUsageReport {
  range: { from: string; to: string };
  totals: { page_views: number; feature_uses: number; active_stores: number; active_days: number };
  pages: UsageRanked[];
  features: UsageRanked[];
  daily: UsageDay[];
  stores: UsageStore[];
  operations: UsageOperation[];
}
export type RangePreset = "7" | "30" | "90" | "custom";
export interface UsageQuery {
  preset: RangePreset;
  from: string;
  to: string;
  storeId: string;
}
export interface UsageLoad {
  report: PosUsageReport | null;
  /** Stores that have data in the range, for the filter (from the unfiltered report). */
  storeOptions: { id: string; name: string }[];
  error?: string;
}
