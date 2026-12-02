"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, EmptyState, FilterPills, PageHeader, SearchBox, StatCard, StatGrid } from "@/components/ui";
import type { ReferralsData } from "@/app/d/referrals/data";
import {
  FLAGS,
  PAGE_SIZE,
  STATUSES,
  allowedActions,
  pageQuery,
  type ReferralAction,
  type ReferralFilters,
  type ReferralRow,
  type ReferralStatus,
} from "../logic";
import { ActionDialog } from "./action-dialog";
import { SettingsCard } from "./settings-card";

const STATUS_VARIANT: Record<ReferralStatus, "warning" | "info" | "success" | "default"> = {
  pending: "warning",
  held: "info",
  completed: "success",
  cancelled: "default",
};

function dayFmt(iso: string | null, locale: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale === "en" ? "en-GB" : locale, { timeZone: "Africa/Algiers" });
}

export function ReferralsView({ data, filters }: { data: ReferralsData; filters: ReferralFilters }) {
  const t = useTranslations("referrals");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [target, setTarget] = useState<{ row: ReferralRow; action: ReferralAction } | null>(null);
  const [q, setQ] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const go = (next: Partial<ReferralFilters>) => router.replace(`/referrals${pageQuery({ ...filters, page: 1, ...next })}`);

  // Debounced search: the URL is the source of truth, the box just types ahead of it.
  useEffect(() => {
    if (q.trim() === filters.q) return;
    timer.current = setTimeout(() => go({ q: q.trim() }), 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const { summary, rows, total, pending } = data;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const da = (n: number) => `${n.toLocaleString(locale)} ${tc("da")}`;

  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />
      {pending && (
        <div className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning" role="status">
          {t("pending")}
        </div>
      )}

      <StatGrid>
        <StatCard label={t("stats.total")} value={summary.total} icon="users" />
        <StatCard label={t("stats.this_week")} value={summary.this_week} icon="trending" variant="info" />
        <StatCard label={t("stats.completed")} value={summary.completed} icon="check" variant="success" />
        <StatCard label={t("stats.reward_total")} value={da(summary.reward_total)} icon="dollar" />
        <StatCard label={t("stats.flagged_open")} value={summary.flagged_open} icon="warn" variant={summary.flagged_open > 0 ? "warning" : "default"} />
      </StatGrid>

      {summary.flagged_open > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-warning-light px-4 py-3" role="status">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-warning">{t("alert.title", { n: summary.flagged_open })}</p>
            <p className="text-xs text-subtext mt-0.5">{t("alert.desc")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-subtext">{t("alert.review")}</span>
            {FLAGS.map((f) => (
              <Button key={f} size="xs" variant="secondary" onClick={() => go({ flag: f })}>
                {t(`flags.${f}.label` as never)}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <FilterPills
            value={filters.status}
            onChange={(v) => go({ status: v })}
            options={[["", t("filters.all")], ...STATUSES.map((s) => [s, t(`status.${s}` as never)] as [string, string])] as [ReferralFilters["status"], string][]}
          />
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <SearchBox placeholder={t("search")} value={q} onChange={setQ} />
            <select
              aria-label={t("filters.flag")}
              className="h-[34px] rounded-lg border border-border bg-card text-text text-[13px] px-3"
              value={filters.flag}
              onChange={(e) => go({ flag: e.target.value as ReferralFilters["flag"] })}
            >
              <option value="">{t("filters.any_flag_state")}</option>
              {FLAGS.map((f) => (
                <option key={f} value={f}>
                  {t(`flags.${f}.label` as never)}
                </option>
              ))}
            </select>
            <span className="text-xs text-subtext ms-auto tabular-nums">{t("count", { n: total })}</span>
          </div>

          {data.error ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-bold text-text">{t("load_error")}</p>
              <p className="text-sm text-subtext mt-1">{t("load_error_desc")}</p>
              <p className="text-xs text-danger font-mono mt-2 break-all" dir="ltr">{data.error}</p>
            </div>
          ) : rows.length === 0 ? (
            <EmptyState icon={<span>★</span>} title={t("empty")} />
          ) : (
            <ul className="space-y-3">
              {rows.map((r) => (
                <ReferralItem key={r.id} r={r} locale={locale} da={da} onAction={(action) => setTarget({ row: r, action })} />
              ))}
            </ul>
          )}

          {pages > 1 && (
            <nav className="flex items-center justify-between gap-3 mt-4" aria-label={t("pagination")}>
              <PageLink disabled={filters.page <= 1} href={`/referrals${pageQuery({ ...filters, page: filters.page - 1 })}`}>
                {t("prev")}
              </PageLink>
              <span className="text-xs text-subtext tabular-nums">{t("page_of", { page: filters.page, pages })}</span>
              <PageLink disabled={filters.page >= pages} href={`/referrals${pageQuery({ ...filters, page: filters.page + 1 })}`}>
                {t("next")}
              </PageLink>
            </nav>
          )}
        </div>

        <div>
          {data.settings ? (
            <SettingsCard key={JSON.stringify(data.settings)} settings={data.settings} disabled={pending} />
          ) : (
            <p className="text-sm text-danger">{t("settings.load_error")}</p>
          )}
        </div>
      </div>

      <ActionDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  const cls = "inline-flex items-center h-8 px-3 rounded-lg text-[13px] font-semibold border border-border bg-card text-text";
  return disabled ? (
    <span className={`${cls} opacity-50`} aria-disabled>
      {children}
    </span>
  ) : (
    <Link href={href} className={`${cls} hover:bg-card-hover`}>
      {children}
    </Link>
  );
}

function Person({ label, p }: { label: string; p: { name: string; phone: string } | null }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-subtext">{label}</p>
      {p ? (
        <>
          <p className="text-sm font-semibold text-text truncate" dir="auto">{p.name || "—"}</p>
          <p className="text-xs text-subtext" dir="ltr">{p.phone}</p>
        </>
      ) : (
        <p className="text-sm text-subtext">—</p>
      )}
    </div>
  );
}

function ReferralItem({
  r,
  locale,
  da,
  onAction,
}: {
  r: ReferralRow;
  locale: string;
  da: (n: number) => string;
  onAction: (a: ReferralAction) => void;
}) {
  const t = useTranslations("referrals");
  const actions = allowedActions(r.status);
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[r.status]}>{t(`status.${r.status}` as never)}</Badge>
          <span className="text-xs font-mono text-subtext" dir="ltr">{r.code}</span>
        </div>
        <span className="text-xs text-subtext">{dayFmt(r.created_at, locale)}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Person label={t("referrer")} p={r.referrer} />
        <Person label={t("friend")} p={r.friend} />
      </div>
      <p className="text-xs text-subtext mt-3">
        {t("reward_line", { reward: da(r.reward_amount), discount: da(r.discount_amount) })}
        {r.completed_at ? ` · ${t("completed_on", { date: dayFmt(r.completed_at, locale) })}` : ""}
      </p>
      {r.flags.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {r.flags.map((f) => (
            <li key={f} className="rounded-lg bg-warning-light px-3 py-2">
              <p className="text-xs font-bold text-warning">{t(`flags.${f}.label` as never)}</p>
              <p className="text-xs text-subtext">{t(`flags.${f}.desc` as never)}</p>
            </li>
          ))}
        </ul>
      )}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {actions.map((a) => (
            <Button key={a} size="sm" variant={a === "cancel" ? "ghost" : "secondary"} onClick={() => onAction(a)}>
              {t(`actions.${a}` as never)}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}
