"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { Button, Modal } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { compensateAction } from "@/app/d/orders/action";
import {
  COMPENSATION_KINDS,
  REASON_MIN,
  SUPER_ADMIN_LIMIT,
  compensationPreview,
  type CompensationKind,
  type CompensationOrder,
} from "../staff";
import { DialogFooter, ErrorLine, Field, textArea, useErrorText } from "./dialog-parts";

interface Values {
  kind: CompensationKind;
  items: string[];
  amount: string;
  reason: string;
}

export interface CompensationItem {
  name: string;
  quantity: string;
  total: number;
}

/**
 * Compensation is a coupon for the customer (orders are cash, there is no wallet), so no
 * money moves. The amount shown is a preview: the server recomputes it from the order.
 */
export function CompensateDialog({
  orderId,
  order,
  items,
  role,
  onClose,
  onDone,
}: {
  orderId: string;
  order: CompensationOrder;
  items: CompensationItem[];
  role: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const locale = useLocale();
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  // One key per opening: a double submit or a retry can never issue a second coupon.
  const [key] = useState(() => crypto.randomUUID());
  const [issued, setIssued] = useState<{ code: string; amount: number } | null>(null);
  const { register, handleSubmit, control, formState } = useForm<Values>({ defaultValues: { kind: "full", items: [], amount: "", reason: "" } });
  const da = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 2 })} ${tc("da")}`;

  const kind = useWatch({ control, name: "kind" });
  const picked = useWatch({ control, name: "items" });
  const amountText = useWatch({ control, name: "amount" });
  const customAmount = amountText.trim() === "" ? null : Number(amountText.replace(",", "."));
  const preview = compensationPreview(order, { kind, itemIndexes: picked.map(Number), amount: customAmount });
  const blockedBySuper = preview.needsSuperAdmin && role !== "super_admin";
  const problem = preview.problem ? t(`staff.compensate.problems.${preview.problem}`, { max: preview.remaining !== null ? da(preview.remaining) : "" }) : null;

  const submit = handleSubmit(async (v) => {
    setError(null);
    if (preview.problem || blockedBySuper) return;
    const res = await compensateAction(orderId, {
      kind: v.kind,
      itemIndexes: v.kind === "items" ? v.items.map(Number) : undefined,
      amount: v.kind === "custom" ? customAmount : undefined,
      reason: v.reason,
      idempotencyKey: key,
    });
    if (res.ok) return setIssued({ code: res.data.coupon_code, amount: res.data.amount });
    setError(errorText(res.code, res.error));
  });

  if (issued) {
    return (
      <Modal open onClose={onDone} title={t("staff.compensate.issued_title")}>
        <p className="text-[13px] text-subtext" role="status">
          {t("staff.compensate.issued_body", { amount: da(issued.amount) })}
        </p>
        <p dir="ltr" className="mt-3 select-all rounded-xl bg-card-hover px-4 py-3 text-center font-mono text-lg font-bold text-primary">
          {issued.code}
        </p>
        <div className="mt-5 flex justify-end">
          <Button onClick={onDone}>{t("staff.close")}</Button>
        </div>
      </Modal>
    );
  }

  const kindLabel: Record<CompensationKind, string> = {
    full: t("staff.compensate.kinds.full"),
    items: t("staff.compensate.kinds.items"),
    delivery_fee: t("staff.compensate.kinds.delivery_fee"),
    custom: t("staff.compensate.kinds.custom"),
  };

  return (
    <Modal open onClose={onClose} title={t("staff.compensate.title")} widthClassName="max-w-lg">
      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-[13px] text-subtext">{t("staff.compensate.body")}</p>
        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-text">{t("staff.compensate.kind")}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {COMPENSATION_KINDS.map((k) => (
              <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px] text-text has-[:checked]:border-primary has-[:checked]:bg-soft-pink">
                <input type="radio" value={k} className="accent-[var(--primary)]" {...register("kind")} />
                {kindLabel[k]}
              </label>
            ))}
          </div>
        </fieldset>

        {kind === "items" && (
          <fieldset className="mb-4">
            <legend className="mb-1.5 text-xs font-semibold text-text">{t("staff.compensate.pick_items")}</legend>
            <ul className="max-h-44 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {items.map((it, i) => (
                <li key={i}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] text-text">
                    <input type="checkbox" value={String(i)} className="h-4 w-4 accent-[var(--primary)]" {...register("items")} />
                    <span className="min-w-0 flex-1 truncate">{it.name || "—"}</span>
                    <span className="text-xs text-subtext tabular-nums">×{it.quantity}</span>
                    <span className="tabular-nums">{da(it.total)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        {kind === "custom" && (
          <Field label={t("staff.compensate.amount")} htmlFor="comp-amount">
            <input id="comp-amount" inputMode="decimal" dir="ltr" className={fInput} placeholder="0" {...register("amount")} />
          </Field>
        )}

        <Field label={t("staff.compensate.reason")} htmlFor="comp-reason" error={formState.errors.reason ? t("staff.reason_min", { n: REASON_MIN }) : undefined}>
          <textarea id="comp-reason" rows={2} className={textArea} aria-invalid={!!formState.errors.reason} {...register("reason", { validate: (v) => v.trim().length >= REASON_MIN })} />
        </Field>

        <div className="rounded-xl bg-card-hover px-4 py-3" aria-live="polite">
          <p className="text-xs text-subtext">{t("staff.compensate.preview")}</p>
          <p className="text-xl font-bold tabular-nums text-text">{da(preview.amount)}</p>
          <p className="mt-1 text-xs text-subtext">
            {t("staff.compensate.coupon_note")}
            {preview.remaining !== null && ` ${t("staff.compensate.remaining", { amount: da(preview.remaining) })}`}
          </p>
          {problem && <p className="mt-1 text-xs text-danger">{problem}</p>}
          {preview.needsSuperAdmin && (
            <p className="mt-1 text-xs text-warning">{t("staff.compensate.super_admin", { limit: da(SUPER_ADMIN_LIMIT) })}</p>
          )}
        </div>
        <ErrorLine message={error} />
        <DialogFooter
          onClose={onClose}
          busy={formState.isSubmitting}
          disabled={!!preview.problem || blockedBySuper}
          submitLabel={t("staff.compensate.submit")}
          closeLabel={t("staff.keep")}
        />
      </form>
    </Modal>
  );
}
