"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Card, DataTable, PageHeader, StatCard, StatGrid, type Column } from "@/components/ui";
import { LoadGate } from "@/features/analytics";
import { daysSince, healthReason, humanizeFeature } from "../lib/pos";
import type { PosHealth, PosOverview, PosStore } from "../types";

const HEALTH_VARIANT: Record<PosHealth, "success" | "warning" | "danger"> = {
  good: "success",
  warning: "warning",
  inactive: "danger",
};

type Loaded = { data: PosOverview | null; migrationPending: boolean; error?: string };

export function PosView({ overview, now }: { overview: Loaded; now: string }) {
  const t = useTranslations("pos");
  const locale = useLocale();
  const tag = locale === "en" ? "en-GB" : locale;
  const unit = t("unit");
  const nowDate = new Date(now);
  const o = overview.data;
  const int = (n: number) => Math.round(n).toLocaleString(tag);
  const da = (n: number) => `${int(n)} ${unit}`;

  const feature = (k: string) => (t.has(`features.${k}` as never) ? t(`features.${k}` as never) : humanizeFeature(k));

  const lastSale = (s: PosStore) => {
    const d = daysSince(s.last_sale_at, nowDate);
    if (d == null) return t("last.never");
    if (d === 0) return t("last.today");
    return t("last.days_ago", { n: d });
  };

  const reason = (s: PosStore) => {
    const r = healthReason(s, nowDate);
    switch (r.key) {
      case "flexy":
        return t("reason.flexy", { n: r.n });
      case "no_sale_days":
        return t("reason.no_sale_days", { n: r.n });
      default:
        return t(`reason.${r.key}`);
    }
  };

  const cols: Column<PosStore>[] = [
    {
      key: "name",
      label: t("cols.store"),
      render: (s) => (
        <Link
          href={`/marketplace?q=${encodeURIComponent(s.name)}`}
          className="font-medium text-text hover:text-primary hover:underline"
        >
          {s.name}
        </Link>
      ),
    },
    { key: "tills_open", label: t("cols.tills"), render: (s) => int(s.tills_open) },
    { key: "sales_today", label: t("cols.today"), render: (s) => da(s.sales_today) },
    { key: "sales_7d", label: t("cols.week"), render: (s) => da(s.sales_7d) },
    {
      key: "features",
      label: t("cols.features"),
      sortable: false,
      render: (s) =>
        s.features.length ? (
          <span className="flex flex-wrap gap-1">
            {s.features.map((f) => (
              <Badge key={f}>{feature(f)}</Badge>
            ))}
          </span>
        ) : (
          <span className="text-subtext">—</span>
        ),
    },
    { key: "last_sale_at", label: t("cols.last_sale"), render: lastSale },
    {
      key: "health",
      label: t("cols.health"),
      render: (s) => (
        <span className="flex flex-col gap-0.5 min-w-40">
          <span>
            <Badge variant={HEALTH_VARIANT[s.health]}>{t(`health.${s.health}`)}</Badge>
          </span>
          <span className="text-[11px] text-subtext normal-case whitespace-normal">{reason(s)}</span>
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t("heading")} description={t("description")} />
      <LoadGate
        migrationPending={overview.migrationPending}
        error={overview.error}
        migrationText={t("migration")}
        errorTitle={t("load_error")}
      >
        {o && (
          <>
            <StatGrid cols={4}>
              <StatCard
                label={t("kpi.stores")}
                value={int(o.kpis.stores)}
                icon="store"
                variant="primary"
                change={t("kpi.new_month", { n: int(o.kpis.new_this_month) })}
              />
              <StatCard
                label={t("kpi.sales")}
                value={da(o.kpis.sales_today)}
                icon="dollar"
                variant="success"
                change={t("kpi.receipts", { n: int(o.kpis.receipts_today) })}
              />
              <StatCard
                label={t("kpi.tills")}
                value={int(o.kpis.tills_open)}
                icon="card"
                variant="info"
                change={t("kpi.stores_open", { n: int(o.kpis.stores_open) })}
              />
              <StatCard
                label={t("kpi.help")}
                value={int(o.kpis.need_help)}
                icon="support"
                variant={o.kpis.need_help > 0 ? "warning" : "default"}
              />
            </StatGrid>
            {o.stores.length === 0 ? (
              <Card>
                <p className="py-10 text-center text-sm text-subtext">{t("empty")}</p>
              </Card>
            ) : (
              <DataTable<PosStore> columns={cols} data={o.stores} keyField="store_id" />
            )}
            <p className="mt-3 text-xs text-subtext">{t("health_help")}</p>
          </>
        )}
      </LoadGate>
    </div>
  );
}
