"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, Card, DataTable, FilterPills, StatCard, type Column } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { refreshFlexyOrder, saveFlexySettings } from "@/app/d/blink-cash/flexy-action";
import { formatDA } from "../data";
import { formatDateTime } from "../lib/format";
import { FLEXY_KINDS, FLEXY_ORDER_STATUSES, FLEXY_PAGE, toQuery, type FlexyFilters } from "../lib/filters";
import { FLEXY_LOW_BALANCE, FLEXY_STATUS_VARIANT, canRefreshOrder, isLowFlexyBalance, type FlexyOrder, type FlexySettings, type FlexyTotals } from "../lib/flexy";
import type { TFn } from "../types";
import { LoadError, Pagination } from "./ops-shared";

interface Props {
  rows: FlexyOrder[];
  total: number;
  totals: FlexyTotals | null;
  providerBalance: { balance: number; bonus: number } | null;
  providerOff: boolean;
  settings: FlexySettings | null;
  filters: FlexyFilters;
  error?: string;
}

function ProviderBalance({ t, balance, off }: { t: TFn; balance: Props["providerBalance"]; off: boolean }) {
  if (!balance) {
    return <StatCard label={t("flexy.provider_balance")} value="—" variant="default" icon="wallet" change={off ? t("flexy.off") : t("flexy.balance_unavailable")} />;
  }
  const low = isLowFlexyBalance(balance.balance);
  return (
    <StatCard
      label={t("flexy.provider_balance")}
      value={formatDA(balance.balance)}
      variant={low ? "danger" : "primary"}
      icon={low ? "warn" : "wallet"}
      change={low ? t("flexy.low_balance", { limit: formatDA(FLEXY_LOW_BALANCE) }) : balance.bonus > 0 ? t("flexy.bonus", { bonus: formatDA(balance.bonus) }) : undefined}
    />
  );
}

function SettingsCard({ t, settings }: { t: TFn; settings: FlexySettings }) {
  const [topup, setTopup] = useState(settings.topup === null ? "" : String(settings.topup));
  const [voucher, setVoucher] = useState(settings.voucher === null ? "" : String(settings.voucher));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-text w-40">
      {label}
      <div className="flex items-center gap-2">
        <input className={fInput} dir="ltr" inputMode="decimal" value={value} placeholder={t("flexy.default_env")} onChange={(e) => setValue(set, e.target.value)} />
        <span className="text-subtext">%</span>
      </div>
    </label>
  );
  function setValue(set: (v: string) => void, v: string) {
    setMsg(null);
    set(v);
  }
  return (
    <Card title={t("flexy.settings_title")} description={t("flexy.settings_desc")}>
      <div className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning" role="note">
        {t("flexy.settings_warn")}
      </div>
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          start(async () => {
            const res = await saveFlexySettings(topup, voucher);
            setMsg(res.ok ? { ok: true, text: t("flexy.saved") } : { ok: false, text: res.error });
          });
        }}
      >
        {field(t("flexy.kind_topup"), topup, setTopup)}
        {field(t("flexy.kind_voucher"), voucher, setVoucher)}
        <Button type="submit" loading={pending}>
          {t("flexy.save")}
        </Button>
        {msg && (
          <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </p>
        )}
      </form>
    </Card>
  );
}

