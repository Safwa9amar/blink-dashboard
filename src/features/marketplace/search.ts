// Pure helpers for the Marketplace lists: URL <-> filter parsing, the missing-RPC
// check used to degrade when the analytics migration is not applied yet, and the
// small "who may do what" rules. No React / Next imports so they are unit-testable.

export const MARKETPLACE_PAGE_SIZE = 40;

export const STORE_FILTERS = ["all", "open", "low_stock", "no_orders", "private"] as const;
export type StoreFilter = (typeof STORE_FILTERS)[number];

export const PRODUCT_FILTERS = ["all", "out_of_stock", "pending"] as const;
export type ProductFilter = (typeof PRODUCT_FILTERS)[number];

export interface StoreFilters {
  q: string;
  filter: StoreFilter;
}
export interface ProductFilters {
  q: string;
  filter: ProductFilter;
  /** One store's products only (uuid), "" = every store. */
  store: string;
}

export const EMPTY_STORE_FILTERS: StoreFilters = { q: "", filter: "all" };
export const EMPTY_PRODUCT_FILTERS: ProductFilters = { q: "", filter: "all", store: "" };

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function first(p: Params, key: string): string {
  if (p instanceof URLSearchParams) return p.get(key) ?? "";
  const v = p[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

/** Search text is capped so a pasted blob never reaches the database. */
export function cleanQuery(q: unknown): string {
  return typeof q === "string" ? q.trim().slice(0, 80) : "";
}

export function parseStoreFilters(p: Params): StoreFilters {
  const f = first(p, "filter");
  return {
    q: cleanQuery(first(p, "q")),
    filter: (STORE_FILTERS as readonly string[]).includes(f) ? (f as StoreFilter) : "all",
  };
}

export function parseProductFilters(p: Params): ProductFilters {
  const f = first(p, "filter");
  const store = first(p, "store");
  return {
    q: cleanQuery(first(p, "q")),
    filter: (PRODUCT_FILTERS as readonly string[]).includes(f) ? (f as ProductFilter) : "all",
    store: isUuid(store) ? store : "",
  };
}

/** Query string without the leading "?"; defaults are omitted. */
type AnyFilters = { q?: string; filter?: string; store?: string };

export function filtersToQuery(f: AnyFilters): string {
  const sp = new URLSearchParams();
  if (f.q?.trim()) sp.set("q", f.q.trim());
  if (f.filter && f.filter !== "all") sp.set("filter", f.filter);
  if (f.store) sp.set("store", f.store);
  return sp.toString();
}

export const filtersKey = (f: object): string => JSON.stringify(f);

export const hasActiveFilters = (f: AnyFilters): boolean =>
  !!f.q?.trim() || (!!f.filter && f.filter !== "all") || !!f.store;

/** PostgREST: the RPC is not in the schema cache (migration not applied yet). */
export function isMissingRpc(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code === "PGRST202" || e.code === "42883") return true;
  return /could not find the function|function .* does not exist/i.test(e.message ?? "");
}

/** Escapes % _ \ and PostgREST list separators so a search term is matched literally. */
export function likeTerm(q: string): string {
  return cleanQuery(q).replace(/[\\%_]/g, (c) => "\\" + c).replace(/[,()]/g, " ");
}

// ─── Permissions ─────────────────────────────────────────────────────

/** blink-server PATCH /merchant/admin/stores/{id}/status (admin-review.ts storeStaff). */
export const STORE_VISIBILITY_ROLES = ["ops_admin", "hr_admin", "super_admin"] as const;
/** Marketplace categories are commerce content. */
export const CATEGORY_ROLES = ["commerce_admin", "super_admin"] as const;

const inList = (list: readonly string[], role: string | null | undefined) => !!role && list.includes(role);
export const canChangeStoreVisibility = (role: string | null | undefined) => inList(STORE_VISIBILITY_ROLES, role);
export const canManageCategories = (role: string | null | undefined) => inList(CATEGORY_ROLES, role);
