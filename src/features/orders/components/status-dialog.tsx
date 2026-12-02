"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { changeStatusAction } from "@/app/d/orders/action";
import { REASON_MIN, statusTargets, type OrderContext } from "../staff";
import { DialogFooter, ErrorLine, Field, textArea, useErrorText } from "./dialog-parts";

export function StatusDialog({ orderId, ctx, onClose, onDone }: { orderId: string; ctx: OrderContext; onClose: () => void; onDone: () => void }) {
  const status = ctx.status;
  const t = useTranslations("orders");
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const targets = statusTargets(ctx);
  const label = (s: string) => (t.has(`statuses.${s}` as never) ? t(`statuses.${s}` as never) : s.replace(/_/g, " "));
  const { register, handleSubmit, formState } = useForm<{ status: string; reason: string }>({ defaultValues: { status: targets[0] ?? "", reason: "" } });

  const submit = handleSubmit(async (v) => {
    setError(null);
    const res = await changeStatusAction(orderId, { status: v.status, reason: v.reason, expectedStatus: status });
    if (res.ok) return onDone();
    setError(errorText(res.code, res.error));
  });

  return (
    <Modal open onClose={onClose} title={t("staff.status.title")}>
      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-[13px] text-subtext">{t("staff.status.body", { status: label(status) })}</p>
        <Field label={t("staff.status.new_status")} htmlFor="status-new">
          <select id="status-new" className={fInput} {...register("status", { required: true })}>
            {targets.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("staff.status.reason")} htmlFor="status-reason" error={formState.errors.reason ? t("staff.reason_min", { n: REASON_MIN }) : undefined}>
          <textarea id="status-reason" rows={3} className={textArea} aria-invalid={!!formState.errors.reason} {...register("reason", { validate: (v) => v.trim().length >= REASON_MIN })} />
        </Field>
        <ErrorLine message={error} />
        <DialogFooter onClose={onClose} busy={formState.isSubmitting} submitLabel={t("staff.status.submit")} closeLabel={t("staff.keep")} />
      </form>
    </Modal>
  );
}
