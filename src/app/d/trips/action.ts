"use server";

import { getStaffActor } from "@/lib/auth/staff";
import { EXPORT_MAX_ROWS } from "@/features/orders";
import type { TripFilters, TripRow } from "@/features/trips";
import { searchTrips, type TripsPage } from "./queries";

export async function searchTripsAction(filters: TripFilters, offset: number, limit: number): Promise<TripsPage> {
  if (!(await getStaffActor("/trips"))) return { rows: [], total: 0, migrationPending: false, error: "Not authorized" };
  return searchTrips(filters, Math.max(0, offset | 0), Math.min(Math.max(1, limit | 0), 100));
}

/** Every row of the filtered list (up to EXPORT_MAX_ROWS). */
export async function exportTripsAction(filters: TripFilters): Promise<{ rows: TripRow[]; truncated: boolean; error: string | null }> {
  if (!(await getStaffActor("/trips"))) return { rows: [], truncated: false, error: "Not authorized" };
  const rows: TripRow[] = [];
  const step = 200;
  for (let offset = 0; offset < EXPORT_MAX_ROWS; offset += step) {
    const page = await searchTrips(filters, offset, step);
    if (page.error) return { rows, truncated: false, error: page.error };
    rows.push(...page.rows);
    if (rows.length >= page.total || page.rows.length < step) return { rows, truncated: false, error: null };
  }
  return { rows, truncated: true, error: null };
}
