"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card, ChartHead, DataTable, PageHeader, StatGrid, type Column } from "@/components/ui";
import { fmtDa, fmtDec, fmtInt, stackRows, SERVICE_KEYS } from "../lib/metrics";
import type { Cohort, Loaded, Overview, RangeKey, RangeWindow, TopStore } from "../types";
import { ExportButton } from "./export-button";
import { HBars } from "./hbars";
import { Heatmap } from "./heatmap";
import { Kpi } from "./kpi";
import { LoadGate } from "./notices";
import { RangeBar } from "./range-bar";
import { SeriesVars, SERVICE_COLORS } from "./series-vars";
import { StackedBars } from "./stacked-bars";

export function OverviewView({
  window: win,
  wilaya,
  overview,
  retention,
}: {
  window: RangeWindow;
  wilaya: string;
  overview: Loaded<Overview>;
  retention: Loaded<Cohort[]>;
}) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const unit = t("unit");
  const range: RangeKey = win.key;
  const o = overview.data;
  const rows = o ? stackRows(o.buckets, win.granularity, locale) : [];
  const series = SERVICE_KEYS.map((k) => ({ key: k, label: t(`svc.${k}`), color: SERVICE_COLORS[k] }));

  const storeCols: Column<TopStore>[] = [
    { key: "name", label: t("cols.store") },
    { key: "orders", label: t("cols.orders"), render: (s) => fmtInt(s.orders, locale) },
    { key: "sales", label: t("cols.sales"), render: (s) => fmtDa(s.sales, locale, unit) },
    { key: "rating", label: t("cols.rating"), render: (s) => (s.rating == null ? "—" : fmtDec(s.rating, locale)) },
  ];

  return (
    <div className="ana-vars">
      <SeriesVars />
      <PageHeader title={t("ov.title")} description={t("ov.description")} />
      <RangeBar range={range} wilaya={wilaya} withWilaya>
        <ExportButton
          label={t("export")}
          filename={`blink-revenue-${win.key}.csv`}
          rows={rows}
          columns={[
            { header: t("cols.period"), value: (r) => r.label },
            ...series.map((s) => ({ header: s.label, value: (r: (typeof rows)[number]) => Number(r[s.key]) })),
            { header: t("total"), value: (r) => r.total },
          ]}
        />
      </RangeBar>
      <LoadGate
        migrationPending={overview.migrationPending}
        error={overview.error}
        migrationText={t("migration")}
        errorTitle={t("load_error")}
      >
        {o && (
          <>
            <StatGrid cols={4}>
              <Kpi
                label={t("kpi.revenue")}
                value={fmtDa(o.kpis.revenue, locale, unit)}
                current={o.kpis.revenue}
                previous={o.kpis.revenue_prev}
                icon="dollar"
              />
              <Kpi
                label={t("kpi.orders")}
                value={fmtInt(o.kpis.orders, locale)}
                current={o.kpis.orders}
                previous={o.kpis.orders_prev}
                icon="package"
              />
              <Kpi
                label={t("kpi.customers")}
                value={fmtInt(o.kpis.active_customers, locale)}
                current={o.kpis.active_customers}
                previous={o.kpis.active_customers_prev}
                icon="users"
              />
              <Kpi
                label={t("kpi.no_rider")}
                value={`${fmtDec(o.kpis.no_rider_rate, locale)}%`}
                current={o.kpis.no_rider_rate}
                previous={o.kpis.no_rider_rate_prev}
                icon="bike"
                kind="points"
                lowerIsBetter
              />
            </StatGrid>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
              <Card className="lg:col-span-2 min-w-0">
                <ChartHead title={t("chart.revenue")} description={t(`chart.revenue_${win.granularity}`)} />
                <StackedBars
                  rows={rows}
                  series={series}
                  unit={unit}
                  totalLabel={t("total")}
                  showTable={t("show_table")}
                  hideTable={t("hide_table")}
                  periodLabel={t("cols.period")}
                  empty={t("empty.revenue")}
                />
              </Card>
              <Card className="min-w-0">
                <ChartHead title={t("chart.wilaya")} description={t("chart.wilaya_desc")} />
                <HBars
                  empty={t("empty.wilaya")}
                  items={o.by_wilaya.slice(0, 8).map((w) => ({
                    key: w.wilaya,
                    label: w.wilaya === "unknown" ? t("unknown_wilaya") : w.wilaya,
                    value: w.orders,
                    text: fmtInt(w.orders, locale),
                  }))}
                />
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="min-w-0">
                <ChartHead title={t("heat.title")} description={t("heat.description")} />
                {retention.migrationPending || retention.error ? (
                  <p className="py-10 text-center text-sm text-subtext">{t("heat.unavailable")}</p>
                ) : (
                  <Heatmap
                    cohorts={retention.data ?? []}
                    cohortLabel={t("heat.cohort")}
                    sizeLabel={t("heat.size")}
                    monthLabel={(n) => t("heat.month", { n })}
                    fmt={(n) => `${Math.round(n)}`}
                    empty={t("empty.heat")}
                  />
                )}
              </Card>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-text mb-3">{t("top_stores")}</h3>
                <DataTable<TopStore>
                  columns={storeCols}
                  data={o.top_stores}
                  emptyMessage={t("empty.stores")}
                  enablePagination={false}
                />
              </div>
            </div>
          </>
        )}
      </LoadGate>
    </div>
  );
}
