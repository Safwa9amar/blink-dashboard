import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui";
import { requirePathAccess } from "@/lib/auth/staff";
import { MarketplaceTabs } from "@/features/marketplace";
import { getMarketplaceCounts } from "./queries";

export default async function MarketplaceLayout({ children }: { children: ReactNode }) {
  await requirePathAccess("/marketplace");
  const [t, counts] = await Promise.all([getTranslations("marketplace"), getMarketplaceCounts()]);
  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />
      <MarketplaceTabs counts={counts} />
      {children}
    </div>
  );
}
