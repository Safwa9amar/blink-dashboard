import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { OverviewView, parseRange, parseWilaya, rangeWindow, toOverview, toRetention } from "@/features/analytics";
import { WILAYA_OPTIONS } from "@/features/pricing";
import { callRpc } from "./data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("analytics");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; wilaya?: string }> }) {
  await requirePathAccess("/analytics");
  const sp = await searchParams;
  const win = rangeWindow(parseRange(sp.range));
  const raw = parseWilaya(sp.wilaya);
  const wilaya = WILAYA_OPTIONS.some((w) => w.code === raw) ? raw : "";
  const [overview, retention] = await Promise.all([
    callRpc("analytics_overview", { p_from: win.from, p_to: win.to, p_wilaya: wilaya || null }, toOverview),
    callRpc("analytics_retention", { p_months: 6 }, toRetention),
  ]);
  return <OverviewView window={win} wilaya={wilaya} overview={overview} retention={retention} />;
}
