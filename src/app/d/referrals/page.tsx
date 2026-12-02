import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { ReferralsView, parseFilters } from "@/features/referrals";
import { loadReferrals } from "./data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("referrals");
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePathAccess("/referrals");
  const filters = parseFilters(await searchParams);
  const data = await loadReferrals(filters);
  return <ReferralsView data={data} filters={filters} />;
}
