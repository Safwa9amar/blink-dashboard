import { createAdminClient } from "@/lib/supabase/admin";
import {
  isMissingColumn,
  isMissingFunction,
  withPayment,
  searchArgs,
  toOrderCounts,
  toOrderRow,
  type OrderCounts,
  type OrderFilters,
  type OrderRow,
} from "@/features/orders";

export interface OrdersPage {
  rows: OrderRow[];
  total: number;
  /** admin_search_orders is not in the database yet: the plain list below was used. */
  migrationPending: boolean;
  error: string | null;
}

const FALLBACK_COLUMNS = "id, type, status, store_name, customer_id, rider_id, total, created_at";

type Db = Awaited<ReturnType<typeof createAdminClient>>;

/**
 * payment_method / payment_status come from `orders` itself: the search RPC does not return them. A query that
 * fails (the columns are not in the database before the order-payments migration) leaves every row as cash.
 */
async function withPaymentColumns(db: Db, rows: OrderRow[]): Promise<OrderRow[]> {
  if (rows.length === 0) return rows;
  const { data, error } = await db
    .from("orders")
    .select("id, payment_method, payment_status")
    .in("id", rows.map((r) => r.id));
  if (error) return rows;
  const pay = new Map(((data ?? []) as { id: string; payment_method?: unknown; payment_status?: unknown }[]).map((r) => [r.id, r]));
  return withPayment(rows, pay);
}

const personName = (u: { first_name?: unknown; last_name?: unknown } | undefined) =>
  [u?.first_name, u?.last_name].filter((p) => typeof p === "string" && p).join(" ");

/**
 * The list filtered by payment method. The search RPC cannot filter on it, so this reads `orders` directly
 * (service role): tab, service and range apply; free-text search, wilaya and "needs attention" do not.
 * Returns null while the payment columns are missing (cash filter then lists everything, as all orders are cash).
 */
async function searchByPayment(db: Db, f: OrderFilters, offset: number, limit: number): Promise<OrdersPage | null> {
  const { p_statuses: statuses, p_type: type, p_from: from } = searchArgs(f);
  let q = db
    .from("orders")
    .select(`${FALLBACK_COLUMNS}, payment_method, payment_status`, { count: "exact" })
    .eq("payment_method", f.payment);
  if (statuses) q = q.in("status", statuses);
  if (type) q = q.eq("type", type);
  if (from) q = q.gte("created_at", from);
  const res = await q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (res.error) {
    if (!isMissingColumn(res.error)) return { rows: [], total: 0, migrationPending: false, error: res.error.message };
    return f.payment === "cash" ? null : { rows: [], total: 0, migrationPending: false, error: null };
  }
  const raw = (res.data ?? []) as unknown as Record<string, unknown>[];
  const ids = [...new Set(raw.flatMap((r) => [r.customer_id, r.rider_id]).filter((v): v is string => typeof v === "string"))];
  const { data: users } = ids.length ? await db.from("users").select("id, first_name, last_name, phone_number").in("id", ids) : { data: [] };
  const byId = new Map(((users ?? []) as { id: string; first_name?: unknown; last_name?: unknown; phone_number?: unknown }[]).map((u) => [u.id, u]));
  const rows = raw.map((r) => {
    const c = byId.get(String(r.customer_id));
    const rd = byId.get(String(r.rider_id));
    return toOrderRow({ ...r, customer_name: personName(c), customer_phone: c?.phone_number, rider_name: personName(rd) });
  });
  return { rows, total: res.count ?? rows.length, migrationPending: false, error: null };
}

/** One page of the ranked order search; falls back to the plain list while the RPC is missing. */
export async function searchOrders(f: OrderFilters, offset: number, limit: number): Promise<OrdersPage> {
  const db = await createAdminClient();
  if (f.payment) {
    const filtered = await searchByPayment(db, f, offset, limit);
    if (filtered) return filtered;
  }
  const { data, error } = await db.rpc("admin_search_orders", {
    ...searchArgs(f),
    p_limit: Math.min(Math.max(1, limit), 200),
    p_offset: Math.max(0, offset),
  });
  if (!error) {
    const list = (data ?? []) as Record<string, unknown>[];
    const total = list.length ? Number(list[0].total_count) || list.length : 0;
    return { rows: await withPaymentColumns(db, list.map(toOrderRow)), total, migrationPending: false, error: null };
  }
  if (!isMissingFunction(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  // Fallback: the current simple list (status tab and service only; no search or attention).
  let q = db.from("orders").select(FALLBACK_COLUMNS, { count: "exact" });
  const { p_statuses: statuses, p_type: type } = searchArgs(f);
  if (statuses) q = q.in("status", statuses);
  if (type) q = q.eq("type", type);
  const res = await q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = await withPaymentColumns(db, ((res.data ?? []) as Record<string, unknown>[]).map(toOrderRow));
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}

/** Stat-card numbers, or null while admin_order_counts is missing (or fails). */
export async function getOrderCounts(): Promise<OrderCounts | null> {
  const db = await createAdminClient();
  const { data, error } = await db.rpc("admin_order_counts");
  if (error) return null;
  return toOrderCounts(data);
}
