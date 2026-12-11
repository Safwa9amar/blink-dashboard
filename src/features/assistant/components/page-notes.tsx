"use client";

import { useTranslations } from "next-intl";
import { DashIcon } from "@/components/ui";
import type { PageNote } from "../types";

/** What the assistant did on the page during an answer (filled fields, opened a page). */
export function PageNotes({ notes }: { notes: PageNote[] | undefined }) {
  const t = useTranslations("assistant.page");
  if (!notes?.length) return null;
  return (
    <ul className="mt-2 space-y-1.5">
      {notes.map((n) => {
        const ok = n.kind === "fill" ? n.filled.length > 0 : n.ok;
        return (
          <li
            key={n.id}
            className={`rounded-xl border px-3 py-2 text-xs ${ok ? "border-border bg-muted text-text" : "border-danger/30 bg-danger-light text-danger"}`}
          >
            <div className="flex items-start gap-1.5 font-semibold">
              <DashIcon name={ok ? "check" : "warn"} className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${ok ? "text-success" : ""}`} />
              <span>
                {n.kind === "navigate"
                  ? n.ok
                    ? t("opened", { path: n.path })
                    : t("open_failed", { path: n.path })
                  : n.filled.length > 0
                    ? t("filled", { count: new Set(n.filled).size })
                    : t("fill_failed")}
              </span>
            </div>
            {n.kind === "fill" && n.filled.length > 0 && (
              <p dir="auto" className="mt-1 text-subtext">
                {[...new Set(n.filled)].join(" · ")}
              </p>
            )}
            {n.kind === "fill" && n.filled.length > 0 && n.failed.length > 0 && (
              <p dir="auto" className="mt-1 text-danger">
                {t("not_filled", { fields: [...new Set(n.failed)].join(" · ") })}
              </p>
            )}
            {n.kind === "fill" && n.filled.length > 0 && <p className="mt-1 text-subtext">{t("review_hint")}</p>}
          </li>
        );
      })}
    </ul>
  );
}
