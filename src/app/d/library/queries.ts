import { createAdminClient } from "@/lib/supabase/admin";
import {
  aggregateLibraryRows,
  mapProductRow,
  LIBRARY_PAGE_SIZE,
  type LibraryAggregateRow,
  type LibraryAggregates,
  type LibraryFilters,
  type LibraryProduct,
  type LibraryProductRow,
} from "@/features/library";

// Server-only read helpers for the Blink Library. Supabase caps a response at 1,000
// rows, so nothing here may `select("*")` the whole table.

/** One page of ranked search results (public.search_library) + the total match count. */
export async function queryLibraryProducts(
  f: Partial<LibraryFilters>,
  offset: number,
  limit: number = LIBRARY_PAGE_SIZE,
): Promise<{ items: LibraryProduct[]; total: number; error: string | null }> {
  const supabase = await createAdminClient();
  const { data, error } = await supabase.rpc("search_library", {
    p_q: f.q?.trim() || "",
    p_category: f.category || null,
    p_status: f.status || null, // null = any status (staff see drafts/archived)
    p_sold_by: f.soldBy || null,
    p_source: f.source || null,
    p_limit: Math.min(Math.max(1, limit), 200),
    p_offset: Math.max(0, offset),
  });
  if (error) return { items: [], total: 0, error: error.message };

  const hits = (data ?? []) as { id: string; total: number | string }[];
  if (!hits.length) return { items: [], total: 0, error: null };
  const total = Number(hits[0].total);

  const { data: rows, error: rowsError } = await supabase
    .from("library_products")
    .select("*")
    .in(
      "id",
      hits.map((h) => h.id),
    );
  if (rowsError) return { items: [], total, error: rowsError.message };

  const byId = new Map((rows as LibraryProductRow[]).map((r) => [r.id, r]));
  const items = hits.flatMap((h) => {
    const r = byId.get(h.id);
    return r ? [mapProductRow(r)] : [];
  });
  return { items, total, error: null };
}

const AGG_PAGE = 1000;

/** Totals / published / stock / per-category counts across the WHOLE table, read in
 *  parallel 1,000-row slices of three narrow columns so the 1,000-row cap never truncates. */
export async function getLibraryAggregates(): Promise<LibraryAggregates> {
  const supabase = await createAdminClient();
  const { count } = await supabase
    .from("library_products")
    .select("id", { count: "exact", head: true });
  const pages = Math.ceil((count ?? 0) / AGG_PAGE);
  const slices = await Promise.all(
    Array.from({ length: pages }, (_, i) =>
      supabase
        .from("library_products")
        .select("category,status,store_count")
        .order("id", { ascending: true })
        .range(i * AGG_PAGE, (i + 1) * AGG_PAGE - 1),
    ),
  );
  const rows = slices.flatMap((s) => (s.data ?? []) as LibraryAggregateRow[]);
  return aggregateLibraryRows(rows);
}
