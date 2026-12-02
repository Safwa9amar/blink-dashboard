"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button, Modal, fInput } from "@/components/ui";
import { changeReferral } from "@/app/d/referrals/action";
import { MIN_REASON, validateReason, type ReferralAction, type ReferralRow } from "../logic";

export function ActionDialog({
  target,
  onClose,
}: {
  target: { row: ReferralRow; action: ReferralAction } | null;
  onClose: () => void;
}) {
  const t = useTranslations("referrals");
  return (
    <Modal open={!!target} onClose={onClose} title={target ? t(`actions.${target.action}_title` as never) : ""}>
      {target && <Body key={`${target.row.id}:${target.action}`} target={target} onClose={onClose} />}
    </Modal>
  );
}

function Body({ target, onClose }: { target: { row: ReferralRow; action: ReferralAction }; onClose: () => void }) {
  const t = useTranslations("referrals");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setError: setFieldError, formState: { errors } } = useForm<{ reason: string }>({
    defaultValues: { reason: "" },
    resolver: (async (values) => {
      const m = validateReason(values.reason ?? "");
      return m ? { values: {}, errors: { reason: { type: "validate", message: m } } } : { values, errors: {} };
    }) as Resolver<{ reason: string }>,
  });
  const { row, action } = target;

  const submit = handleSubmit(({ reason }) => {
    setError(null);
    start(async () => {
      const r = await changeReferral(row.id, action, reason);
      if (r.error === null) {
        onClose();
        router.refresh();
        return;
      }
      if ("fieldErrors" in r && r.fieldErrors?.reason) setFieldError("reason", { message: r.fieldErrors.reason });
      setError(r.error);
    });
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-text" dir="auto">
        {t(`actions.${action}_desc` as never, { referrer: row.referrer.name || row.referrer.phone, friend: row.friend?.name || row.friend?.phone || "—" } as never)}
      </p>
      <div>
        <label htmlFor="ref-reason" className="block text-xs font-semibold text-text mb-1.5">
          {t("actions.reason")}
        </label>
        <textarea id="ref-reason" className={`${fInput} min-h-[80px]`} dir="auto" autoFocus {...register("reason")} />
        {errors.reason?.message && <p className="text-danger text-xs mt-1">{t(`errors.${errors.reason.message}` as never, { n: MIN_REASON } as never)}</p>}
      </div>
      {error && error !== "validation" && (
        <p className="rounded-lg bg-danger-light text-danger text-sm px-3 py-2" role="alert">
          {t(`errors.${error}` as never)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("actions.close")}
        </Button>
        <Button type="submit" variant={action === "cancel" ? "danger" : "primary"} loading={pending}>
          {t(`actions.${action}` as never)}
        </Button>
      </div>
    </form>
  );
}
