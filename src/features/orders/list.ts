// Orders list: pure helpers for the URL filters, the RPC row mapping, the row action
// choice and the CSV export. No I/O, no React (unit-tested in list.test.ts).
import { csvCell, CSV_BOM } from "@/features/blink-cash/lib/csv";

export const ORDERS_PAGE_SIZE = 30;
/** Rows an export (all filtered rows) may contain; the server pages through them. */
export const EXPORT_MAX_ROWS = 5000;
export const BULK_CANCEL_MAX = 20;

export const ACTIVE_STATUSES = [
  "processing",
  "searching",
  "heading_to_store",
  "preparation",
  "pickup",
  "on_the_way",
] as const;
export const FINAL_STATUSES = ["delivered", "canceled", "merchant_rejected"] as const;

export const isActiveStatus = (s: string) => (ACTIVE_STATUSES as readonly string[]).includes(s);
export const isFinalStatus = (s: string) => (FINAL_STATUSES as readonly string[]).includes(s);

export const ORDER_TABS = ["active", "attention", "delivered", "canceled", "all"] as const;
export type OrderTab = (typeof ORDER_TABS)[number];
export const ORDER_TYPES = ["merchant", "shopper", "courier", "ride"] as const;
export const ORDER_RANGES = ["today", "7d", "30d", "all"] as const;
export type OrderRange = (typeof ORDER_RANGES)[number];

export interface OrderFilters {
  tab: OrderTab;
  q: string;
  /** "" = any service */
  type: string;
  /** "" = any wilaya */
  wilaya: string;
  range: OrderRange;
}

export const DEFAULT_ORDER_FILTERS: OrderFilters = { tab: "active", q: "", type: "", wilaya: "", range: "all" };

type Params = Record<string, string | string[] | undefined> | URLSearchParams;
const first = (p: Params, key: string): string => {
  if (p instanceof URLSearchParams) return p.get(key) ?? "";
  const v = p[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

/** URL search params to filters; anything unknown falls back to the default. */
export function parseOrderFilters(p: Params): OrderFilters {
  const tab = first(p, "tab");
  const type = first(p, "type");
  const range = first(p, "range");
  return {
    tab: (ORDER_TABS as readonly string[]).includes(tab) ? (tab as OrderTab) : DEFAULT_ORDER_FILTERS.tab,
    q: first(p, "q").trim().slice(0, 80),
    type: (ORDER_TYPES as readonly string[]).includes(type) ? type : "",
    wilaya: first(p, "wilaya").trim().slice(0, 40),
    range: (ORDER_RANGES as readonly string[]).includes(range) ? (range as OrderRange) : DEFAULT_ORDER_FILTERS.range,
  };
}

/** Filters to a query string (no leading "?"); defaults are omitted. */
export function orderFiltersToQuery(f: OrderFilters): string {
  const sp = new URLSearchParams();
  if (f.tab !== DEFAULT_ORDER_FILTERS.tab) sp.set("tab", f.tab);
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.type) sp.set("type", f.type);
  if (f.wilaya) sp.set("wilaya", f.wilaya);
  if (f.range !== DEFAULT_ORDER_FILTERS.range) sp.set("range", f.range);
  return sp.toString();
}

const DAY = 86_400_000;
/** Algiers (UTC+1, no DST) midnight of the day containing `now`, as a Date. */
export function algiersMidnight(now: Date): Date {
  const shifted = now.getTime() + 3_600_000;
  return new Date(Math.floor(shifted / DAY) * DAY - 3_600_000);
}

/** Lower bound (ISO) of a range, or null for "all". */
export function rangeFrom(range: OrderRange, now: Date): string | null {
  if (range === "all") return null;
  const mid = algiersMidnight(now).getTime();
  const days = range === "today" ? 0 : range === "7d" ? 6 : 29;
  return new Date(mid - days * DAY).toISOString();
}

/** Arguments of `admin_search_orders` for the filters (limit/offset added by the caller). */
export function searchArgs(f: OrderFilters, now = new Date()) {
  const statuses: string[] | null =
    f.tab === "active" || f.tab === "attention"
      ? [...ACTIVE_STATUSES]
      : f.tab === "delivered"
        ? ["delivered"]
        : f.tab === "canceled"
          ? ["canceled", "merchant_rejected"]
          : null;
  return {
    p_q: f.q.trim(),
    p_statuses: statuses,
    p_type: f.type || null,
    p_wilaya: f.wilaya || null,
    p_from: rangeFrom(f.range, now),
    p_to: null as string | null,
    p_attention: f.tab === "attention" ? true : null,
  };
}

/** The RPC (or table) is not in the database yet: PostgREST PGRST202 / Postgres 42883. */
export function isMissingFunction(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(error.message ?? "");
}
/** The table is not in the database yet: Postgres 42P01 / PostgREST PGRST205. */
export function isMissingTable(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205";
}

export interface OrderRow {
  id: string;
  ref: string;
  type: string;
  status: string;
  storeName: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  riderId: string | null;
  riderName: string;
  total: number;
  createdAt: string;
  /** Since when the order has been waiting for its next step. */
  waitFrom: string | null;
  attention: boolean;
  wilaya: string | null;
}

type Rec = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const sn = (v: unknown) => (typeof v === "string" && v ? v : null);
const n = (v: unknown) => {
  const x = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof x === "number" && Number.isFinite(x) ? x : 0;
};

/** One `admin_search_orders` row (or a plain `orders` row in the fallback) to a view row. */
export function toOrderRow(r: Rec): OrderRow {
  const id = s(r.id);
  return {
    id,
    // short_ref arrives as "#A41F9C12"; the views add their own "#".
    ref: s(r.short_ref).replace(/^#/, "") || id.slice(0, 8).toUpperCase(),
    type: s(r.type),
    status: s(r.status),
    storeName: s(r.store_name),
    customerId: sn(r.customer_id),
    customerName: s(r.customer_name),
    customerPhone: sn(r.customer_phone),
    riderId: sn(r.rider_id),
    riderName: s(r.rider_name),
    total: n(r.total),
    createdAt: s(r.created_at),
    waitFrom: sn(r.wait_from),
    attention: r.attention === true,
    wilaya: sn(r.wilaya),
  };
}

export interface OrderCounts {
  active: number;
  attention: number;
  noRider: number;
  onTheWay: number;
  canceledToday: number;
  ordersToday: number;
  medianRiderMin: number | null;
  medianRiderMinYesterday: number | null;
}

const nn = (v: unknown) => {
  const x = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof x === "number" && Number.isFinite(x) ? x : null;
};
/** `admin_order_counts()` jsonb to counts (missing keys read as 0 / null). */
export function toOrderCounts(v: unknown): OrderCounts {
  const r = (typeof v === "object" && v !== null ? v : {}) as Rec;
  return {
    active: n(r.active),
    attention: n(r.attention),
    noRider: n(r.no_rider),
    onTheWay: n(r.on_the_way),
    canceledToday: n(r.canceled_today),
    ordersToday: n(r.orders_today),
    medianRiderMin: nn(r.median_rider_min),
    medianRiderMinYesterday: nn(r.median_rider_min_yesterday),
  };
}

export type RowAction = "offer" | "call_store" | "open";

/**
 * What the row button does: send the order to a rider while it is searching (only for roles
 * that may act), call the store while it waits for the store, else just open the order.
 */
export function rowAction(row: Pick<OrderRow, "status" | "type" | "riderId">, canAct: boolean): RowAction {
  if (canAct && row.status === "searching" && !row.riderId) return "offer";
  if (row.status === "processing" && row.type === "merchant") return "call_store";
  return "open";
}

/** Whole minutes since an ISO timestamp (never negative); null when missing. */
export function minutesSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now.getTime() - t) / 60_000));
}

