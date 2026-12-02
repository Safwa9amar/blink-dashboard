import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { getChanges } from "../data";
import Client from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("appPreferences", undefined, "tabs.publish");
}

export default async function PublishPage() {
  const { data, error } = await getChanges();
  return <Client data={data} error={error} />;
}
