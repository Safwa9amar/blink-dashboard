import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui";
import { PerksTabs } from "@/features/challenges";

export default async function ChallengesLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("challenges");
  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />
      <PerksTabs />
      {children}
    </div>
  );
}
