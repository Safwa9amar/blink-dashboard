"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card, ChartHead, DataTable, PageHeader, StatCard, StatGrid, type Column } from "@/components/ui";
import { fmtDa, fmtDec, fmtInt, share } from "../lib/metrics";
import type { CustomersReport, Loaded, RangeKey, TopCustomer } from "../types";
import { ExportButton } from "./export-button";
import { LoadGate } from "./notices";
import { RangeBar } from "./range-bar";
import { SeriesVars } from "./series-vars";
import { StackedBars } from "./stacked-bars";

export function CustomersView({ range, report }: { range: RangeKey; report: Loaded<CustomersReport> }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const unit = t("unit");
  const r = report.data;
  const total = r ? r.new + r.returning : 0;
  const rows = (r?.by_day ?? []).map((d) => ({
    label: new Date(d.day).toLocaleDateString(locale === "en" ? "en-GB" : locale, {
      day: "numeric",
      month: "short",
      timeZone: "Africa/Algiers",
    }),
    new: d.new,
    returning: d.returning,
    total: d.new + d.returning,
  }));
  const cols: Column<TopCustomer>[] = [
    { key: "name", label: t("cols.customer") },
    { key: "orders", label: t("cols.orders"), render: (c) => fmtInt(c.orders, locale) },
    { key: "spent", label: t("cols.spent"), render: (c) => fmtDa(c.spent, locale, unit) },
  ];

  return (
    <div className="ana-vars">
      <SeriesVars />
      <PageHeader title={t("cu.title")} description={t("cu.description")} />
      <RangeBar range={range}>
        <ExportButton
          label={t("export")}
          filename={`blink-customers-${range}.csv`}
          rows={r?.top ?? []}
          columns={[
            { header: t("cols.customer"), value: (c: TopCustomer) => c.name },
            { header: t("cols.orders"), value: (c) => c.orders },
            { header: t("cols.spent"), value: (c) => c.spent },
          ]}
        />
      </RangeBar>
      <LoadGate
        migrationPending={report.migrationPending}
        error={report.error}
        migrationText={t("migration")}
        errorTitle={t("load_error")}
      >
        {r && (
          <>
            <StatGrid cols={4}>
              <StatCard label={t("cu.new")} value={fmtInt(r.new, locale)} icon="users" variant="primary" />
              <StatCard
                label={t("cu.returning")}
                value={fmtInt(r.returning, locale)}
                icon="activity"
                variant="info"
                change={total > 0 ? t("cu.returning_share", { value: fmtDec(share(r.returning, total), locale) }) : undefined}
              />
              <StatCard label={t("cu.orders_per")} value={r.orders_per_customer == null ? "—" : fmtDec(r.orders_per_customer, locale, 2)} icon="package" variant="success" />
              <StatCard label={t("cu.basket")} value={r.avg_basket == null ? "—" : fmtDa(r.avg_basket, locale, unit)} icon="dollar" variant="warning" />
            </StatGrid>
            <Card className="mb-4 min-w-0">
              <ChartHead title={t("cu.chart")} description={t("cu.chart_desc")} />
              <StackedBars
                rows={rows}
                series={[
                  { key: "new", label: t("cu.new"), color: "var(--primary)" },
                  { key: "returning", label: t("cu.returning"), color: "var(--info)" },
                ]}
                unit={t("cu.unit")}
                totalLabel={t("total")}
                showTable={t("show_table")}
                hideTable={t("hide_table")}
                periodLabel={t("cols.period")}
                empty={t("empty.customers")}
              />
            </Card>
            <h3 className="text-sm font-semibold text-text mb-3">{t("cu.top")}</h3>
            <DataTable<TopCustomer> columns={cols} data={r.top} emptyMessage={t("empty.customers")} />
          </>
        )}
      </LoadGate>
    </div>
  );
}
