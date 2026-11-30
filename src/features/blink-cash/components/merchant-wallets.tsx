"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, DataTable, FilterPills, type Column } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { formatDA } from "../data";
import { formatDateTime } from "../lib/format";
import { MERCHANT_WALLETS_PAGE, toQuery, type MerchantWalletFilters } from "../lib/filters";
import type { MerchantWalletRow } from "../lib/flexy";
import type { TFn } from "../types";
import { LoadError, Pagination } from "./ops-shared";

export function MerchantWallets({ rows, total, filters, error }: { rows: MerchantWalletRow[]; total: number; filters: MerchantWalletFilters; error?: string }) {
  const t = useTranslations("blink_cash") as unknown as TFn;
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(filters.q);
  const { page, ...rest } = filters;

  const columns: Column<MerchantWalletRow>[] = [
    {
      key: "name",
      label: t("mwallets.col_merchant"),
      render: (r) => (
        <div className="min-w-[140px]">
          <Link href={`/blink-cash/merchant-wallets/${r.userId}`} className="font-semibold text-primary hover:underline" dir="auto">
            {r.name ?? r.userId.slice(0, 8)}
          </Link>
          {r.phone && (
            <p className="text-xs text-subtext" dir="ltr">
              {r.phone}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "stores",
      label: t("mwallets.col_stores"),
      render: (r) => (
        <span className="text-[13px]" dir="auto">
          {r.stores.length ? r.stores.map((s) => s.name).join(", ") : "—"}
        </span>
      ),
    },
    { key: "balance", label: t("wallet.balance"), render: (r) => <span className="font-mono font-semibold whitespace-nowrap">{formatDA(r.balance)}</span> },
    { key: "held", label: t("wallet.held"), render: (r) => <span className="font-mono text-subtext whitespace-nowrap">{formatDA(r.held)}</span> },
    {
      key: "status",
      label: t("col.status"),
      render: (r) => <Badge variant={r.status === "frozen" ? "danger" : "success"}>{t(`wallet.status_${r.status}`)}</Badge>,
    },
    { key: "last", label: t("wallets.col_activity"), render: (r) => <span className="text-subtext whitespace-nowrap">{formatDateTime(r.lastEntryAt, locale)}</span> },
    { key: "spent", label: t("mwallets.col_flexy_30d"), render: (r) => <span className="font-mono whitespace-nowrap">{formatDA(r.flexySpent30d)}</span> },
  ];

  const go = (next: Record<string, string | undefined>) => router.push(`${pathname}?${toQuery({ ...rest, ...next })}`.replace(/\?$/, ""));

  return (
    <>
      <p className="text-[13px] text-subtext mb-4">{t("mwallets.desc")}</p>
      <FilterPills<string>
        options={[
          ["", t("f.all")],
          ["active", t("wallet.status_active")],
          ["frozen", t("wallet.status_frozen")],
        ]}
        value={filters.status ?? ""}
        onChange={(v) => go({ status: v || undefined, q: filters.q })}
      />
      <form
        className="flex items-end gap-3 mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: q.trim() || undefined });
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-semibold text-text min-w-[220px] flex-1 max-w-xs">
          {t("wallets.q")}
          <input className={fInput} dir="auto" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} placeholder={t("mwallets.search")} />
        </label>
        <Button type="submit">{t("ledger.apply")}</Button>
      </form>
      {error ? (
        <LoadError t={t} error={error} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={rows}
            empty={t("mwallets.empty")}
            enablePagination={false}
            enableSorting={false}
            rowHref={(r) => `/blink-cash/merchant-wallets/${r.userId}`}
          />
          <Pagination base="/blink-cash/merchant-wallets" query={rest} page={page} total={total} size={MERCHANT_WALLETS_PAGE} />
        </>
      )}
    </>
  );
}
