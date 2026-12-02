"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, DashIcon } from "@/components/ui";
import type { TimelineEntry } from "../detail";
import { attentionFor, availableActions, type OrderContext } from "../staff";

/** Says why the order needs a person now (the Live ops rules) and offers the obvious next step. */
export function AttentionBanner({
  ctx,
  timeline,
  role,
  onOffer,
}: {
  ctx: OrderContext;
  timeline: TimelineEntry[];
  role: string | null;
  onOffer: () => void;
}) {
  const t = useTranslations("orders");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const a = attentionFor(ctx, timeline, now);
  if (!a) return null;
  const danger = a.severity === "danger";
  return (
    <div
      role="alert"
      className={`mb-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${danger ? "border-danger/30 bg-danger-light" : "border-warning/30 bg-warning-light"}`}
    >
      <DashIcon name="warn" className={`h-5 w-5 shrink-0 ${danger ? "text-danger" : "text-warning"}`} />
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-bold text-text">{t(`staff.banner.${a.rule}`, { n: a.minutes })}</p>
        {a.rule === "searching" && a.declined && <p className="text-[13px] text-subtext">{t("staff.banner.declined")}</p>}
      </div>
      {a.rule === "searching" && availableActions(ctx, role).offer && (
        <Button icon="bike" onClick={onOffer}>
          {t("staff.offer.button")}
        </Button>
      )}
    </div>
  );
}
