import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { RidersView, parseRange, rangeWindow, toRiders } from "@/features/analytics";
import { callRpc } from "../data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("analytics", undefined, "meta_riders");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requirePathAccess("/analytics/riders");
  const win = rangeWindow(parseRange((await searchParams).range));
  const riders = await callRpc("analytics_riders", { p_from: win.from, p_to: win.to }, toRiders);
  return <RidersView range={win.key} riders={riders} />;
}