/** Only orders that are still open can be bulk-canceled. */
export const isBulkCancelable = (row: Pick<OrderRow, "status">) => !isFinalStatus(row.status);

/** Ids to send to a bulk cancel: open orders only, de-duplicated, capped at BULK_CANCEL_MAX. */
export function bulkCancelSelection(rows: OrderRow[], selected: ReadonlySet<string>) {
  const picked = rows.filter((r) => selected.has(r.id));
  const eligible = picked.filter(isBulkCancelable);
  return {
    ids: eligible.slice(0, BULK_CANCEL_MAX).map((r) => r.id),
    skippedFinal: picked.length - eligible.length,
    overLimit: Math.max(0, eligible.length - BULK_CANCEL_MAX),
  };
}

export interface CsvLabels {
  headers: Record<"ref" | "type" | "status" | "customer" | "phone" | "store" | "rider" | "total" | "created" | "wilaya", string>;
  type: (v: string) => string;
  status: (v: string) => string;
}

/** CSV of order rows (formula-injection safe through csvCell), UTF-8 BOM first. */
export function ordersToCsv(rows: OrderRow[], l: CsvLabels): string {
  const h = l.headers;
  const head = [h.ref, h.type, h.status, h.customer, h.phone, h.store, h.rider, h.total, h.created, h.wilaya];
  const body = rows.map((r) =>
    [
      r.ref,
      l.type(r.type),
      l.status(r.status),
      r.customerName,
      r.customerPhone,
      r.storeName,
      r.riderName,
      r.total,
      r.createdAt,
      r.wilaya,
    ]
      .map(csvCell)
      .join(","),
  );
  return CSV_BOM + [head.map(csvCell).join(","), ...body].join("\r\n") + "\r\n";
}
