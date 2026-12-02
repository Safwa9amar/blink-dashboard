"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card, ChartHead, DataTable, PageHeader, StatCard, StatGrid, type Column } from "@/components/ui";
import { byNumberDesc, fmtDa, fmtDec, fmtInt } from "../lib/metrics";
import type { Loaded, RangeKey, StoreRow } from "../types";
import { ExportButton } from "./export-button";
import { HBars } from "./hbars";
import { LoadGate } from "./notices";
import { RangeBar } from "./range-bar";

const dash = (v: number | null, f: (n: number) => string) => (v == null ? "—" : f(v));

export function StoresView({ range, stores }: { range: RangeKey; stores: Loaded<StoreRow[]> }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const unit = t("unit");
  const rows = stores.data ?? [];
  const active = rows.filter((s) => s.orders > 0);
  const rated = rows.filter((s) => s.rating != null);
  const avgRating = rated.length ? rated.reduce((a, s) => a + (s.rating ?? 0), 0) / rated.length : null;
  const totalSales = rows.reduce((a, s) => a + s.sales, 0);
  const oos = rows.reduce((a, s) => a + s.out_of_stock, 0);
  const top = byNumberDesc(rows, (s) => s.sales).filter((s) => s.sales > 0).slice(0, 8);

  const cols: Column<StoreRow>[] = [
    { key: "name", label: t("cols.store") },
    { key: "city", label: t("cols.city"), render: (s) => s.city || "—" },
    { key: "orders", label: t("cols.orders"), render: (s) => fmtInt(s.orders, locale) },
    { key: "sales", label: t("cols.sales"), render: (s) => fmtDa(s.sales, locale, unit) },
    { key: "rating", label: t("cols.rating"), render: (s) => dash(s.rating, (n) => fmtDec(n, locale)) },
    { key: "reject_rate", label: t("cols.reject"), render: (s) => `${fmtDec(s.reject_rate, locale)}%` },
    { key: "median_prep_min", label: t("cols.prep"), render: (s) => dash(s.median_prep_min, (n) => t("min", { n: fmtInt(n, locale) })) },
    { key: "out_of_stock", label: t("cols.oos"), render: (s) => fmtInt(s.out_of_stock, locale) },
  ];

  return (
    <div>
      <PageHeader title={t("st.title")} description={t("st.description")} />
      <RangeBar range={range}>
        <ExportButton
          label={t("export")}
          filename={`blink-stores-${range}.csv`}
          rows={rows}
          columns={[
            { header: t("cols.store"), value: (s: StoreRow) => s.name },
            { header: t("cols.city"), value: (s) => s.city },
            { header: t("cols.orders"), value: (s) => s.orders },
            { header: t("cols.sales"), value: (s) => s.sales },
            { header: t("cols.rating"), value: (s) => s.rating },
            { header: t("cols.reject"), value: (s) => s.reject_rate },
            { header: t("cols.prep"), value: (s) => s.median_prep_min },
            { header: t("cols.oos"), value: (s) => s.out_of_stock },
          ]}
        />
      </RangeBar>
      <LoadGate
        migrationPending={stores.migrationPending}
        error={stores.error}
        migrationText={t("migration")}
        errorTitle={t("load_error")}
      >
        <StatGrid cols={4}>
          <StatCard label={t("st.active")} value={fmtInt(active.length, locale)} icon="store" variant="primary" />
          <StatCard label={t("st.sales")} value={fmtDa(totalSales, locale, unit)} icon="dollar" variant="success" />
          <StatCard label={t("st.rating")} value={dash(avgRating, (n) => fmtDec(n, locale))} icon="star" variant="warning" />
          <StatCard label={t("st.oos")} value={fmtInt(oos, locale)} icon="warn" variant="danger" />
        </StatGrid>
        <Card className="mb-4 min-w-0">
          <ChartHead title={t("st.chart")} description={t("st.chart_desc")} />
          <HBars
            empty={t("empty.stores")}
            items={top.map((s) => ({ key: s.id, label: s.name, value: s.sales, text: fmtDa(s.sales, locale, unit) }))}
          />
        </Card>
        <DataTable<StoreRow> columns={cols} data={rows} emptyMessage={t("empty.stores")} />
      </LoadGate>
    </div>
  );
}
