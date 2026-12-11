import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  mapCategoryRow,
  mapProductRow,
  type LibraryCategoryRow,
  type LibraryProductRow,
} from "@/features/library";
import { getLibraryAggregates } from "../queries";
import Client from "../client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("library", undefined, "studio.tab");
}

// `?product=<id>&photo=<index>` opens the studio on one photo of a catalog item
// (the links in the products table and the product form point here).
export default async function LibraryStudioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const productId = typeof sp.product === "string" ? sp.product : "";
  const photo = typeof sp.photo === "string" ? Number(sp.photo) : 0;

  const supabase = await createAdminClient();
  const [{ data: categories }, aggregates, { data: product }] = await Promise.all([
    supabase.from("library_categories").select("*").order("sort_order", { ascending: true }),
    getLibraryAggregates(),
    productId
      ? supabase.from("library_products").select("*").eq("id", productId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <Client
      tab="studio"
      categories={((categories ?? []) as LibraryCategoryRow[]).map(mapCategoryRow)}
      aggregates={aggregates}
      studioProduct={product ? mapProductRow(product as LibraryProductRow) : null}
      studioPhoto={Number.isInteger(photo) && photo >= 0 ? photo : 0}
    />
  );
}
