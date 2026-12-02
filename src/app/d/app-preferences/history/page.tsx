import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { getReleases } from "../data";
import Client from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("appPreferences", undefined, "tabs.history");
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { page } = await searchParams;
  const n = Math.max(1, Number.parseInt(typeof page === "string" ? page : "1", 10) || 1);
  const { data, error } = await getReleases(n);
  return <Client data={data} error={error} />;
}
