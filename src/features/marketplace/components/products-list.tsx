"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, DataTable, FilterPills, SearchBox, Skeleton, btnSecondary, type Column } from "@/components/ui";
import { exportProducts, searchProducts } from "@/app/d/marketplace/action";
import { PRODUCT_FILTERS, filtersToQuery, hasActiveFilters, type ProductFilter, type ProductFilters } from "../search";
import type { ProductRow } from "../rows";
import { downloadCsv } from "../csv";
import { formatCount, formatDa, initials } from "../format";
import { useDebounced, usePagedList, type PagedResult } from "../use-paged-list";
import { MigrationNotice } from "./migration-notice";

const fetchProducts = (f: ProductFilters, offset: number): Promise<PagedResult<ProductRow>> => searchProducts({ ...f, offset });

export function ProductsList({ initial, initialFilters }: { initial: PagedResult<ProductRow>; initialFilters: ProductFilters }) {
  const t = useTranslations("marketplace");
  const locale = useLocale();
  const [qInput, setQInput] = useState(initialFilters.q);
  const [filter, setFilter] = useState<ProductFilter>(initialFilters.filter);
  const [store, setStore] = useState(initialFilters.store);
  const q = useDebounced(qInput.trim());
  const filters: ProductFilters = { q, filter, store };
  const list = usePagedList<ProductFilters, ProductRow>({ initial, filters, fetchPage: fetchProducts });
  const { observe } = list;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  useEffect(() => {
    const qs = filtersToQuery(filters);
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filter, store]);

  const doExport = () => {
    setExporting(true);
    setExportError(false);
    void exportProducts(filters).then((res) => {
      setExporting(false);
      if ("file" in res && res.file) downloadCsv(res.file);
      else setExportError(true);
    });
  };

  const storeName = store ? list.rows.find((r) => r.storeId === store)?.storeName : null;

  const columns: Column<ProductRow>[] = [
    {
      key: "title",
      label: t("col.product"),
      sortable: false,
      render: (r) => (
        <span className="flex items-center gap-3 min-w-[180px]">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-soft-pink text-primary text-xs font-bold overflow-hidden shrink-0">
            {r.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.imageUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              initials(r.title)
            )}
          </span>
          <span className="font-semibold text-text truncate">{r.title}</span>
        </span>
      ),
    },
    {
      key: "storeName",
      label: t("col.store"),
      sortable: false,
      render: (r) => (
        <button type="button" onClick={() => setStore(r.storeId)} className="text-start text-primary hover:underline cursor-pointer">
          {r.storeName ?? "—"}
        </button>
      ),
    },
    { key: "price", label: t("col.price"), sortable: false, render: (r) => formatDa(r.price, locale) },
    { key: "blinkPrice", label: t("col.blink_price"), sortable: false, render: (r) => formatDa(r.blinkPrice, locale) },
    {
      key: "stock",
      label: t("col.stock"),
      sortable: false,
      render: (r) => (
        <span className={r.stock !== null && r.stock <= 0 ? "text-warning font-semibold" : ""}>
          {formatCount(r.stock, locale)}
          {r.soldBy === "weight" ? ` ${t("kg")}` : ""}
        </span>
      ),
    },
    {
      key: "reviewStatus",
      label: t("col.review"),
      sortable: false,
      render: (r) => (
        <Badge variant={r.reviewStatus === "approved" ? "success" : r.reviewStatus === "rejected" ? "danger" : "warning"}>
          {t(`review.${r.reviewStatus}` as never)}
        </Badge>
      ),
    },
  ];

  const pills = PRODUCT_FILTERS.map((f) => [f, t(`product_filter.${f}` as never)] as [ProductFilter, string]);

  return (
    <>
      {list.migrationPending && <MigrationNotice />}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <SearchBox placeholder={t("search_products")} value={qInput} onChange={setQInput} />
        {store && (
          <button
            type="button"
            onClick={() => setStore("")}
            className="inline-flex items-center gap-1.5 rounded-full bg-soft-pink text-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            {storeName ?? t("one_store")} ✕
          </button>
        )}
        <div className="ms-auto flex gap-2">
          <Link href="/merchant-pricing/products" className={btnSecondary}>
            {t("catalog_review")}
          </Link>
          <Button variant="secondary" size="sm" icon="download" onClick={doExport} disabled={exporting || list.total === 0}>
            {t("export_csv")}
          </Button>
        </div>
      </div>
      {exportError && <p className="text-[13px] text-danger mb-2">{t("errors.export")}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills options={pills} value={filter} onChange={setFilter} />
        <span className="text-[13px] text-subtext tabular-nums mb-4" aria-live="polite">
          {list.loading === "first" ? <Skeleton className="h-4 w-24" /> : t("results_count", { count: list.total.toLocaleString(locale) })}
        </span>
      </div>

      {list.loading === "first" ? (
        <div className="bg-card border border-border rounded-xl p-3 space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={list.rows}
          error={list.error ? t("errors.load", { detail: list.error }) : null}
          emptyMessage={hasActiveFilters(filters) ? t("empty.products_filtered") : t("empty.products")}
          enablePagination={false}
          enableSorting={false}
        />
      )}
      <div ref={observe} className="h-8 flex items-center justify-center text-xs text-subtext">
        {list.loading === "more" && t("loading_more")}
      </div>
    </>
  );
}
