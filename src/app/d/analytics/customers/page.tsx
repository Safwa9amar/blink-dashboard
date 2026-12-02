import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { CustomersView, parseRange, rangeWindow, toCustomers } from "@/features/analytics";
import { callRpc } from "../data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("analytics", undefined, "meta_customers");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requirePathAccess("/analytics/customers");
  const win = rangeWindow(parseRange((await searchParams).range));
  const report = await callRpc("analytics_customers", { p_from: win.from, p_to: win.to }, toCustomers);
  return <CustomersView range={win.key} report={report} />;
}
