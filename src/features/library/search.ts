import type { LibraryStatus, SoldBy } from "./types";

// Pure helpers for the server-paginated Products list: URL <-> filter parsing and
// the aggregate counters shown in the header. Kept free of React / Next imports so
// they are unit-testable.

export const LIBRARY_PAGE_SIZE = 50;

export interface LibraryFilters {
  q: string;
  category: string; // "" = any
  status: LibraryStatus | ""; // "" = any
  source: string; // "" = any
  soldBy: SoldBy | ""; // "" = any
}

export const EMPTY_FILTERS: LibraryFilters = {
  q: "",
  category: "",
  status: "",
  source: "",
  soldBy: "",
};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function first(p: Params, key: string): string {
  if (p instanceof URLSearchParams) return p.get(key) ?? "";
  const v = p[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Parse URL search params (page searchParams or URLSearchParams) into filters. */
export function parseLibraryFilters(p: Params): LibraryFilters {
  const status = first(p, "status");
  const soldBy = first(p, "sold_by");
  return {
    q: first(p, "q").trim(),
    category: first(p, "category"),
    status:
      status === "published" || status === "draft" || status === "archived"
        ? status
        : "",
    source: first(p, "source"),
    soldBy: soldBy === "unit" || soldBy === "weight" ? soldBy : "",
  };
}

/** Serialize filters to a query string (no leading "?"); empty filters are omitted. */
export function libraryFiltersToQuery(f: LibraryFilters): string {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.category) sp.set("category", f.category);
  if (f.status) sp.set("status", f.status);
  if (f.source) sp.set("source", f.source);
  if (f.soldBy) sp.set("sold_by", f.soldBy);
  return sp.toString();
}

export function libraryFiltersKey(f: LibraryFilters): string {
  return libraryFiltersToQuery(f);
}

export function hasActiveFilters(f: LibraryFilters): boolean {
  return libraryFiltersToQuery(f) !== "";
}

// ─── Aggregates ──────────────────────────────────────────────────────────────
export interface LibraryAggregateRow {
  category: string | null;
  status: string | null;
  store_count: number | null;
}

export interface LibraryAggregates {
  total: number;
  published: number;
  stockedByStores: number;
  byCategory: Record<string, number>;
}

export function aggregateLibraryRows(
  rows: LibraryAggregateRow[],
): LibraryAggregates {
  const agg: LibraryAggregates = {
    total: 0,
    published: 0,
    stockedByStores: 0,
    byCategory: {},
  };
  for (const r of rows) {
    agg.total += 1;
    if (r.status === "published") agg.published += 1;
    agg.stockedByStores += r.store_count ?? 0;
    const c = r.category ?? "";
    agg.byCategory[c] = (agg.byCategory[c] ?? 0) + 1;
  }
  return agg;
}
