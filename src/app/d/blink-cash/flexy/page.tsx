import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { Flexy } from "@/features/blink-cash";
import { parseFlexyFilters, type SearchParams } from "@/features/blink-cash/lib/filters";
import { getFlexyPage } from "../flexy-data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("blink_cash", undefined, "tab_flexy");
}

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = parseFlexyFilters(await searchParams);
  const data = await getFlexyPage(filters);
  return <Flexy {...data} filters={filters} />;
}
