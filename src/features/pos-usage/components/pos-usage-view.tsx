"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Card, ChartHead, DataTable, EmptyState, PageHeader, Segmented, StatCard, StatGrid, type Column } from "@/components/ui";
import { LoadError } from "@/features/analytics";
import { StackedBars } from "@/features/analytics/components/stacked-bars";
import { fmtDec, fmtInt, type StackRow } from "@/features/analytics/lib/metrics";
import { featureLabelKey, KNOWN_FEATURES, KNOWN_PAGES } from "../lib/known";
import { avgViewsPerStoreDay, fillDays, hasAnyData, leastUsed, sharePct, sum } from "../lib/usage";
import type { RangePreset, UsageLoad, UsageQuery, UsageRanked, UsageStore } from "../types";

interface Row {
  key: string;
  label: string;
  count: number;
  stores: number;
}

/** Ranked bars: label, count, share of the list's total and the number of stores. */
function RankedBars({ rows, total, empty, never, storesText, mono }: { rows: Row[]; total: number; empty: string; never: string; storesText: (n: number) => string; mono?: boolean }) {
  const locale = useLocale();
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0);
  if (!rows.length) return <p className="py-10 text-center text-sm text-subtext">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="text-xs">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className={`truncate text-text ${mono ? "font-mono" : ""}`} dir={mono ? "ltr" : undefined}>
              {r.label}
            </span>
            <span className="shrink-0 tabular-nums text-subtext">
              {r.count === 0 ? never : `${fmtInt(r.count, locale)} · ${fmtDec(sharePct(r.count, total), locale)}% · ${storesText(r.stores)}`}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${max > 0 ? Math.max(r.count > 0 ? 2 : 0, (r.count / max) * 100) : 0}%`, background: "var(--primary)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function RankedCard({ title, description, rows, total, mono, empty, never, storesText }: {
  title: string; description: string; rows: Row[]; total: number; mono?: boolean; empty: string; never: string; storesText: (n: number) => string;
}) {
  return (
    <Card className="min-w-0">
      <ChartHead title={title} description={description} />
      <RankedBars rows={rows} total={total} empty={empty} never={never} storesText={storesText} mono={mono} />
    </Card>
  );
}

export function PosUsageView({ query, load }: { query: UsageQuery; load: UsageLoad }) {
  const t = useTranslations("posUsage");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [view, setView] = useState<"most" | "least">("most");
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);

  const go = (patch: Record<string, string>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const header = <PageHeader title={t("title")} description={t("description")} />;
  const bar = (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <Segmented<RangePreset>
        options={(["7", "30", "90", "custom"] as RangePreset[]).map((k) => [k, t(`range.${k}`)] as [RangePreset, string])}
        value={query.preset}
        onChange={(v) => (v === "custom" ? go({ range: "custom", from, to }) : go({ range: v, from: "", to: "" }))}
      />
      {query.preset === "custom" && (
        <form
          className="flex flex-wrap items-center gap-2 text-[13px] text-subtext"
          onSubmit={(e) => {
            e.preventDefault();
            go({ range: "custom", from, to });
          }}
        >
          <label className="flex items-center gap-1.5">
            {t("from")}
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-[34px] rounded-lg border border-border bg-card px-2 text-text" />
          </label>
          <label className="flex items-center gap-1.5">
            {t("to")}
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-[34px] rounded-lg border border-border bg-card px-2 text-text" />
          </label>
          <button type="submit" className="h-[34px] rounded-lg bg-primary px-3 text-xs font-semibold text-white">
            {t("apply")}
          </button>
        </form>
      )}
      <select
        value={query.storeId}
        onChange={(e) => go({ store: e.target.value })}
        aria-label={t("store_label")}
        className="h-[34px] max-w-56 rounded-lg border border-border bg-card px-3 text-[13px] text-text"
      >
        <option value="">{t("all_stores")}</option>
        {load.storeOptions.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name || s.id.slice(0, 8)}
          </option>
        ))}
      </select>
      <div className="ms-auto">
        <Segmented<"most" | "least"> options={[["most", t("view.most")], ["least", t("view.least")]]} value={view} onChange={setView} />
      </div>
    </div>
  );

  const report = load.report;
  if (!report) {
    return (
      <div>
        {header}
        {bar}
        <LoadError title={t("load_error")} error={load.error} />
      </div>
    );
  }
  if (!hasAnyData(report)) {
    return (
      <div>
        {header}
        {bar}
        <EmptyState title={t("empty_title")} description={t("empty_body")} />
      </div>
    );
  }

  const storesText = (n: number) => t("stores_count", { n: fmtInt(n, locale) });
  const label = (k: string) => (KNOWN_FEATURES as readonly string[]).includes(k) ? t(`features.${featureLabelKey(k)}` as never) : k;
  const toRows = (rs: UsageRanked[], f: (k: string) => string): Row[] => rs.map((r) => ({ ...r, label: f(r.key) }));
  const top = (rs: UsageRanked[]) => rs.slice(0, 12);

  const pagesTotal = sum(report.pages);
  const featuresTotal = sum(report.features);
  const opsTotal = sum(report.operations);
  const pageRows = view === "most" ? top(report.pages) : leastUsed(report.pages, KNOWN_PAGES);
  const featureRows = view === "most" ? top(report.features) : leastUsed(report.features, KNOWN_FEATURES);
  const opRows: Row[] = (view === "most" ? top(report.operations.map((o) => ({ key: o.kind, count: o.count, stores: o.stores }))) : [...report.operations].reverse().slice(0, 12).map((o) => ({ key: o.kind, count: o.count, stores: o.stores }))).map((r) => ({ ...r, label: r.key }));

  const days = fillDays(report.daily, report.range.from, report.range.to);
  const dayLabel = (d: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const rows: StackRow[] = days.map((d) => ({ label: dayLabel(d.day), page_views: d.page_views, feature_uses: d.feature_uses, total: d.page_views + d.feature_uses }));

  const cols: Column<UsageStore>[] = [
    { key: "name", label: t("stores.name"), render: (s) => s.name || s.store_id.slice(0, 8) },
    { key: "page_views", label: t("stores.page_views"), render: (s) => fmtInt(s.page_views, locale) },
    { key: "feature_uses", label: t("stores.feature_uses"), render: (s) => fmtInt(s.feature_uses, locale) },
    { key: "last_day", label: t("stores.last_day"), render: (s) => (s.last_day ? dayLabel(s.last_day) : "—") },
  ];

  const least = view === "least";
  return (
    <div>
      {header}
      {bar}
      <StatGrid cols={4}>
        <StatCard label={t("kpi.active_stores")} value={fmtInt(report.totals.active_stores, locale)} icon="store" variant="primary" />
        <StatCard label={t("kpi.page_views")} value={fmtInt(report.totals.page_views, locale)} icon="eye" variant="info" />
        <StatCard label={t("kpi.feature_uses")} value={fmtInt(report.totals.feature_uses, locale)} icon="sparkles" variant="success" />
        <StatCard label={t("kpi.avg_views")} value={fmtDec(avgViewsPerStoreDay(report), locale)} icon="trending" variant="warning" change={t("kpi.avg_hint")} />
      </StatGrid>
      <Card className="mb-4 min-w-0">
        <ChartHead title={t("chart.title")} description={t("chart.description")} />
        <StackedBars
          rows={rows}
          series={[
            { key: "page_views", label: t("chart.views"), color: "var(--primary)" },
            { key: "feature_uses", label: t("chart.uses"), color: "var(--info)" },
          ]}
          unit={t("unit")}
          totalLabel={t("chart.total")}
          showTable={t("show_table")}
          hideTable={t("hide_table")}
          periodLabel={t("chart.period")}
          empty={t("pages.empty")}
        />
      </Card>
      {least && <p className="mb-3 text-xs text-subtext">{t("least_hint")}</p>}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <RankedCard title={least ? t("pages.title_least") : t("pages.title")} description={t("pages.description")} rows={toRows(pageRows, (k) => k)} total={pagesTotal} mono empty={t("pages.empty")} never={t("never")} storesText={storesText} />
        <RankedCard title={least ? t("features_section.title_least") : t("features_section.title")} description={t("features_section.description")} rows={toRows(featureRows, label)} total={featuresTotal} empty={t("features_section.empty")} never={t("never")} storesText={storesText} />
      </div>
      <Card className="mb-4 min-w-0">
        <ChartHead title={t("operations.title")} description={t("operations.description")} />
        <RankedBars rows={opRows} total={opsTotal} empty={t("operations.empty")} never={t("never")} storesText={storesText} mono />
      </Card>
      <ChartHead title={t("stores.title")} description={t("stores.description")} />
      <DataTable<UsageStore> columns={cols} data={report.stores} emptyMessage={t("stores.empty")} />
    </div>
  );
}
