import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { PosUsageView, parseQuery } from "@/features/pos-usage";
import { loadPosUsage } from "./data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("posUsage");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; store?: string }> }) {
  await requirePathAccess("/pos-usage");
  const query = parseQuery(await searchParams);
  const load = await loadPosUsage(query);
  return <PosUsageView query={query} load={load} />;
}
