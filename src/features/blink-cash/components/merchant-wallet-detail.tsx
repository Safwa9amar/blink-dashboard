"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, Card, DashIcon, DataTable, Modal, StatCard, type Column } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { adjustMerchantWallet } from "@/app/d/blink-cash/flexy-action";
import { formatDA } from "../data";
import { formatDateTime, shortId, signedDA } from "../lib/format";
import { MERCHANT_WALLETS_PAGE } from "../lib/filters";
import { balanceAfter, type MerchantEntry, type MerchantWalletDetail } from "../lib/flexy";
import { available, signedAdjustment } from "../lib/statement";
import type { TFn } from "../types";
import { Field, Pagination } from "./ops-shared";

const KINDS = ["deposit", "topup_online", "adjustment", "flexy_purchase", "flexy_refund"];

/** Ledger label: staff credit / debit by the sign of an adjustment, otherwise the entry kind. */
function kindLabel(t: TFn, e: MerchantEntry): string {
  if (e.kind === "adjustment") return t(e.amount < 0 ? "mwallets.kind_staff_debit" : "mwallets.kind_staff_credit");
  return KINDS.includes(e.kind) ? t(`entry_kind.${e.kind}`) : e.kind;
}

/** Credit / Debit dialog: step 1 amount + reason, step 2 confirm with the resulting balance. */
function AdjustDialog({ t, userId, balance, open, onClose }: { t: TFn; userId: string; balance: number; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={t("mwallets.adjust")}>
      <AdjustBody t={t} userId={userId} balance={balance} onClose={onClose} />
    </Modal>
  );
}