function RefreshButton({ t, id }: { t: TFn; id: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <Button
        size="xs"
        variant="secondary"
        loading={pending}
        onClick={() =>
          start(async () => {
            setErr(null);
            const res = await refreshFlexyOrder(id);
            if (!res.ok) setErr(res.error);
          })
        }
      >
        {t("flexy.refresh")}
      </Button>
      {err && (
        <p className="text-xs text-danger mt-1 max-w-[180px]" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function Flexy({ rows, total, totals, providerBalance, providerOff, settings, filters, error }: Props) {
  const t = useTranslations("blink_cash") as unknown as TFn;
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [draft, setDraft] = useState({ q: filters.q, kind: filters.kind ?? "", from: filters.from ?? "", to: filters.to ?? "" });
  const { page, ...rest } = filters;
  const go = (next: Record<string, string | undefined>) => router.push(`${pathname}?${toQuery({ ...rest, ...next })}`.replace(/\?$/, ""));
  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const dirty = !!(filters.q || filters.kind || filters.status || filters.from || filters.to);

  const columns: Column<FlexyOrder>[] = [
    { key: "created", label: t("col.when"), render: (o) => <span className="text-subtext whitespace-nowrap">{formatDateTime(o.createdAt, locale)}</span> },
    {
      key: "merchant",
      label: t("flexy.col_merchant"),
      render: (o) => (
        <div className="min-w-[130px]">
          <Link href={`/blink-cash/merchant-wallets/${o.merchant.userId}`} className="font-semibold text-primary hover:underline" dir="auto">
            {o.merchant.name ?? o.merchant.userId.slice(0, 8)}
          </Link>
          {o.store.name && (
            <p className="text-xs text-subtext" dir="auto">
              {o.store.name}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "item",
      label: t("flexy.col_item"),
      render: (o) => (
        <div className="min-w-[120px]">
          <p className="text-[13px]" dir="auto">
            {(FLEXY_KINDS as readonly string[]).includes(o.kind) ? t(`flexy.kind_${o.kind}`) : o.kind}
            {o.operator ? ` · ${o.operator}` : ""}
          </p>
          {o.voucherName && (
            <p className="text-xs text-subtext" dir="auto">
              {o.voucherName}
            </p>
          )}
          {o.phone && (
            <p className="text-xs text-subtext" dir="ltr">
              {o.phone}
            </p>
          )}
        </div>
      ),
    },
    { key: "face", label: t("flexy.col_face"), render: (o) => <span className="font-mono whitespace-nowrap">{formatDA(o.faceValue)}</span> },
    { key: "price", label: t("flexy.col_price"), render: (o) => <span className="font-mono whitespace-nowrap">{formatDA(o.price)}</span> },
    { key: "provider", label: t("flexy.col_provider"), render: (o) => <span className="font-mono text-subtext whitespace-nowrap">{formatDA(o.providerAmount)}</span> },
    {
      key: "status",
      label: t("col.status"),
      render: (o) => (
        <div>
          <Badge variant={FLEXY_STATUS_VARIANT[o.status] ?? "default"}>{FLEXY_ORDER_STATUSES.includes(o.status as never) ? t(`flexy.status_${o.status}`) : o.status}</Badge>
          {(o.providerStatus || o.errorCode) && (
            <p className="text-[11px] text-subtext mt-1" dir="ltr">
              {[o.providerStatus, o.errorCode].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    { key: "actions", label: "", render: (o) => (canRefreshOrder(o.status) ? <RefreshButton t={t} id={o.id} /> : null) },
  ];

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <ProviderBalance t={t} balance={providerBalance} off={providerOff} />
        <StatCard label={t("flexy.delivered")} value={String(totals?.count ?? 0)} variant="success" icon="check" change={t("flexy.period")} />
        <StatCard label={t("flexy.face_sold")} value={formatDA(totals?.faceValue ?? 0)} variant="info" icon="card" change={t("flexy.period")} />
        <StatCard label={t("flexy.margin")} value={formatDA(totals?.blinkMargin ?? 0)} variant="primary" icon="trending" change={t("flexy.period")} />
      </div>
      {providerOff && (
        <div className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning" role="status">
          {t("flexy.off_notice")}
        </div>
      )}

      <FilterPills<string>
        options={[["", t("f.all")], ...FLEXY_ORDER_STATUSES.map((s): [string, string] => [s, t(`flexy.status_${s}`)])]}
        value={filters.status ?? ""}
        onChange={(v) => go({ status: v || undefined, ...draft })}
      />
      <form
        className="flex flex-wrap items-end gap-3 mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          go({ ...draft });
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-semibold text-text min-w-[220px] flex-1 max-w-xs">
          {t("wallets.q")}
          <input className={fInput} dir="auto" maxLength={80} value={draft.q} onChange={set("q")} placeholder={t("flexy.search")} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-text">
          {t("flexy.kind")}
          <select className={fInput} value={draft.kind} onChange={set("kind")}>
            <option value="">{t("f.all")}</option>
            {FLEXY_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`flexy.kind_${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-text">
          {t("ledger.from")}
          <input type="date" className={fInput} value={draft.from} onChange={set("from")} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-text">
          {t("ledger.to")}
          <input type="date" className={fInput} value={draft.to} onChange={set("to")} />
        </label>
        <Button type="submit">{t("ledger.apply")}</Button>
        {dirty && (
          <Button type="button" variant="ghost" onClick={() => router.push(pathname)}>
            {t("ledger.reset")}
          </Button>
        )}
      </form>

      {error ? (
        <LoadError t={t} error={error} />
      ) : (
        <div className="mb-7">
          <DataTable columns={columns} data={rows} empty={t("flexy.empty")} enablePagination={false} enableSorting={false} />
          <Pagination base="/blink-cash/flexy" query={rest} page={page} total={total} size={FLEXY_PAGE} />
        </div>
      )}

      {settings && <SettingsCard t={t} settings={settings} />}
    </>
  );
}
