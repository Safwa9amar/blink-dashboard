import { requirePathAccess } from "@/lib/auth/staff";
import { TRIPS_PAGE_SIZE, parseTripFilters } from "@/features/trips";
import TripsClient from "./client";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { searchTrips } from "./queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("trips");
}

export default async function TripsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Service-role reads (trips RLS scopes rows to their customer / rider): gate the section first.
  await requirePathAccess("/trips");
  const filters = parseTripFilters(await searchParams);
  const first = await searchTrips(filters, 0, TRIPS_PAGE_SIZE);
  return <TripsClient initialFilters={filters} initialPage={first} />;
}
