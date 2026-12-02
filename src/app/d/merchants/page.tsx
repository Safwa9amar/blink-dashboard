import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { parsePeopleFilters } from "@/features/users";
import { countPeople, queryPeople } from "../users/people-queries";
import MerchantsClient from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("merchants");
}

export default async function MerchantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePathAccess("/merchants");
  const filters = parsePeopleFilters(await searchParams);
  // Staff-gated above; the roster reads past `users` RLS with the service role.
  const [first, stats] = await Promise.all([queryPeople("merchant", filters, 0), countPeople("merchant")]);
  return <MerchantsClient initial={first} initialFilters={filters} {...stats} />;
}
