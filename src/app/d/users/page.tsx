import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { requirePathAccess } from "@/lib/auth/staff";
import { parsePeopleFilters } from "@/features/users";
import Client from "./client";
import { queryPeople } from "./people-queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("users");
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePathAccess("/users");
  const filters = parsePeopleFilters(await searchParams);
  const first = await queryPeople("all", filters, 0);
  return <Client initial={first} initialFilters={filters} />;
}
