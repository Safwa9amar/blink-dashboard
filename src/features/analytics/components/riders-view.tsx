"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card, ChartHead, DataTable, PageHeader, StatCard, StatGrid, type Column } from "@/components/ui";
import { byNumberDesc, fmtDa, fmtDec, fmtInt } from "../lib/metrics";
import type { Loaded, RangeKey, RiderRow } from "../types";
import { ExportButton } from "./export-button";
import { HBars } from "./hbars";
import { LoadGate } from "./notices";
import { RangeBar } from "./range-bar";

const dash = (v: number | null, f: (n: number) => string) => (v == null ? "—" : f(v));

export function RidersView({ range, riders }: { range: RangeKey; riders: Loaded<RiderRow[]> }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const unit = t("unit");
  const rows = riders.data ?? [];
  const active = rows.filter((r) => r.trips > 0);
  const trips = rows.reduce((a, r) => a + r.trips, 0);
  const earnings = rows.reduce((a, r) => a + r.earnings, 0);
  const declines = rows.reduce((a, r) => a + r.decline_count, 0);
  const top = byNumberDesc(rows, (r) => r.trips).filter((r) => r.trips > 0).slice(0, 8);

  const cols: Column<RiderRow>[] = [
    { key: "name", label: t("cols.rider") },
    { key: "trips", label: t("cols.trips"), render: (r) => fmtInt(r.trips, locale) },
    { key: "earnings", label: t("cols.earnings"), render: (r) => fmtDa(r.earnings, locale, unit) },
    { key: "cancel_rate", label: t("cols.cancel"), render: (r) => `${fmtDec(r.cancel_rate, locale)}%` },
    { key: "decline_count", label: t("cols.declines"), render: (r) => fmtInt(r.decline_count, locale) },
    { key: "rating", label: t("cols.rating"), render: (r) => dash(r.rating, (n) => fmtDec(n, locale)) },
    { key: "median_to_store_min", label: t("cols.to_store"), render: (r) => dash(r.median_to_store_min, (n) => t("min", { n: fmtInt(n, locale) })) },
  ];

  return (
    <div>
      <PageHeader title={t("ri.title")} description={t("ri.description")} />
      <RangeBar range={range}>
        <ExportButton
          label={t("export")}
          filename={`blink-riders-${range}.csv`}
          rows={rows}
          columns={[
            { header: t("cols.rider"), value: (r: RiderRow) => r.name },
            { header: t("cols.trips"), value: (r) => r.trips },
            { header: t("cols.earnings"), value: (r) => r.earnings },
            { header: t("cols.cancel"), value: (r) => r.cancel_rate },
            { header: t("cols.declines"), value: (r) => r.decline_count },
            { header: t("cols.rating"), value: (r) => r.rating },
            { header: t("cols.to_store"), value: (r) => r.median_to_store_min },
          ]}
        />
      </RangeBar>
      <LoadGate
        migrationPending={riders.migrationPending}
        error={riders.error}
        migrationText={t("migration")}
        errorTitle={t("load_error")}
      >
        <StatGrid cols={4}>
          <StatCard label={t("ri.active")} value={fmtInt(active.length, locale)} icon="bike" variant="primary" />
          <StatCard label={t("ri.trips")} value={fmtInt(trips, locale)} icon="truck" variant="info" />
          <StatCard label={t("ri.earnings")} value={fmtDa(earnings, locale, unit)} icon="dollar" variant="success" />
          <StatCard label={t("ri.declines")} value={fmtInt(declines, locale)} icon="warn" variant="warning" />
        </StatGrid>
        <Card className="mb-4 min-w-0">
          <ChartHead title={t("ri.chart")} description={t("ri.chart_desc")} />
          <HBars
            empty={t("empty.riders")}
            items={top.map((r) => ({ key: r.id, label: r.name, value: r.trips, text: fmtInt(r.trips, locale) }))}
          />
        </Card>
        <DataTable<RiderRow> columns={cols} data={rows} emptyMessage={t("empty.riders")} />
      </LoadGate>
    </div>
  );
}
