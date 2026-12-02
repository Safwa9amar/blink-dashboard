// Tolerant shapers for the analytics RPC payloads. The RPCs return jsonb, so every
// field is coerced; anything missing becomes 0 / null / [] and the views show an
// honest empty state instead of crashing.
import type {
  Bucket,
  Cohort,
  CustomersReport,
  Overview,
  RiderRow,
  StoreRow,
} from "../types";
import { num, numOrNull } from "./metrics";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown): string => (v == null ? "" : String(v));

/** Rates arrive as 0..100 with one decimal (0.8 means 0.8%); only clamp, never rescale. */
export function ratePct(v: unknown): number {
  return Math.max(0, Math.min(100, num(v)));
}

export function toOverview(raw: unknown): Overview {
  const r = obj(raw);
  const k = obj(r.kpis);
  const buckets: Bucket[] = arr(r.buckets).map((b) => ({
    start: str(b.start),
    merchant: num(b.merchant),
    shopper: num(b.shopper),
    courier: num(b.courier),
    ride: num(b.ride),
  }));
  return {
    kpis: {
      revenue: num(k.revenue),
      revenue_prev: num(k.revenue_prev),
      orders: num(k.orders),
      orders_prev: num(k.orders_prev),
      active_customers: num(k.active_customers),
      active_customers_prev: num(k.active_customers_prev),
      no_rider_rate: ratePct(k.no_rider_rate),
      no_rider_rate_prev: ratePct(k.no_rider_rate_prev),
    },
    buckets,
    by_wilaya: arr(r.by_wilaya)
      .map((w) => ({ wilaya: str(w.wilaya) || "—", orders: num(w.orders) }))
      .sort((a, b) => b.orders - a.orders),
    top_stores: arr(r.top_stores).map((s) => ({
      id: str(s.id),
      name: str(s.name) || "—",
      orders: num(s.orders),
      sales: num(s.sales),
      rating: numOrNull(s.rating),
    })),
  };
}

export function toRetention(raw: unknown): Cohort[] {
  return arr(raw).map((c) => ({
    cohort: str(c.cohort),
    size: num(c.size),
    months: Array.isArray(c.months) ? (c.months as unknown[]).map(numOrNull) : [],
  }));
}

export function toCustomers(raw: unknown): CustomersReport {
  const r = obj(raw);
  return {
    new: num(r.new),
    returning: num(r.returning),
    orders_per_customer: numOrNull(r.orders_per_customer),
    avg_basket: numOrNull(r.avg_basket),
    by_day: arr(r.by_day).map((d) => ({ day: str(d.day), new: num(d.new), returning: num(d.returning) })),
    top: arr(r.top).map((c) => ({
      id: str(c.id),
      name: str(c.name) || "—",
      orders: num(c.orders),
      spent: num(c.spent),
    })),
  };
}

export function toStores(raw: unknown): StoreRow[] {
  return arr(raw).map((s) => ({
    id: str(s.id),
    name: str(s.name) || "—",
    city: str(s.city),
    orders: num(s.orders),
    sales: num(s.sales),
    rating: numOrNull(s.rating),
    reject_rate: ratePct(s.reject_rate),
    median_prep_min: numOrNull(s.median_prep_min),
    out_of_stock: num(s.out_of_stock),
  }));
}

export function toRiders(raw: unknown): RiderRow[] {
  return arr(raw).map((s) => ({
    id: str(s.id),
    name: str(s.name) || "—",
    trips: num(s.trips),
    earnings: num(s.earnings),
    cancel_rate: ratePct(s.cancel_rate),
    decline_count: num(s.decline_count),
    rating: numOrNull(s.rating),
    median_to_store_min: numOrNull(s.median_to_store_min),
  }));
}
