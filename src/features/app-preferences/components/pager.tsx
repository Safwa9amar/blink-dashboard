"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import type { Pagination } from "../types";

export function Pager({ pagination, onPage }: { pagination: Pagination; onPage: (page: number) => void }) {
  const t = useTranslations("appPreferences.common");
  const pages = Math.max(1, Math.ceil(pagination.total / pagination.limit));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="text-[13px] text-subtext">{t("page_of", { page: pagination.page, pages })}</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>
          {t("previous")}
        </Button>
        <Button variant="secondary" size="sm" disabled={pagination.page >= pages} onClick={() => onPage(pagination.page + 1)}>
          {t("next")}
        </Button>
      </div>
    </div>
  );
}
