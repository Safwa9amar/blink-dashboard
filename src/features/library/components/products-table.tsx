"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  Badge,
  Button,
  SearchBox,
  Skeleton,
  DataTable,
  FilterPills,
  DashIcon,
  fInput,
  btnPrimary,
  type Column,
} from "@/components/ui";
import {
  LIBRARY_STATUS,
  LIBRARY_STATUS_KEYS,
  LIBRARY_SOURCE,
  LIBRARY_SOURCE_KEYS,
  pickLang,
  type LibraryCategory,
  type LibraryProduct,
  type LibraryStatus,
  type TFn,
} from "../data";
import {
  deleteLibraryProduct,
  deleteLibraryProducts,
  searchLibraryProducts,
} from "@/app/d/library/action";
import {
  LIBRARY_PAGE_SIZE,
  hasActiveFilters,
  libraryFiltersKey,
  libraryFiltersToQuery,
  type LibraryFilters,
} from "../search";
import { ProductCell } from "./product-cell";
import { ImportMenu } from "./import-menu";

const checkboxClass =
  "w-4 h-4 rounded border-border accent-primary cursor-pointer align-middle";

export function ProductsTable({
  t,
  categories,
  initialFilters,
  initialItems,
  initialTotal,
}: {
  t: TFn;
  categories: LibraryCategory[];
  initialFilters: LibraryFilters;
  initialItems: LibraryProduct[];
  initialTotal: number;
}) {
  const locale = useLocale();
  const [, startTransition] = useTransition();
  const [filters, setFilters] = useState<LibraryFilters>(initialFilters);
  const [qInput, setQInput] = useState(initialFilters.q);
  const [items, setItems] = useState<LibraryProduct[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState<"first" | "more" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Bumped for every new query so responses for an outdated query are ignored.
  const reqId = useRef(0);
  const fetchingMore = useRef(false);
  const mounted = useRef(false);

  const filtersKey = libraryFiltersKey(filters);

  // Debounce the search box into the q filter (~300ms).
  useEffect(() => {
    const next = qInput.trim();
    if (next === filters.q) return;
    const h = setTimeout(() => setFilters((f) => ({ ...f, q: next })), 300);
    return () => clearTimeout(h);
  }, [qInput, filters.q]);

  // Filters changed: sync the URL (no scroll jump / no server re-render) and
  // restart from page 1. The first render already has page 1 from the server.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const qs = libraryFiltersToQuery(filters);
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (qs ? `?${qs}` : ""),
    );

    const id = ++reqId.current;
    fetchingMore.current = false;
    setLoading("first");
    setError(null);
    setItems([]);
    setSelected(new Set());
    searchLibraryProducts({
      ...filters,
      offset: 0,
      limit: LIBRARY_PAGE_SIZE,
    }).then((res) => {
      if (id !== reqId.current) return; // stale
      setLoading(null);
      if (res.error) {
        setError(res.error);
        setTotal(0);
      } else {
        setItems(res.items);
        setTotal(res.total);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  const loadMore = useCallback(() => {
    if (fetchingMore.current || loading || items.length >= total) return;
    fetchingMore.current = true;
    const id = reqId.current;
    setLoading("more");
    searchLibraryProducts({
      ...filters,
      offset: items.length,
      limit: LIBRARY_PAGE_SIZE,
    }).then((res) => {
      if (id !== reqId.current) return; // stale: filters changed meanwhile
      fetchingMore.current = false;
      setLoading(null);
      if (res.error) {
        setError(res.error);
        return;
      }
      // De-dupe by id in case a concurrent mutation shifted the window.
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...res.items.filter((p) => !seen.has(p.id))];
      });
      setTotal(res.total);
    });
  }, [filters, items.length, total, loading]);

  // Infinite scroll: fetch the next page when the sentinel nears the viewport.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || error || items.length >= total) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, items.length, total, error]);

  const patchFilters = (patch: Partial<LibraryFilters>) =>
    setFilters((f) => ({ ...f, ...patch }));

  // Products reference a category by its English name (name.en); resolve that key
  // to the active locale for display.
  const categoryLabel = (key: string) => {
    const c = categories.find((cat) => cat.name.en === key);
    return c ? pickLang(c.name, locale) : key;
  };

  // After a delete, drop the rows locally: the server list shrank by the same
  // amount, so the next offset (items.length) stays aligned.
  const dropRows = (ids: string[]) => {
    const gone = new Set(ids);
    setItems((prev) => prev.filter((p) => !gone.has(p.id)));
    setTotal((n) => Math.max(0, n - ids.length));
    setSelected((prev) => new Set([...prev].filter((id) => !gone.has(id))));
  };

  const remove = (id: string) => {
    if (!confirm(t("confirm.delete_product"))) return;
    startTransition(() => {
      void deleteLibraryProduct(id).then((res) => {
        if (!res.error) dropRows([id]);
      });
    });
  };

  const toggleOne = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const bulkDelete = () => {
    const ids = [...selected];
    if (
      !ids.length ||
      !confirm(t("confirm.delete_products", { count: ids.length }))
    )
      return;
    startTransition(() => {
      void deleteLibraryProducts(ids).then((res) => {
        if (!res.error) dropRows(ids);
      });
    });
  };

  const filterOptions: [string, string][] = [
    ["all", t("all")],
    ...LIBRARY_STATUS_KEYS.map(
      (k) => [k, t("status." + k)] as [string, string],
    ),
  ];

  const rows = items;
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someSelected = rows.some((r) => selected.has(r.id));
  const toggleAll = (on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      rows.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
      return next;
    });

  const columns: Column<LibraryProduct>[] = [
    {
      key: "select",
      label: "",
      sortable: false,
      className: "w-[1%]",
      header: (
        <input
          type="checkbox"
          ref={(el) => {
            if (el) el.indeterminate = someSelected && !allSelected;
          }}
          checked={allSelected}
          onChange={(e) => toggleAll(e.target.checked)}
          aria-label={t("select_all")}
          className={checkboxClass}
        />
      ),
      render: (r) => (
        <input
          type="checkbox"
          checked={selected.has(r.id)}
          onChange={(e) => toggleOne(r.id, e.target.checked)}
          aria-label={t("select_row")}
          className={checkboxClass}
        />
      ),
    },
    {
      key: "name",
      label: t("col.product"),
      render: (r) => (
        <ProductCell
          name={pickLang(r.name, locale)}
          sub={r.brand}
          image={r.photos[0]}
        />
      ),
    },
    {
      key: "category",
      label: t("col.category"),
      render: (r) => (
        <Badge variant="primary">{categoryLabel(r.category) || "—"}</Badge>
      ),
    },
    {
      key: "unit",
      label: t("col.unit"),
      render: (r) => (
        <span className="inline-flex items-center gap-1.5">
          {r.unit}
          {r.soldBy === "weight" && (
            <Badge variant="info">{t("sold_by.badge")}</Badge>
          )}
        </span>
      ),
    },
    {
      key: "barcode",
      label: t("col.barcode"),
      render: (r) => (
        <span className="font-mono text-xs text-subtext">
          {r.barcode || "—"}
        </span>
      ),
    },
    {
      key: "storeCount",
      label: t("col.stores"),
      render: (r) => r.storeCount.toLocaleString(),
      tdClass: "tabular-nums",
    },
    {
      key: "source",
      label: t("col.source"),
      render: (r) => (
        <Badge variant={LIBRARY_SOURCE[r.source] ?? "default"}>
          {(LIBRARY_SOURCE_KEYS as readonly string[]).includes(r.source)
            ? t("source." + r.source)
            : r.source}
        </Badge>
      ),
    },
    {
      key: "status",
      label: t("col.status"),
      render: (r) => (
        <Badge variant={LIBRARY_STATUS[r.status]}>
          {t("status." + r.status)}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: t("col.actions"),
      sortable: false,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.photos.length > 0 && (
            <Link
              href={`/library/studio?product=${r.id}`}
              aria-label={t("studio.edit_in_studio")}
              title={t("studio.edit_in_studio")}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-subtext hover:text-primary hover:bg-soft-pink transition-colors cursor-pointer"
            >
              <DashIcon name="sparkles" className="w-4 h-4" />
            </Link>
          )}
          <Link
            href={`/library/products/${r.id}`}
            aria-label={t("edit")}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-subtext hover:text-text hover:bg-card-hover transition-colors cursor-pointer"
          >
            <DashIcon name="pencil" className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => remove(r.id)}
            aria-label={t("delete")}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-subtext hover:text-danger hover:bg-danger-light transition-colors cursor-pointer"
          >
            <DashIcon name="trash" className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const filtered = hasActiveFilters(filters);
  const hasMore = items.length < total;

  const skeletonRows = (n: number) =>
    Array.from({ length: n }, (_, i) => (
      <div
        key={i}
        className="flex items-center gap-4 px-4 h-14 border-t border-border first:border-t-0"
      >
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-9 w-9 rounded-lg" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3 w-1/5" />
        </div>
        <Skeleton className="h-5 w-20 hidden sm:block" />
        <Skeleton className="h-4 w-16 hidden md:block" />
        <Skeleton className="h-5 w-16" />
      </div>
    ));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-[18px]">
        <SearchBox
          placeholder={t("search_products")}
          value={qInput}
          onChange={setQInput}
        />
        <select
          className={fInput + " max-w-48"}
          value={filters.category}
          onChange={(e) => patchFilters({ category: e.target.value })}
          aria-label={t("col.category")}
        >
          <option value="">{t("all_categories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name.en}>
              {pickLang(c.name, locale)}
            </option>
          ))}
        </select>
        <select
          className={fInput + " max-w-40"}
          value={filters.source}
          onChange={(e) => patchFilters({ source: e.target.value })}
          aria-label={t("col.source")}
        >
          <option value="">{t("all_sources")}</option>
          {LIBRARY_SOURCE_KEYS.map((k) => (
            <option key={k} value={k}>
              {t("source." + k)}
            </option>
          ))}
        </select>
        <select
          className={fInput + " max-w-40"}
          value={filters.soldBy}
          onChange={(e) =>
            patchFilters({ soldBy: e.target.value as LibraryFilters["soldBy"] })
          }
          aria-label={t("sold_by_filter")}
        >
          <option value="">{t("all_sold_by")}</option>
          <option value="unit">{t("sold_by.unit")}</option>
          <option value="weight">{t("sold_by.weight")}</option>
        </select>
        <ImportMenu t={t} kind="products" className="ms-auto" />
        <Link href="/library/products/new" className={btnPrimary}>
          <DashIcon name="plus" className="w-4 h-4" />
          {t("new_product")}
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          options={filterOptions}
          value={filters.status || "all"}
          onChange={(v) =>
            patchFilters({ status: v === "all" ? "" : (v as LibraryStatus) })
          }
        />
        <span
          className="text-[13px] text-subtext tabular-nums mb-3"
          aria-live="polite"
        >
          {loading === "first" ? (
            <Skeleton className="h-4 w-24" />
          ) : (
            t("results_count", { count: total.toLocaleString() })
          )}
        </span>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-3 rounded-xl border border-border bg-card px-4 py-2.5">
          <span className="text-sm font-semibold text-text">
            {t("selected_count", { count: selected.size })}
          </span>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="text-[13px] text-subtext hover:text-text transition-colors cursor-pointer"
          >
            {t("clear_selection")}
          </button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            icon="trash"
            className="ms-auto"
            onClick={bulkDelete}
          >
            {t("delete_selected")}
          </Button>
        </div>
      )}

      {loading === "first" ? (
        <div
          className="bg-card border border-border rounded-xl overflow-hidden"
          aria-busy="true"
        >
          {skeletonRows(10)}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          error={error && rows.length === 0 ? error : null}
          enablePagination={false}
          enableSorting={false}
          empty={t(filtered ? "empty.no_match" : "empty.products")}
        />
      )}

      {loading === "more" && (
        <div
          className="mt-2 bg-card border border-border rounded-xl overflow-hidden"
          aria-busy="true"
        >
          {skeletonRows(3)}
        </div>
      )}

      {error && rows.length > 0 && (
        <p className="mt-3 text-center text-[13px] text-danger">
          {t("load_failed")}
        </p>
      )}

      {hasMore && loading !== "first" && (
        <div ref={sentinelRef} className="flex justify-center py-4">
          {loading !== "more" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setError(null);
                loadMore();
              }}
            >
              {t("load_more")}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
