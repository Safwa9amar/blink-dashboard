"use client";

import { useLocale, useTranslations } from "next-intl";
import { StatCard } from "@/components/ui";
import { changePct, changePoints, fmtDec } from "../lib/metrics";

type Kind = "pct" | "points";

/** A KPI with its change against the previous period; "worse" flips the colour for lower-is-better. */
export function Kpi({
  label,
  value,
  current,
  previous,
  icon,
  kind = "pct",
  lowerIsBetter = false,
}: {
  label: string;
  value: string;
  current: number;
  previous: number;
  icon: string;
  kind?: Kind;
  lowerIsBetter?: boolean;
}) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const delta = kind === "pct" ? changePct(current, previous) : previous > 0 || current > 0 ? changePoints(current, previous) : null;
  let change = t("change.none");
  let variant: "success" | "danger" | "default" = "default";
  if (delta != null) {
    const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
    const v = `${sign}${fmtDec(Math.abs(delta), locale)}`;
    change = kind === "pct" ? t("change.pct", { value: v }) : t("change.points", { value: v });
    if (delta !== 0) variant = (delta > 0) !== lowerIsBetter ? "success" : "danger";
  }
  return <StatCard label={label} value={value} icon={icon} change={change} variant={variant} />;
}
