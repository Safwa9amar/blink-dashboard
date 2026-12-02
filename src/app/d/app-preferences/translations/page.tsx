import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { TRANSLATION_STATUSES, type TranslationStatus } from "@/features/app-preferences";
import { getTranslationRows } from "../data";
import Client from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("appPreferences", undefined, "tabs.translations");
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function TranslationsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const status = TRANSLATION_STATUSES.find((s) => s === one(sp.status)) as TranslationStatus | undefined;
  const page = Math.max(1, Number.parseInt(one(sp.page) ?? "1", 10) || 1);
  const { data, error } = await getTranslationRows({ search: one(sp.search)?.trim() || undefined, section: one(sp.section) || undefined, status, page });
  return <Client data={data} error={error} />;
}
