import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { PerkListView, tabFor } from "@/features/challenges";
import { loadPerks } from "../data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("challenges");
}

export default async function Page({ params }: { params: Promise<{ tab: string }> }) {
  await requirePathAccess("/challenges");
  const tab = tabFor((await params).tab);
  if (!tab) notFound();
  const data = await loadPerks(tab);
  return <PerkListView slug={tab.slug} audience={tab.audience} data={data} />;
}
