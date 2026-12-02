import { createAdminClient } from "@/lib/supabase/admin";
import {
  isMissingFunction,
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

/** One page of the ranked order search; falls back to the plain list while the RPC is missing. */
export async function searchOrders(f: OrderFilters, offset: number, limit: number): Promise<OrdersPage> {
  const db = await createAdminClient();
  const { data, error } = await db.rpc("admin_search_orders", {
    ...searchArgs(f),
    p_limit: Math.min(Math.max(1, limit), 200),
    p_offset: Math.max(0, offset),
  });
  if (!error) {
    const list = (data ?? []) as Record<string, unknown>[];
    const total = list.length ? Number(list[0].total_count) || list.length : 0;
    return { rows: list.map(toOrderRow), total, migrationPending: false, error: null };
  }
  if (!isMissingFunction(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  // Fallback: the current simple list (status tab and service only; no search or attention).
  let q = db.from("orders").select(FALLBACK_COLUMNS, { count: "exact" });
  const { p_statuses: statuses, p_type: type } = searchArgs(f);
  if (statuses) q = q.in("status", statuses);
  if (type) q = q.eq("type", type);
  const res = await q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = ((res.data ?? []) as Record<string, unknown>[]).map(toOrderRow);
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}

/** Stat-card numbers, or null while admin_order_counts is missing (or fails). */
export async function getOrderCounts(): Promise<OrderCounts | null> {
  const db = await createAdminClient();
  const { data, error } = await db.rpc("admin_order_counts");
  if (error) return null;
  return toOrderCounts(data);
}