function AdjustBody({ t, userId, balance, onClose }: { t: TFn; userId: string; balance: number; onClose: () => void }) {
  const [direction, setDirection] = useState<"credit" | "debit">("credit");
  const [amountRaw, setAmountRaw] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const signed = signedAdjustment(direction, amountRaw);
  const valid = signed !== null && reason.trim().length >= 3;
  const next = signed === null ? null : balanceAfter(balance, signed);

  function submit() {
    if (signed === null) return;
    setError(null);
    start(async () => {
      const res = await adjustMerchantWallet(userId, signed, reason);
      if (res.ok) onClose();
      else {
        setError(res.error);
        setConfirming(false);
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || pending) return;
        if (!confirming) setConfirming(true);
        else submit();
      }}
    >
      {!confirming ? (
        <>
          <p className="text-[13px] text-subtext mb-4">{t("mwallets.adjust_desc")}</p>
          <Field label={t("wallet.direction")}>
            <select className={fInput} value={direction} onChange={(e) => setDirection(e.target.value as "credit" | "debit")}>
              <option value="credit">{t("wallet.credit")}</option>
              <option value="debit">{t("wallet.debit")}</option>
            </select>
          </Field>
          <Field label={t("col.amount")} hint="DA">
            <input className={fInput} dir="ltr" inputMode="decimal" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} />
          </Field>
          <Field label={t("tx.reason")} hint={t("tx.reason_hint")}>
            <textarea className={`${fInput} min-h-20`} dir="auto" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </>
      ) : (
        <div className="mb-4 rounded-xl border border-border bg-muted px-4 py-3 text-sm space-y-1.5">
          <p className="font-semibold text-text">{t("mwallets.confirm_title")}</p>
          <p className="text-subtext">
            {t("mwallets.confirm_line", { change: signed === null ? "" : signedDA(signed), balance: formatDA(balance) })}
          </p>
          <p className="text-text">
            {t("mwallets.new_balance")} <span className="font-mono font-bold">{next === null ? "" : formatDA(next)}</span>
          </p>
          {next !== null && next < 0 && <p className="text-danger text-xs">{t("mwallets.negative_warn")}</p>}
          <p className="text-xs text-subtext" dir="auto">
            {reason.trim()}
          </p>
        </div>
      )}
      {error && (
        <p className="text-sm text-danger mb-3" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2.5">
        <Button type="button" variant="secondary" onClick={confirming ? () => setConfirming(false) : onClose} disabled={pending}>
          {confirming ? t("mwallets.back_edit") : t("cancel")}
        </Button>
        <Button type="submit" variant={direction === "debit" && confirming ? "danger" : "primary"} loading={pending} disabled={!valid}>
          {confirming ? t("wallet.adjust_confirm") : t("mwallets.review_adjust")}
        </Button>
      </div>
    </form>
  );
}

export function MerchantWalletDetailView({ detail, page }: { detail: MerchantWalletDetail; page: number }) {
  const t = useTranslations("blink_cash") as unknown as TFn;
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const { merchant, entries } = detail;
  const frozen = detail.status === "frozen";

  const columns: Column<MerchantEntry>[] = [
    { key: "created_at", label: t("col.when"), render: (e) => <span className="text-subtext whitespace-nowrap">{formatDateTime(e.createdAt, locale)}</span> },
    { key: "kind", label: t("wallet.col_kind"), render: (e) => <Badge variant={e.kind === "flexy_purchase" ? "info" : e.kind === "adjustment" ? "warning" : "default"}>{kindLabel(t, e)}</Badge> },
    {
      key: "memo",
      label: t("wallet.col_memo"),
      render: (e) => (
        <div className="min-w-[120px]">
          {e.refId && <p className="font-mono text-xs text-subtext">{shortId(e.refId)}</p>}
          {e.memo && (
            <p className="text-xs text-subtext" dir="auto">
              {e.memo}
            </p>
          )}
          {e.actorName && <p className="text-xs text-subtext">{t("wallet.by", { name: e.actorName })}</p>}
        </div>
      ),
    },
    {
      key: "amount",
      label: t("col.amount"),
      render: (e) => <span className={`font-mono font-semibold whitespace-nowrap ${e.amount < 0 ? "text-danger" : "text-success"}`}>{signedDA(e.amount)}</span>,
    },
    { key: "balance", label: t("wallet.col_balance"), render: (e) => <span className="font-mono whitespace-nowrap">{formatDA(e.balanceAfter)}</span> },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Link href="/blink-cash/merchant-wallets" className="inline-flex items-center gap-1.5 text-[13px] text-subtext hover:text-text">
          <DashIcon name="chevron-left" className="w-4 h-4 rtl:-scale-x-100" />
          {t("mwallets.back")}
        </Link>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-text" dir="auto">
            {merchant.name ?? shortId(merchant.userId)}
          </h2>
          {merchant.phone && (
            <p className="text-xs text-subtext" dir="ltr">
              {merchant.phone}
            </p>
          )}
          {merchant.stores.length > 0 && (
            <p className="text-xs text-subtext" dir="auto">
              {merchant.stores.map((s) => s.name).join(", ")}
            </p>
          )}
        </div>
        <Badge variant={frozen ? "danger" : "success"}>{t(`wallet.status_${detail.status}`)}</Badge>
        <div className="ms-auto">
          <Button variant="secondary" icon="dollar" onClick={() => setOpen(true)}>
            {t("mwallets.adjust")}
          </Button>
        </div>
      </div>
      <AdjustDialog t={t} userId={merchant.userId} balance={detail.balance} open={open} onClose={() => setOpen(false)} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        <StatCard label={t("wallet.balance")} value={formatDA(detail.balance)} variant="primary" icon="wallet" />
        <StatCard label={t("wallet.held")} value={formatDA(detail.held)} variant="warning" icon="bank" />
        <StatCard label={t("wallet.available")} value={formatDA(available(detail.balance, detail.held))} variant="success" icon="trending" />
      </div>

      <Card title={t("wallet.statement")} description={t("mwallets.statement_desc")}>
        <DataTable columns={columns} data={entries} empty={t("wallet.statement_empty")} enablePagination={false} enableSorting={false} />
        <Pagination base={`/blink-cash/merchant-wallets/${merchant.userId}`} query={{}} page={page} total={detail.total} size={MERCHANT_WALLETS_PAGE} />
      </Card>
    </>
  );
}
