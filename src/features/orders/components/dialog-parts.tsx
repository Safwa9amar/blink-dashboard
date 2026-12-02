"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import type { StaffErrorCode } from "../staff";

/** Translates a staff error code ("stale", "final", "not_final", "checkout", "needs_super_admin", …). */
export function useErrorText() {
  const t = useTranslations("orders");
  return (code: StaffErrorCode, fallback?: string) => {
    const key = `staff.errors.${code}`;
    return t.has(key as never) ? t(key as never) : (fallback ?? t("staff.errors.generic"));
  };
}

export function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger-light px-3 py-2 text-[13px] text-danger">
      {message}
    </p>
  );
}

export function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-text">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function DialogFooter({
  onClose,
  submitLabel,
  busy,
  disabled,
  danger,
  closeLabel,
}: {
  onClose: () => void;
  submitLabel: string;
  busy: boolean;
  disabled?: boolean;
  danger?: boolean;
  closeLabel: string;
}) {
  return (
    <div className="mt-5 flex flex-wrap justify-end gap-2.5">
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
        {closeLabel}
      </Button>
      <Button type="submit" variant={danger ? "danger" : "primary"} loading={busy} disabled={disabled}>
        {submitLabel}
      </Button>
    </div>
  );
}

export const textArea =
  "w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] text-text outline-none focus:border-primary placeholder:text-subtext";
