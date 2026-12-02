"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDateTime } from "@/features/verification";
import { minutesBetween } from "../detail";
import { mergeTimeline, type StaffAction } from "../staff";
import type { TimelineEntry } from "../detail";

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** The order's own steps and the staff actions on one list, oldest first. */
export function StaffTimeline({
  createdAt,
  timeline,
  staff,
}: {
  createdAt: string;
  timeline: TimelineEntry[];
  staff: StaffAction[];
}) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const locale = useLocale();
  const duration = (min: number) => (min >= 60 ? t("detail.hours_minutes", { h: Math.floor(min / 60), m: min % 60 }) : t("detail.minutes", { n: min }));
  const label = (v: string) => (t.has(`statuses.${v}` as never) ? t(`statuses.${v}` as never) : v.replace(/_/g, " "));
  const da = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 2 })} ${tc("da")}`;

  const staffText = (a: StaffAction): string => {
    const who = a.actorName ?? t("staff.timeline.someone");
    switch (a.action) {
      case "offer":
        return t("staff.timeline.offer", { who, rider: str(a.details.rider_name) ?? "—" });
      case "offer_withdraw":
        return t("staff.timeline.offer_withdraw", { who });
      case "status":
        return t("staff.timeline.status", { who, status: label(str(a.details.to) ?? str(a.details.status) ?? "—") });
      case "cancel":
        return t("staff.timeline.cancel", { who });
      case "compensate":
        return t("staff.timeline.compensate", { who, amount: a.amount !== null ? da(a.amount) : "—" });
      case "note":
        return t("staff.timeline.note", { who });
    }
  };
  const staffExtra = (a: StaffAction): string | null =>
    [
      a.action === "compensate" ? str(a.details.coupon_code) : null,
      a.action === "cancel" && a.reason && t.has(`staff.cancel.reasons.${a.reason}` as never) ? t(`staff.cancel.reasons.${a.reason}` as never) : a.reason,
      a.action === "cancel" ? str(a.details.note) : null,
    ]
      .filter(Boolean)
      .join(" · ") || null;

  return (
    <ol className="space-y-3">
      {mergeTimeline(timeline, staff).map((e) => {
        if (e.kind === "order") {
          const after = minutesBetween(createdAt, e.at);
          return (
            <li key={e.key} className="flex items-start gap-3 text-[13px]">
              <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.step === "canceled" ? "bg-danger" : e.step === "delivered" ? "bg-success" : "bg-primary"}`} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-text">{t(`detail.steps.${e.step}`)}</p>
                <p className="text-xs text-subtext">{formatDateTime(e.at, locale)}</p>
              </div>
              {e.step !== "placed" && after !== null && <span className="whitespace-nowrap text-xs tabular-nums text-subtext">+{duration(after)}</span>}
            </li>
          );
        }
        const extra = staffExtra(e.action);
        return (
          <li key={e.key} className="flex items-start gap-3 text-[13px]">
            <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-info" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-text">{staffText(e.action)}</p>
              {extra && <p className="break-words text-xs text-subtext">{extra}</p>}
              <p className="text-xs text-subtext">{formatDateTime(e.at, locale)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
