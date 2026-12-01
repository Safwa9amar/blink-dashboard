import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  mapCategoryRow,
  parseLibraryFilters,
  type LibraryCategoryRow,
} from "@/features/library";
import { getLibraryAggregates, queryLibraryProducts } from "./queries";
import Client from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("library");
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseLibraryFilters(await searchParams);
  const supabase = await createAdminClient();
  // Only the first page is loaded here; the client fetches the rest on scroll.
  const [first, aggregates, { data: categories }] = await Promise.all([
    queryLibraryProducts(filters, 0),
    getLibraryAggregates(),
    supabase
      .from("library_categories")
      .select("*")
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <Client
      tab="products"
      initialFilters={filters}
      initialItems={first.items}
      initialTotal={first.total}
      aggregates={aggregates}
      categories={((categories ?? []) as LibraryCategoryRow[]).map(
        mapCategoryRow,
      )}
    />
  );
}
