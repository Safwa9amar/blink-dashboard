import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { StoresList, parseStoreFilters } from "@/features/marketplace";
import { queryStores } from "./queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("marketplace");
}

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = await requirePathAccess("/marketplace");
  const filters = parseStoreFilters(await searchParams);
  const first = await queryStores(filters, 0);
  return <StoresList initial={first} initialFilters={filters} role={role} />;
}
