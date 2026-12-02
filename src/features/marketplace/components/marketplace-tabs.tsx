"use client";

import { useTranslations } from "next-intl";
import { SubNav } from "@/components/ui";

export function MarketplaceTabs({ counts }: { counts: { stores: number; products: number; categories: number } }) {
  const t = useTranslations("marketplace");
  return (
    <SubNav
      items={[
        { href: "/marketplace", label: t("stores"), icon: "store", count: counts.stores.toLocaleString() },
        { href: "/marketplace/products", label: t("products"), icon: "package", count: counts.products.toLocaleString() },
        { href: "/marketplace/categories", label: t("categories"), icon: "grid", count: counts.categories.toLocaleString() },
      ]}
    />
  );
}
