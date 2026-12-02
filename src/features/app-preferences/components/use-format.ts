"use client";

import { useCallback } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { AppLang, Problem } from "../types";

/** "Dec 2, 2026, 10:30 AM" in the dashboard language. */
export function useWhen() {
  const format = useFormatter();
  return useCallback((iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }), [format]);
}

/** The server's problem, said in words ("Placeholders must match... missing {{name}}"). */
export function useProblemText() {
  const t = useTranslations("appPreferences.problems");
  return useCallback(
    (p: Problem) => {
      if (p.code !== "placeholders") return t(p.code);
      const names = (list?: string[]) => (list ?? []).map((n) => `{{${n}}}`).join(", ");
      const parts = [t("placeholders")];
      if (p.missing?.length) parts.push(t("placeholders_missing", { names: names(p.missing) }));
      if (p.extra?.length) parts.push(t("placeholders_extra", { names: names(p.extra) }));
      return parts.join(" ");
    },
    [t],
  );
}

export const dirFor = (lang: AppLang) => (lang === "ar" ? "rtl" : "ltr");
