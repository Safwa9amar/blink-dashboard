import type { Metadata } from "next";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { PosView } from "@/features/pos";
import { loadPos } from "./data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("pos");
}

export default async function Page() {
  await requirePathAccess("/pos");
  const overview = await loadPos(7);
  return <PosView overview={overview} now={new Date().toISOString()} />;
}
