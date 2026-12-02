"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, DataTable, SearchBox, Skeleton, fInput, type Column } from "@/components/ui";
import { MigrationNotice, downloadCsv, useDebounced, usePagedList, type PagedResult } from "@/features/marketplace";
import { WILAYA_OPTIONS } from "@/features/pricing";
import { peopleFiltersToQuery, type PeopleFilters, type PersonRow } from "../people";

type ExportResult = { file: { name: string; body: string } } | { error: string };

/**
 * One list for customers, merchants and users: server search (debounced), a wilaya
 * filter, infinite scroll, the total and a CSV export of the filtered rows. The
 * route supplies the columns (so each keeps its own actions) and the two actions.
 */
export function PeopleList({
  initial,
  initialFilters,
  search,
  exportCsv,
  columns,
  emptyMessage,
}: {
  initial: PagedResult<PersonRow>;
  initialFilters: PeopleFilters;
  search: (input: PeopleFilters & { offset: number }) => Promise<PagedResult<PersonRow>>;
  exportCsv: (input: PeopleFilters) => Promise<ExportResult>;
  columns: Column<PersonRow>[];
  emptyMessage: string;
}) {
  const t = useTranslations("users");
  const locale = useLocale();
  const [qInput, setQInput] = useState(initialFilters.q);
  const [wilaya, setWilaya] = useState(initialFilters.wilaya);
  const q = useDebounced(qInput.trim());
  const filters: PeopleFilters = { q, wilaya };
  const [fetchPage] = useState(() => (f: PeopleFilters, offset: number) => search({ ...f, offset }));
  const list = usePagedList<PeopleFilters, PersonRow>({ initial, filters, fetchPage });
  const { observe } = list;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  useEffect(() => {
    const qs = peopleFiltersToQuery(filters);
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, wilaya]);

  const doExport = () => {
    setExporting(true);
    setExportError(false);
    void exportCsv(filters).then((res) => {
      setExporting(false);
      if ("file" in res) downloadCsv(res.file);
      else setExportError(true);
    });
  };

  return (
    <>
      {list.migrationPending && <MigrationNotice />}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <SearchBox placeholder={t("list.search")} value={qInput} onChange={setQInput} />
        <select
          className={fInput + " max-w-48"}
          value={wilaya}
          onChange={(e) => setWilaya(e.target.value)}
          aria-label={t("list.wilaya")}
        >
          <option value="">{t("list.all_wilayas")}</option>
          {WILAYA_OPTIONS.map((w) => (
            <option key={w.code} value={w.code}>
              {w.code} · {locale === "ar" ? w.name_ar : w.name}
            </option>
          ))}
        </select>
        <span className="text-[13px] text-subtext tabular-nums" aria-live="polite">
          {list.loading === "first" ? <Skeleton className="h-4 w-24 inline-block" /> : t("list.results_count", { count: list.total.toLocaleString(locale) })}
        </span>
        <Button variant="secondary" size="sm" icon="download" className="ms-auto" onClick={doExport} disabled={exporting || list.total === 0}>
          {t("list.export_csv")}
        </Button>
      </div>
      {exportError && <p className="text-[13px] text-danger mb-2">{t("list.export_failed")}</p>}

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
          error={list.error ? t("list.error_load", { detail: list.error }) : null}
          emptyMessage={emptyMessage}
          enablePagination={false}
          enableSorting={false}
        />
      )}
      <div ref={observe} className="h-8 flex items-center justify-center text-xs text-subtext">
        {list.loading === "more" && t("list.loading_more")}
      </div>
    </>
  );
}
