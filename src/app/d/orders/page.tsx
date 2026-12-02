import { requirePathAccess } from "@/lib/auth/staff";
import { ORDERS_PAGE_SIZE, parseOrderFilters } from "@/features/orders";
import OrdersClient from "./client";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/dash-metadata";
import { getOrderCounts, searchOrders } from "./queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("orders");
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Service-role reads (orders RLS scopes rows to their customer / rider): gate the section first.
  const role = await requirePathAccess("/orders");
  const filters = parseOrderFilters(await searchParams);
  // Only the first page is loaded here; the client fetches the rest on scroll.
  const [first, counts] = await Promise.all([searchOrders(filters, 0, ORDERS_PAGE_SIZE), getOrderCounts()]);
  return <OrdersClient role={role} initialFilters={filters} initialPage={first} initialCounts={counts} />;
}
