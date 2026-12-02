"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui";
import { addNoteAction } from "@/app/d/orders/action";
import { NOTE_MAX } from "../staff";
import { DialogFooter, ErrorLine, Field, textArea, useErrorText } from "./dialog-parts";

export function NoteDialog({ orderId, onClose, onDone }: { orderId: string; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("orders");
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<{ text: string }>({ defaultValues: { text: "" } });

  const submit = handleSubmit(async (v) => {
    setError(null);
    const res = await addNoteAction(orderId, { text: v.text });
    if (res.ok) return onDone();
    setError(errorText(res.code, res.error));
  });

  return (
    <Modal open onClose={onClose} title={t("staff.note.title")}>
      <form onSubmit={submit} noValidate>
        <Field label={t("staff.note.label")} htmlFor="note-text" error={formState.errors.text ? t("staff.note.required") : undefined}>
          <textarea id="note-text" rows={4} maxLength={NOTE_MAX} className={textArea} aria-invalid={!!formState.errors.text} {...register("text", { validate: (v) => v.trim().length > 0 })} />
        </Field>
        <p className="-mt-2 text-xs text-subtext">{t("staff.note.hint")}</p>
        <ErrorLine message={error} />
        <DialogFooter onClose={onClose} busy={formState.isSubmitting} submitLabel={t("staff.note.submit")} closeLabel={t("staff.keep")} />
      </form>
    </Modal>
  );
}
