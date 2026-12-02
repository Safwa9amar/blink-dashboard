import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { PerkEditor, tabFor } from "@/features/challenges";
import { loadPerks } from "../../data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("challenges");
}

export default async function Page({ params }: { params: Promise<{ tab: string; id: string }> }) {
  await requirePathAccess("/challenges");
  const { tab: slug, id } = await params;
  const tab = tabFor(slug);
  if (!tab) notFound();
  if (id === "new") return <PerkEditor slug={tab.slug} audience={tab.audience} kind={tab.kind} />;
  const data = await loadPerks(tab);
  if (data.pending) return <PerkEditor slug={tab.slug} audience={tab.audience} kind={tab.kind} pending />;
  if (data.kind === "challenges") {
    const challenge = data.rows.find((r) => r.id === id);
    if (!challenge) notFound();
    return <PerkEditor slug={tab.slug} audience={tab.audience} kind="challenges" challenge={challenge} />;
  }
  const benefit = data.rows.find((r) => r.id === id);
  if (!benefit) notFound();
  return <PerkEditor slug={tab.slug} audience={tab.audience} kind="benefits" benefit={benefit} />;
}
