"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Badge, Button, Modal } from "@/components/ui";
import { bulkCancelAction, type BulkCancelResult } from "@/app/d/orders/action";
import type { OrderRow } from "../list";
import { CANCEL_DEFAULTS, CancelFields, type CancelValues } from "./cancel-fields";
import { DialogFooter, ErrorLine, useErrorText } from "./dialog-parts";

/** Cancels up to 20 selected orders; every row keeps its own result. */
export function BulkCancelDialog({
  rows,
  skippedFinal,
  overLimit,
  onClose,
  onDone,
}: {
  rows: OrderRow[];
  skippedFinal: number;
  overLimit: number;
  onClose: () => void;
  /** Called with the ids that were canceled. */
  onDone: (canceled: string[]) => void;
}) {
  const t = useTranslations("orders");
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BulkCancelResult[] | null>(null);
  const { register, handleSubmit, formState } = useForm<CancelValues>({ defaultValues: CANCEL_DEFAULTS });
  const byId = new Map(rows.map((r) => [r.id, r]));

  const submit = handleSubmit(async (v) => {
    setError(null);
    const res = await bulkCancelAction(
      rows.map((r) => ({ id: r.id, expectedStatus: r.status })),
      { reason: v.reason, note: v.note, notify: v.notify },
    );
    if (res.code) return setError(errorText(res.code));
    setResults(res.results);
    onDone(res.results.filter((r) => r.ok).map((r) => r.id));
  });

  if (results) {
    const ok = results.filter((r) => r.ok).length;
    return (
      <Modal open onClose={onClose} title={t("staff.bulk.result_title")} widthClassName="max-w-lg">
        <p className="mb-3 text-[13px] text-subtext" role="status">
          {t("staff.bulk.result_summary", { ok, failed: results.length - ok })}
        </p>
        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {results.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
              <span className="font-mono font-semibold text-primary">#{byId.get(r.id)?.ref ?? r.id.slice(0, 6)}</span>
              <span className="min-w-0 flex-1 truncate text-subtext">{byId.get(r.id)?.storeName}</span>
              {r.ok ? <Badge variant="success">{t("staff.bulk.done")}</Badge> : <Badge variant="danger">{errorText(r.code ?? "generic")}</Badge>}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end">
          <Button onClick={onClose}>{t("staff.close")}</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={onClose} title={t("staff.bulk.title", { n: rows.length })}>
      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-[13px] text-subtext">{t("staff.bulk.body")}</p>
        {skippedFinal > 0 && <p className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-warning">{t("staff.bulk.skipped_final", { n: skippedFinal })}</p>}
        {overLimit > 0 && <p className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-warning">{t("staff.bulk.over_limit", { n: overLimit })}</p>}
        <CancelFields register={register} idPrefix="bulk" />
        <ErrorLine message={error} />
        <DialogFooter onClose={onClose} busy={formState.isSubmitting} danger disabled={rows.length === 0} submitLabel={t("staff.bulk.submit", { n: rows.length })} closeLabel={t("staff.keep")} />
      </form>
    </Modal>
  );
}
