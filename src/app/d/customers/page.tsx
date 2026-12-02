import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { parsePeopleFilters } from "@/features/users";
import { countPeople, queryPeople } from "../users/people-queries";
import CustomersClient from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("customers");
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePathAccess("/customers");
  const filters = parsePeopleFilters(await searchParams);
  // Staff-gated above; the roster reads past `users` RLS with the service role.
  const [first, stats] = await Promise.all([queryPeople("customer", filters, 0), countPeople("customer")]);
  return <CustomersClient initial={first} initialFilters={filters} {...stats} />;
}
