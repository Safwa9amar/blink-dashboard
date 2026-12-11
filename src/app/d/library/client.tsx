"use client";

import { useTranslations } from "next-intl";
import { PageHeader, SubNav } from "@/components/ui";
import {
  ProductsTable,
  CategoriesList,
  ImageStudio,
  LibraryStats,
  deriveLibraryStats,
  EMPTY_FILTERS,
  type LibraryAggregates,
  type LibraryFilters,
  type LibraryProduct,
  type LibraryCategory,
} from "@/features/library";

// Renders the shared catalog chrome (header + stats + sub-nav) above the active
// list. The add/edit form pages live outside this view, so they stay focused.
export default function LibraryClient({
  tab,
  categories,
  aggregates,
  initialFilters = EMPTY_FILTERS,
  initialItems = [],
  initialTotal = 0,
  studioProduct = null,
  studioPhoto = 0,
}: {
  tab: "products" | "categories" | "studio";
  categories: LibraryCategory[];
  aggregates: LibraryAggregates;
  initialFilters?: LibraryFilters;
  initialItems?: LibraryProduct[];
  initialTotal?: number;
  studioProduct?: LibraryProduct | null;
  studioPhoto?: number;
}) {
  const t = useTranslations("library");
  const stats = deriveLibraryStats(aggregates, categories);

  const items = [
    {
      href: "/library",
      label: t("products"),
      icon: "package",
      count: String(stats.totalProducts),
    },
    {
      href: "/library/categories",
      label: t("categories"),
      icon: "grid",
      count: String(stats.categories),
    },
    { href: "/library/studio", label: t("studio.tab"), icon: "sparkles" },
  ];

  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />
      {/* The studio needs the room: it drops the stat row. */}
      {tab !== "studio" && (
        <div className="mb-6">
          <LibraryStats t={t} stats={stats} />
        </div>
      )}
      <SubNav items={items} />
      {tab === "studio" ? (
        <ImageStudio
          key={studioProduct?.id ?? "none"}
          t={t}
          initialProduct={studioProduct}
          initialPhoto={studioPhoto}
        />
      ) : tab === "categories" ? (
        <CategoriesList
          t={t}
          categories={categories}
          categoryCounts={aggregates.byCategory}
        />
      ) : (
        <ProductsTable
          t={t}
          categories={categories}
          initialFilters={initialFilters}
          initialItems={initialItems}
          initialTotal={initialTotal}
        />
      )}
    </div>
  );
}
