"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button, Modal } from "@/components/ui";

/** A small yes/no dialog. The caller owns `loading` and `error` (the result of the action it runs). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  loading,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("appPreferences");
  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} title={title}>
      <div className="text-[13px] text-subtext space-y-2">{children}</div>
      {error && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {t("common.cancel")}
        </Button>
        <Button onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
