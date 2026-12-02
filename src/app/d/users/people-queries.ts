import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingRpc } from "@/features/marketplace";
import {
  PEOPLE_EXPORT_MAX,
  PEOPLE_PAGE_SIZE,
  cleanQ,
  cleanWilaya,
  mapPersonFallback,
  mapPersonRow,
  peopleCsv,
  type PeopleFilters,
  type PeopleKind,
  type PersonRow,
} from "@/features/users";

// Server-only reads behind the customers / merchants / users lists. They use the
// service role (RLS would scope an admin to their own `users` row) and are called
// only from actions that already re-checked the caller's section access.

export interface PeoplePage {
  rows: PersonRow[];
  total: number;
  migrationPending: boolean;
  error: string | null;
}

const PROFILE_EMBED: Record<PeopleKind, string> = {
  customer: ", customer_profiles(customer_id)",
  merchant: ", merchant_profiles(merchant_id)",
  all: "",
};

export function sanitizeFilters(f: Partial<PeopleFilters> | undefined): PeopleFilters {
  return { q: cleanQ(f?.q), wilaya: cleanWilaya(f?.wilaya) };
}

export async function queryPeople(
  kind: PeopleKind,
  filters: PeopleFilters,
  offset: number,
  limit = PEOPLE_PAGE_SIZE
): Promise<PeoplePage> {
  const supabase = await createAdminClient();
  const lim = Math.min(Math.max(1, Math.floor(limit) || PEOPLE_PAGE_SIZE), 200);
  const off = Math.max(0, Math.floor(offset) || 0);

  const { data, error } = await supabase.rpc("admin_search_people", {
    p_q: filters.q,
    p_kind: kind,
    p_wilaya: filters.wilaya || null,
    p_limit: lim,
    p_offset: off,
  });
  if (!error) {
    const raw = (data ?? []) as Record<string, unknown>[];
    return {
      rows: raw.map(mapPersonRow),
      total: raw.length ? Number(raw[0].total_count) || raw.length : 0,
      migrationPending: false,
      error: null,
    };
  }
  if (!isMissingRpc(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  // Fallback: the same roster from `users`, with a simple name / phone / email match.
  let q = supabase
    .from("users")
    .select(
      `id, first_name, last_name, email, phone_number, role, staff_role, gender, wilaya, created_at${PROFILE_EMBED[kind]}`,
      { count: "exact" }
    );
  if (kind !== "all") q = q.eq("role", kind).is("staff_role", null);
  const term = filters.q.replace(/[\\%_]/g, (c) => "\\" + c).replace(/[,()]/g, " ");
  if (term) {
    q = q.or(
      ["first_name", "last_name", "email", "phone_number"].map((c) => `${c}.ilike.%${term}%`).join(",")
    );
  }
  if (filters.wilaya) q = q.eq("wilaya_code", filters.wilaya);
  const res = await q.order("created_at", { ascending: false }).order("id", { ascending: false }).range(off, off + lim - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = ((res.data ?? []) as unknown as Record<string, unknown>[]).map(mapPersonFallback);
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}

/** CSV of every row matching the filters (capped). */
export async function exportPeople(kind: PeopleKind, filters: PeopleFilters) {
  const rows: PersonRow[] = [];
  for (let offset = 0; offset < PEOPLE_EXPORT_MAX; offset += 200) {
    const page = await queryPeople(kind, filters, offset, 200);
    if (page.error) return { error: page.error };
    rows.push(...page.rows);
    if (rows.length >= page.total || !page.rows.length) break;
  }
  return { file: peopleCsv(kind, rows.slice(0, PEOPLE_EXPORT_MAX)) };
}

export async function countPeople(kind: "customer" | "merchant") {
  const supabase = await createAdminClient();
  const base = () =>
    supabase.from("users").select("id", { count: "exact", head: true }).eq("role", kind).is("staff_role", null);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [total, fresh, male, female] = await Promise.all([
    base(),
    base().gte("created_at", since),
    base().eq("gender", "male"),
    base().eq("gender", "female"),
  ]);
  return { total: total.count ?? 0, newCount: fresh.count ?? 0, male: male.count ?? 0, female: female.count ?? 0 };
}
