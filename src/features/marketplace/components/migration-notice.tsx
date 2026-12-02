"use client";

import { useTranslations } from "next-intl";
import { DashIcon } from "@/components/ui";

/** Shown while the console analytics migration is not applied: lists fall back to a simpler query. */
export function MigrationNotice() {
  const t = useTranslations("marketplace");
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-border bg-warning-light px-4 py-3 mb-4 text-[13px] text-text">
      <DashIcon name="warn" className="w-4 h-4 mt-0.5 text-warning shrink-0" />
      <span>{t("migration_pending")}</span>
    </div>
  );
}
