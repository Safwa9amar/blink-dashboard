import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { CategoriesManager, canManageCategories, countBySlug, mapCategoryRow } from "@/features/marketplace";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("marketplace");
}

export default async function MarketplaceCategoriesPage() {
  const role = await requirePathAccess("/marketplace");
  const supabase = await createAdminClient();
  const [cats, stores] = await Promise.all([
    supabase.from("marketplace_categories").select("*").order("sort_order", { ascending: true }),
    supabase.from("stores").select("category_slugs").limit(10000),
  ]);
  const counts = countBySlug(((stores.data ?? []) as { category_slugs: string[] | null }[]).map((s) => s.category_slugs));
  const rows = ((cats.data ?? []) as Record<string, unknown>[]).map((r) => mapCategoryRow(r, counts[String(r.slug)] ?? 0));
  return <CategoriesManager categories={rows} canManage={canManageCategories(role)} />;
}
