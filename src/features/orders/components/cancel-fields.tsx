"use client";

import type { UseFormRegister } from "react-hook-form";
import { useTranslations } from "next-intl";
import { fInput } from "@/components/ui/primitives";
import { CANCEL_REASONS, NOTE_MAX, type CancelReason } from "../staff";
import { Field, textArea } from "./dialog-parts";

export interface CancelValues {
  reason: CancelReason;
  note: string;
  notify: boolean;
}
export const CANCEL_DEFAULTS: CancelValues = { reason: "no_rider", note: "", notify: true };

/** Reason, note and notify: shared by the single and the bulk cancel dialogs. */
export function CancelFields({ register, idPrefix }: { register: UseFormRegister<CancelValues>; idPrefix: string }) {
  const t = useTranslations("orders");
  return (
    <>
      <Field label={t("staff.cancel.reason")} htmlFor={`${idPrefix}-reason`}>
        <select id={`${idPrefix}-reason`} className={fInput} {...register("reason", { required: true })}>
          {CANCEL_REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`staff.cancel.reasons.${r}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("staff.cancel.note")} htmlFor={`${idPrefix}-note`}>
        <textarea id={`${idPrefix}-note`} rows={2} maxLength={NOTE_MAX} className={textArea} {...register("note")} />
      </Field>
      <label className="flex items-center gap-2 text-[13px] text-text">
        <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" {...register("notify")} />
        {t("staff.cancel.notify")}
      </label>
    </>
  );
}
