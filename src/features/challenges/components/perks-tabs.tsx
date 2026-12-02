"use client";

import { useTranslations } from "next-intl";
import { SubNav } from "@/components/ui";
import { TABS } from "../logic";

export function PerksTabs() {
  const t = useTranslations("challenges");
  const items = TABS.map((tab) => ({
    href: `/challenges/${tab.slug}`,
    label: t(`tabs.${tab.slug}` as never),
    icon: tab.kind === "challenges" ? "trending" : "gift",
    // No item is the parent route, so match each by prefix (edit pages stay on their tab).
    exact: false,
  }));
  return <SubNav items={items} />;
}
