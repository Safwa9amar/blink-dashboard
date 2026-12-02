"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui";
import { cancelOrderAction } from "@/app/d/orders/action";
import { CANCEL_DEFAULTS, CancelFields, type CancelValues } from "./cancel-fields";
import { DialogFooter, ErrorLine, useErrorText } from "./dialog-parts";

export function CancelDialog({
  orderId,
  status,
  checkout,
  onClose,
  onDone,
}: {
  orderId: string;
  status: string;
  /** Part of a multi-store checkout: only this store's order is canceled. */
  checkout: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("orders");
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<CancelValues>({ defaultValues: CANCEL_DEFAULTS });

  const submit = handleSubmit(async (v) => {
    setError(null);
    const res = await cancelOrderAction(orderId, { reason: v.reason, note: v.note, notify: v.notify, expectedStatus: status });
    if (res.ok) return onDone();
    setError(errorText(res.code, res.error));
  });

  return (
    <Modal open onClose={onClose} title={t("staff.cancel.title")}>
      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-[13px] text-subtext">{t("staff.cancel.body")}</p>
        {checkout && <p className="mb-4 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-warning">{t("staff.cancel.checkout_note")}</p>}
        <CancelFields register={register} idPrefix="cancel" />
        <ErrorLine message={error} />
        <DialogFooter onClose={onClose} busy={formState.isSubmitting} danger submitLabel={t("staff.cancel.submit")} closeLabel={t("staff.keep")} />
      </form>
    </Modal>
  );
}
