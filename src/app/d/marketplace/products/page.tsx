import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { ProductsList, parseProductFilters } from "@/features/marketplace";
import { queryProducts } from "../queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("marketplace");
}

export default async function MarketplaceProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePathAccess("/marketplace");
  const filters = parseProductFilters(await searchParams);
  const first = await queryProducts(filters, 0);
  return <ProductsList initial={first} initialFilters={filters} />;
}
