import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapCategoryRow, type LibraryCategoryRow } from "@/features/library";
import { getLibraryAggregates } from "../queries";
import Client from "../client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("library", undefined, "categories");
}

export default async function LibraryCategoriesPage() {
  const supabase = await createAdminClient();
  const [{ data: categories }, aggregates] = await Promise.all([
    supabase.from("library_categories").select("*").order("sort_order", { ascending: true }),
    getLibraryAggregates(),
  ]);

  return (
    <Client
      tab="categories"
      categories={((categories ?? []) as LibraryCategoryRow[]).map(mapCategoryRow)}
      aggregates={aggregates}
    />
  );
}
