import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingFunction } from "@/features/orders";
import { toTripRow, tripSearchArgs, type TripFilters, type TripRow } from "@/features/trips";

export interface TripsPage {
  rows: TripRow[];
  total: number;
  /** admin_search_trips is not in the database yet: the plain list below was used. */
  migrationPending: boolean;
  error: string | null;
}

const FALLBACK_COLUMNS = "id, display_id, pickup_label, dropoff_label, status, distance_km, net_payout, created_at";

/** One page of the trip search; falls back to the plain list while the RPC is missing. */
export async function searchTrips(f: TripFilters, offset: number, limit: number): Promise<TripsPage> {
  const db = await createAdminClient();
  const { data, error } = await db.rpc("admin_search_trips", {
    ...tripSearchArgs(f),
    p_limit: Math.min(Math.max(1, limit), 200),
    p_offset: Math.max(0, offset),
  });
  if (!error) {
    const list = (data ?? []) as Record<string, unknown>[];
    const total = list.length ? Number(list[0].total_count) || list.length : 0;
    return { rows: list.map(toTripRow), total, migrationPending: false, error: null };
  }
  if (!isMissingFunction(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  let q = db.from("trips").select(FALLBACK_COLUMNS, { count: "exact" });
  const { p_statuses: statuses } = tripSearchArgs(f);
  if (statuses) q = q.in("status", statuses);
  const res = await q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = ((res.data ?? []) as Record<string, unknown>[]).map(toTripRow);
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}
