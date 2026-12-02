"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { rowFlags } from "../warnings";
import type { TranslationRow } from "../types";

export function Flags({ unpublished, builtInChanged, removed }: { unpublished?: boolean; builtInChanged?: boolean; removed?: boolean }) {
  const t = useTranslations("appPreferences.badges");
  return (
    <>
      {removed && <Badge variant="danger">{t("removed")}</Badge>}
      {unpublished && <Badge variant="warning">{t("unpublished")}</Badge>}
      {builtInChanged && <Badge variant="info">{t("built_in_changed")}</Badge>}
    </>
  );
}

export function RowBadges({ row }: { row: TranslationRow }) {
  const f = rowFlags(row);
  return <Flags unpublished={f.unpublished} builtInChanged={f.builtInChanged} removed={f.removed} />;
}
