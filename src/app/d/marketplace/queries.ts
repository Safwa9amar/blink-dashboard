import { createAdminClient } from "@/lib/supabase/admin";
import {
  MARKETPLACE_PAGE_SIZE,
  isMissingRpc,
  likeTerm,
  mapProductFallback,
  mapProductRow,
  mapStoreFallback,
  mapStoreRow,
  mapStoreSummary,
  toStoreStatus,
  type ProductFilters,
  type ProductRow,
  type StoreFilters,
  type StoreReviewState,
  type StoreRow,
  type StoreSummary,
} from "@/features/marketplace";

// Server-only reads for the Marketplace. The analytics migration's functions
// (admin_search_stores / admin_store_summary / admin_search_products) do the heavy
// lifting; when they are not applied yet (PGRST202 / 42883) every reader falls
// back to a plain, smaller query and reports `migrationPending` so the page shows
// its notice instead of an error.

export interface Page<T> {
  rows: T[];
  total: number;
  migrationPending: boolean;
  error: string | null;
}

const clampLimit = (n: number) => Math.min(Math.max(1, Math.floor(n) || MARKETPLACE_PAGE_SIZE), 200);
const clampOffset = (n: number) => Math.max(0, Math.floor(n) || 0);

export async function queryStores(f: StoreFilters, offset: number, limit = MARKETPLACE_PAGE_SIZE): Promise<Page<StoreRow>> {
  const supabase = await createAdminClient();
  const lim = clampLimit(limit);
  const off = clampOffset(offset);
  const { data, error } = await supabase.rpc("admin_search_stores", {
    p_q: f.q,
    p_filter: f.filter,
    p_limit: lim,
    p_offset: off,
  });
  if (!error) {
    const raw = (data ?? []) as Record<string, unknown>[];
    return {
      rows: raw.map(mapStoreRow),
      total: raw.length ? Number(raw[0].total_count) || raw.length : 0,
      migrationPending: false,
      error: null,
    };
  }
  if (!isMissingRpc(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  let q = supabase
    .from("stores")
    .select("id,name,city,wilaya,logo,image,rating,status,is_open,visibility,category_slugs,users:owner_id(first_name,last_name,phone_number)", {
      count: "exact",
    });
  const term = likeTerm(f.q);
  if (term) q = q.or(`name.ilike.%${term}%,city.ilike.%${term}%`);
  if (f.filter === "open") q = q.eq("status", "active").eq("is_open", true);
  if (f.filter === "private") q = q.eq("visibility", "private");
  const res = await q.order("created_at", { ascending: false }).range(off, off + lim - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = ((res.data ?? []) as Record<string, unknown>[]).map(mapStoreFallback);
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}

export async function queryProducts(
  f: ProductFilters,
  offset: number,
  limit = MARKETPLACE_PAGE_SIZE
): Promise<Page<ProductRow>> {
  const supabase = await createAdminClient();
  const lim = clampLimit(limit);
  const off = clampOffset(offset);
  const { data, error } = await supabase.rpc("admin_search_products", {
    p_q: f.q,
    p_store: f.store || null,
    p_filter: f.filter,
    p_limit: lim,
    p_offset: off,
  });
  if (!error) {
    const raw = (data ?? []) as Record<string, unknown>[];
    return {
      rows: raw.map(mapProductRow),
      total: raw.length ? Number(raw[0].total_count) || raw.length : 0,
      migrationPending: false,
      error: null,
    };
  }
  if (!isMissingRpc(error)) return { rows: [], total: 0, migrationPending: false, error: error.message };

  let q = supabase
    .from("store_products")
    .select("id,title,image,store_id,price,blink_price,stock,sold_by,review_status,stores(name)", { count: "exact" });
  const term = likeTerm(f.q);
  if (term) q = q.or(`title.ilike.%${term}%,brand.ilike.%${term}%,barcode.ilike.%${term}%`);
  if (f.store) q = q.eq("store_id", f.store);
  if (f.filter === "out_of_stock") q = q.lte("stock", 0);
  if (f.filter === "pending") q = q.eq("review_status", "pending");
  const res = await q.order("created_at", { ascending: false }).range(off, off + lim - 1);
  if (res.error) return { rows: [], total: 0, migrationPending: true, error: res.error.message };
  const rows = ((res.data ?? []) as Record<string, unknown>[]).map(mapProductFallback);
  return { rows, total: res.count ?? rows.length, migrationPending: true, error: null };
}

/** The decision state (status, note, updated_at) read straight from `stores`. */
export async function getStoreReviewState(id: string): Promise<StoreReviewState | null> {
  const supabase = await createAdminClient();
  const { data } = await supabase.from("stores").select("status,review_note,updated_at").eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  return {
    status: toStoreStatus(r.status),
    reviewNote: typeof r.review_note === "string" ? r.review_note : null,
    updatedAt: typeof r.updated_at === "string" ? r.updated_at : null,
  };
}

export async function getStoreSummary(
  id: string,
  fallback: StoreRow | null
): Promise<{ summary: StoreSummary | null; migrationPending: boolean }> {
  const supabase = await createAdminClient();
  const { data, error } = await supabase.rpc("admin_store_summary", { p_store: id });
  if (!error && data && typeof data === "object") {
    return { summary: mapStoreSummary(data as Record<string, unknown>), migrationPending: false };
  }
  if (error && !isMissingRpc(error)) return { summary: null, migrationPending: false };
  // Fallback: what we already know + live counts.
  if (!fallback) return { summary: null, migrationPending: true };
  const [products, out] = await Promise.all([
    supabase.from("store_products").select("id", { count: "exact", head: true }).eq("store_id", id),
    supabase.from("store_products").select("id", { count: "exact", head: true }).eq("store_id", id).lte("stock", 0),
  ]);
  return {
    summary: {
      ...fallback,
      products: products.count ?? null,
      outOfStock: out.count ?? null,
      commissionOwed: null,
      medianPrepMin: null,
    },
    migrationPending: true,
  };
}

export async function getMarketplaceCounts(): Promise<{ stores: number; products: number; categories: number }> {
  const supabase = await createAdminClient();
  const head = (t: string) => supabase.from(t).select("id", { count: "exact", head: true });
  const [s, p, c] = await Promise.all([head("stores"), head("store_products"), head("marketplace_categories")]);
  return { stores: s.count ?? 0, products: p.count ?? 0, categories: c.count ?? 0 };
}
