"use client";

import { useTranslations } from "next-intl";
import { StatCard, StatGrid } from "@/components/ui";
import type { OrderCounts } from "../list";

/** Four stat cards from admin_order_counts(). */
export function OrderStats({ counts }: { counts: OrderCounts }) {
  const t = useTranslations("orders");
  const m = counts.medianRiderMin;
  const y = counts.medianRiderMinYesterday;
  const delta = m !== null && y !== null ? Math.round((y - m) * 10) / 10 : null;
  const medianSub =
    delta === null ? undefined : delta > 0 ? t("list.stats.faster", { n: delta }) : delta < 0 ? t("list.stats.slower", { n: -delta }) : t("list.stats.same");
  return (
    <StatGrid cols={4}>
      <StatCard label={t("list.stats.active")} icon="package" variant="primary" value={counts.active} change={t("list.stats.on_the_way", { n: counts.onTheWay })} />
      <StatCard label={t("list.stats.attention")} icon="warn" variant="danger" value={counts.attention} change={t("list.stats.no_rider", { n: counts.noRider })} />
      <StatCard label={t("list.stats.median")} icon="clock" variant="info" value={m !== null ? t("detail.minutes", { n: m }) : "—"} change={medianSub} />
      <StatCard label={t("list.stats.today")} icon="trending" variant="success" value={counts.ordersToday} change={t("list.stats.canceled", { n: counts.canceledToday })} />
    </StatGrid>
  );
}
