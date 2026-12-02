import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { StoresView, parseRange, rangeWindow, toStores } from "@/features/analytics";
import { callRpc } from "../data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("analytics", undefined, "meta_stores");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requirePathAccess("/analytics/stores");
  const win = rangeWindow(parseRange((await searchParams).range));
  const stores = await callRpc("analytics_stores", { p_from: win.from, p_to: win.to }, toStores);
  return <StoresView range={win.key} stores={stores} />;
}
