import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { MerchantWallets } from "@/features/blink-cash";
import { parseMerchantWalletFilters, type SearchParams } from "@/features/blink-cash/lib/filters";
import { getMerchantWalletsPage } from "../flexy-data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("blink_cash", undefined, "tab_merchant_wallets");
}

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = parseMerchantWalletFilters(await searchParams);
  const { rows, total, error } = await getMerchantWalletsPage(filters);
  return <MerchantWallets rows={rows} total={total} filters={filters} error={error} />;
}
