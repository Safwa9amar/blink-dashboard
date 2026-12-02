import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canAccessPath } from "@/lib/auth/access";
import { requirePathAccess } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { pageMeta } from "@/lib/dash-metadata";
import { isUuid } from "@/features/riders";
import { isMissingTable, toOrderContext, toOrderDetail, toOrderTrips, toStaffAction, type StaffAction } from "@/features/orders";
import OrderDetailClient from "./client";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("orders", undefined, "detail.title");
}

const PERSON = "id, first_name, last_name, phone_number, email";
// Two FKs point at users (customer, rider) and at customer_coupons (orders.coupon_id and
// customer_coupons.order_id), so every embed names its constraint.
const ORDER_SELECT = [
  "*",
  `customer:users!orders_customer_id_fkey(${PERSON}, customer_profiles(customer_id))`,
  `rider:users!orders_rider_id_fkey(${PERSON}, rider_profiles!rider_profiles_user_id_fkey(rider_id))`,
  "store:stores!orders_store_id_fkey(id, name, phone, city, wilaya)",
  "driver:store_drivers!orders_store_driver_id_fkey(full_name, phone, vehicle_type, plate_number)",
  "coupon:customer_coupons!orders_coupon_id_fkey(code, title)",
  "zone:pricing_zones!orders_pricing_zone_id_fkey(name)",
].join(", ");

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const role = await requirePathAccess("/orders");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  // Service role: orders_select_own / trips_select_own RLS only return a row to its customer or rider.
  const db = await createAdminClient();
  const [{ data: row, error }, trips] = await Promise.all([
    db.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle(),
    db.from("trips").select("id, display_id, status, net_payout, created_at").eq("order_id", id).order("created_at"),
  ]);
  if (error) throw new Error(error.message);
  const order = row ? toOrderDetail(row) : null;
  if (!order) notFound();
  const ctx = toOrderContext(row as unknown as Record<string, unknown>);

  // Staff actions (order_staff_actions) and the rider that was asked, if any. A missing table
  // (migration not applied yet) only hides the staff part of the timeline.
  const [actions, offered] = await Promise.all([
    db
      .from("order_staff_actions")
      .select("id, action, reason, amount, coupon_id, details, created_at, actor_id")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
    ctx.offer
      ? db.from("users").select("first_name, last_name").eq("id", ctx.offer.riderId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const staffPending = isMissingTable(actions.error);
  const actionRows = (actions.data ?? []) as Record<string, unknown>[];
  const actorIds = [...new Set(actionRows.map((r) => r.actor_id).filter((v): v is string => typeof v === "string"))];
  const { data: actors } = actorIds.length
    ? await db.from("users").select("id, first_name, last_name").in("id", actorIds)
    : { data: [] };
  const nameOf = (u: { first_name?: unknown; last_name?: unknown } | null | undefined) =>
    [u?.first_name, u?.last_name].filter((p) => typeof p === "string" && p).join(" ") || null;
  const actorName = new Map(((actors ?? []) as { id: string; first_name?: unknown; last_name?: unknown }[]).map((u) => [u.id, nameOf(u)]));
  // Names and coupon codes the timeline shows next to the ids the server stored.
  const detailRiderId = (r: Record<string, unknown>) => ((r.details as { rider_id?: unknown } | null)?.rider_id);
  const askedIds = [...new Set(actionRows.map(detailRiderId).filter((v): v is string => typeof v === "string"))];
  const couponIds = [...new Set(actionRows.map((r) => r.coupon_id).filter((v): v is string => typeof v === "string"))];
  const [{ data: askedUsers }, { data: coupons }] = await Promise.all([
    askedIds.length ? db.from("users").select("id, first_name, last_name").in("id", askedIds) : Promise.resolve({ data: [] }),
    couponIds.length ? db.from("customer_coupons").select("id, code").in("id", couponIds) : Promise.resolve({ data: [] }),
  ]);
  const askedName = new Map(((askedUsers ?? []) as { id: string; first_name?: unknown; last_name?: unknown }[]).map((u) => [u.id, nameOf(u)]));
  const couponCode = new Map(((coupons ?? []) as { id: string; code: string }[]).map((c) => [c.id, c.code]));
  const staff = actionRows.flatMap((r): StaffAction[] => {
    const rid = detailRiderId(r);
    const cid = typeof r.coupon_id === "string" ? couponCode.get(r.coupon_id) : undefined;
    const details = {
      ...((r.details as Record<string, unknown> | null) ?? {}),
      ...(typeof rid === "string" && askedName.get(rid) ? { rider_name: askedName.get(rid) } : {}),
      ...(cid ? { coupon_code: cid } : {}),
    };
    const a = toStaffAction({ ...r, details }, typeof r.actor_id === "string" ? (actorName.get(r.actor_id) ?? null) : null);
    return a ? [a] : [];
  });

  return (
    <OrderDetailClient
      order={order}
      trips={{ data: toOrderTrips(trips.data), error: trips.error?.message ?? null }}
      canOpenRiders={canAccessPath(role, "/riders")}
      canOpenTrips={canAccessPath(role, "/trips")}
      role={role}
      ctx={ctx}
      staff={staff}
      staffPending={staffPending}
      offeredRiderName={nameOf(offered.data as { first_name?: unknown; last_name?: unknown } | null) ?? ""}
    />
  );
}
