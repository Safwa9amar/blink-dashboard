"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, Card, DashIcon, DataTable, EmptyState, FilterPills, PageHeader, type Column } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { downloadText, useDebounced, useInfiniteList, useUrlQuery } from "@/features/orders";
import { relativeTime } from "@/features/overview/components/format";
import { statusVariant } from "@/features/riders";
import { ORDER_RANGES, type OrderRange } from "@/features/orders";
import { TRIPS_PAGE_SIZE, TRIP_TABS, tripFiltersToQuery, tripsToCsv, type TripFilters, type TripRow, type TripTab } from "@/features/trips";
import type { TripsPage } from "./queries";
import { exportTripsAction, searchTripsAction } from "./action";

export default function TripsClient({ initialFilters, initialPage }: { initialFilters: TripFilters; initialPage: TripsPage }) {
  const t = useTranslations("trips");
  const to = useTranslations("orders");
  const tc = useTranslations("common");
  const locale = useLocale();

  const [filters, setFilters] = useState(initialFilters);
  const [notice, setNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);

  const q = useDebounced(filters.q);
  const applied = useMemo<TripFilters>(() => ({ ...filters, q }), [filters, q]);
  const key = tripFiltersToQuery(applied);
  useUrlQuery(key);

  const list = useInfiniteList<TripRow>({
    sentinel,
    initial: initialPage,
    filtersKey: key,
    pageSize: TRIPS_PAGE_SIZE,
    fetchPage: (offset) => searchTripsAction(applied, offset, TRIPS_PAGE_SIZE),
  });
  const { rows, total } = list;

  const statusLabel = (v: string) => (t.has(`statuses.${v}` as never) ? t(`statuses.${v}` as never) : v.replace(/_/g, " "));
  const da = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 2 })} ${tc("da")}`;

  const exportAll = async () => {
    setExporting(true);
    setNotice(null);
    const res = await exportTripsAction(applied);
    setExporting(false);
    if (res.error) return setNotice(t("list.export_failed", { error: res.error }));
    downloadText(
      `trips-${new Date().toISOString().slice(0, 10)}.csv`,
      tripsToCsv(res.rows, {
        headers: { id: t("id"), pickup: t("pickup"), dropoff: t("dropoff"), status: t("status"), distance: t("list.csv_distance"), payout: t("payout"), created: tc("created") },
        status: statusLabel,
      }),
    );
    if (res.truncated) setNotice(t("list.export_truncated", { n: res.rows.length }));
  };

  const columns: Column<TripRow>[] = [
    { key: "displayId", label: t("id"), render: (r) => <span className="font-mono font-medium text-primary">{r.displayId || r.id.slice(0, 6).toUpperCase()}</span> },
    { key: "pickup", label: t("pickup"), className: "max-w-[200px] truncate" },
    { key: "dropoff", label: t("dropoff"), className: "max-w-[200px] truncate" },
    { key: "status", label: t("status"), render: (r) => <Badge variant={statusVariant(r.status)}>{statusLabel(r.status)}</Badge> },
    { key: "distanceKm", label: t("distance"), render: (r) => (r.distanceKm !== null ? t("detail.km", { n: r.distanceKm }) : "—") },
    { key: "payout", label: t("payout"), render: (r) => <span className="font-mono font-medium tabular-nums">{r.payout !== null ? da(r.payout) : "—"}</span> },
    { key: "createdAt", label: tc("created"), render: (r) => <span className="text-subtext">{r.createdAt ? relativeTime(r.createdAt, locale) : "—"}</span> },
  ];

  const tabOptions = TRIP_TABS.map((tab) => [tab, tab === "all" ? t("list.tabs.all") : statusLabel(tab)] as [TripTab, string]);

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button variant="secondary" icon="download" loading={exporting} onClick={() => void exportAll()}>
            {t("list.export")}
          </Button>
        }
      />
      {list.migrationPending && (
        <div role="status" className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning">
          {t("list.migration")}
        </div>
      )}
      <FilterPills options={tabOptions} value={filters.tab} onChange={(tab) => setFilters((f) => ({ ...f, tab }))} />
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="flex h-[34px] min-w-0 flex-1 basis-60 items-center gap-2.5 rounded-lg border border-border bg-card px-3 sm:max-w-sm">
          <DashIcon name="search" className="h-4 w-4 shrink-0 text-subtext" />
          <input
            type="search"
            aria-label={t("list.search_label")}
            placeholder={t("list.search_placeholder")}
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            className="w-full border-none bg-transparent text-[13px] text-text outline-none placeholder:text-subtext"
          />
        </div>
        <select aria-label={to("list.range_label")} className={`${fInput} !w-auto`} value={filters.range} onChange={(e) => setFilters((f) => ({ ...f, range: e.target.value as OrderRange }))}>
          {ORDER_RANGES.map((r) => (
            <option key={r} value={r}>
              {to(`list.range.${r}`)}
            </option>
          ))}
        </select>
      </div>
      {notice && (
        <p role="status" className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-warning">
          {notice}
        </p>
      )}

      {list.loading === "first" && rows.length === 0 ? (
        <Card>
          <p role="status" className="py-10 text-center text-sm text-subtext">
            {t("list.loading")}
          </p>
        </Card>
      ) : list.error && rows.length === 0 ? (
        <Card>
          <p role="alert" className="py-6 text-center text-sm text-danger">
            {t("list.load_error", { error: list.error })}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={<DashIcon name="map" className="h-10 w-10" />} title={t("empty")} />
      ) : (
        <>
          <div className={list.loading === "first" ? "opacity-60" : undefined} aria-busy={list.loading === "first"}>
            <DataTable columns={columns} data={rows} enablePagination={false} enableSorting={false} rowHref={(r) => `/trips/${r.id}`} emptyMessage={t("empty")} />
          </div>
          <div ref={setSentinel} className="py-4 text-center text-xs text-subtext" role="status">
            {list.error ? (
              <span className="text-danger">{t("list.load_error", { error: list.error })}</span>
            ) : list.loading === "more" ? (
              t("list.loading_more")
            ) : (
              t("list.showing", { shown: rows.length, total })
            )}
          </div>
        </>
      )}
    </div>
  );
}
