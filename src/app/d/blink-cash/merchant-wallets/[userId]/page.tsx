import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { pageMeta } from "@/lib/dash-metadata";
import { MerchantWalletDetailView } from "@/features/blink-cash";
import { LoadError } from "@/features/blink-cash/components/ops-shared";
import { UUID_RE, type SearchParams } from "@/features/blink-cash/lib/filters";
import { getMerchantWalletDetail } from "../../flexy-data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("blink_cash", undefined, "tab_merchant_wallets");
}

export default async function Page({ params, searchParams }: { params: Promise<{ userId: string }>; searchParams: Promise<SearchParams> }) {
  const { userId } = await params;
  if (!UUID_RE.test(userId)) notFound();
  const sp = await searchParams;
  const raw = Math.floor(Number(Array.isArray(sp.page) ? sp.page[0] : sp.page));
  const page = Number.isFinite(raw) && raw >= 1 ? raw : 1;
  const { detail, error } = await getMerchantWalletDetail(userId, page);
  if (error) return <LoadError t={await getTranslations("blink_cash")} error={error} />;
  if (!detail) notFound();
  return <MerchantWalletDetailView detail={detail} page={page} />;
}
