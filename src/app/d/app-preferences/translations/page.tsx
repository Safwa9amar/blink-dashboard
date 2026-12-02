import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { parseListState, toQuery } from "@/features/app-preferences/pages";
import { getTranslationRows } from "../data";
import Client from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("appPreferences", undefined, "tabs.translations");
}

export default async function TranslationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const initial = parseListState(await searchParams);
  const { data, error } = await getTranslationRows(toQuery(initial, initial.pages.from));
  return <Client initial={initial} data={data} error={error} />;
}
