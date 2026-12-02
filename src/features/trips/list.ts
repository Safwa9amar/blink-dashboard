// Trips list: pure helpers for the URL filters, the RPC row mapping and the CSV export.
// No I/O, no React (unit-tested in list.test.ts). Range maths is shared with the orders list.
import { CSV_BOM, csvCell } from "@/features/blink-cash/lib/csv";
import { ORDER_RANGES, rangeFrom, type OrderRange } from "@/features/orders/list";

export const TRIPS_PAGE_SIZE = 30;
export const TRIP_TABS = ["all", "upcoming", "completed", "canceled", "under_review"] as const;
export type TripTab = (typeof TRIP_TABS)[number];
export const TRIP_RANGES = ORDER_RANGES;

export interface TripFilters {
  tab: TripTab;
  q: string;
  range: OrderRange;
}
export const DEFAULT_TRIP_FILTERS: TripFilters = { tab: "all", q: "", range: "all" };

type Params = Record<string, string | string[] | undefined> | URLSearchParams;
const first = (p: Params, key: string): string => {
  if (p instanceof URLSearchParams) return p.get(key) ?? "";
  const v = p[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

export function parseTripFilters(p: Params): TripFilters {
  const tab = first(p, "tab");
  const range = first(p, "range");
  return {
    tab: (TRIP_TABS as readonly string[]).includes(tab) ? (tab as TripTab) : DEFAULT_TRIP_FILTERS.tab,
    q: first(p, "q").trim().slice(0, 80),
    range: (TRIP_RANGES as readonly string[]).includes(range) ? (range as OrderRange) : DEFAULT_TRIP_FILTERS.range,
  };
}

export function tripFiltersToQuery(f: TripFilters): string {
  const sp = new URLSearchParams();
  if (f.tab !== DEFAULT_TRIP_FILTERS.tab) sp.set("tab", f.tab);
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.range !== DEFAULT_TRIP_FILTERS.range) sp.set("range", f.range);
  return sp.toString();
}

/** Arguments of `admin_search_trips` (limit/offset added by the caller). */
export function tripSearchArgs(f: TripFilters, now = new Date()) {
  return {
    p_q: f.q.trim(),
    p_statuses: f.tab === "all" ? null : [f.tab],
    p_from: rangeFrom(f.range, now),
    p_to: null as string | null,
  };
}

export interface TripRow {
  id: string;
  displayId: string;
  pickup: string;
  dropoff: string;
  status: string;
  distanceKm: number | null;
  payout: number | null;
  createdAt: string;
}

type Rec = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const nn = (v: unknown) => {
  const x = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof x === "number" && Number.isFinite(x) ? x : null;
};

export function toTripRow(r: Rec): TripRow {
  return {
    id: s(r.id),
    displayId: s(r.display_id),
    pickup: s(r.pickup_label),
    dropoff: s(r.dropoff_label),
    status: s(r.status),
    distanceKm: nn(r.distance_km),
    payout: nn(r.net_payout),
    createdAt: s(r.created_at),
  };
}

export interface TripCsvLabels {
  headers: Record<"id" | "pickup" | "dropoff" | "status" | "distance" | "payout" | "created", string>;
  status: (v: string) => string;
}

export function tripsToCsv(rows: TripRow[], l: TripCsvLabels): string {
  const h = l.headers;
  const head = [h.id, h.pickup, h.dropoff, h.status, h.distance, h.payout, h.created];
  const body = rows.map((r) => [r.displayId, r.pickup, r.dropoff, l.status(r.status), r.distanceKm, r.payout, r.createdAt].map(csvCell).join(","));
  return CSV_BOM + [head.map(csvCell).join(","), ...body].join("\r\n") + "\r\n";
}
