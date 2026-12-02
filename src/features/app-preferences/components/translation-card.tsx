"use client";

import { useTranslations } from "next-intl";
import { Badge, Skeleton } from "@/components/ui";
import { APP_LANGS, type TranslationRow } from "../types";
import { dirFor } from "./use-format";
import { RowBadges } from "./status-badges";

/** One text of the list: its key and the four languages. Opens the editor. */
export function TranslationCard({ row, onOpen }: { row: TranslationRow; onOpen: () => void }) {
  const t = useTranslations("appPreferences");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-start rounded-xl border border-border bg-card px-4 py-3 hover:bg-card-hover transition-colors cursor-pointer"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <code dir="ltr" className="text-[12.5px] font-semibold text-text break-all">
          {row.key}
        </code>
        <RowBadges row={row} />
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 md:grid-cols-2">
        {APP_LANGS.map((lang) => {
          const cell = row.langs[lang];
          const shown = cell.draft?.value ?? cell.built_in;
          return (
            <div key={lang} className="flex items-baseline gap-2 min-w-0">
              <dt className="shrink-0">
                <Badge variant={cell.draft ? "primary" : "default"}>{lang}</Badge>
              </dt>
              <dd dir={dirFor(lang)} className={`text-[13px] line-clamp-2 break-words min-w-0 ${shown === null ? "text-subtext italic" : "text-text"}`}>
                {shown ?? t("translations.no_text")}
              </dd>
            </div>
          );
        })}
      </dl>
    </button>
  );
}

export function TranslationCardSkeletons({ count }: { count: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card px-4 py-3">
          <Skeleton className="mb-3 h-3.5 w-48" />
          <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 md:grid-cols-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
