"use server";

import { getStaffActor } from "@/lib/auth/staff";
import { blinkApi } from "@/lib/blink-api";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BULK_CANCEL_MAX,
  EXPORT_MAX_ROWS,
  ORDER_ACTION_ROLES,
  canStaffAct,
  checkCancel,
  checkCompensation,
  checkNote,
  checkOffer,
  checkStatusChange,
  isUuid,
  needsSuperAdmin,
  staffErrorCode,
  toOfferRiders,
  type ActionResult,
  type OfferRider,
  type OrderFilters,
  type OrderRow,
  type StaffErrorCode,
} from "@/features/orders";
import { getOrderCounts, searchOrders, type OrdersPage } from "./queries";

// Every action re-checks the role here (zero trust: the UI hides buttons, the server decides)
// and then blink-server checks it again with the operator's own token.

const ROLES = ORDER_ACTION_ROLES;
const fail = (code: StaffErrorCode, error?: string): { ok: false; code: StaffErrorCode; error?: string } => ({ ok: false, code, error });

/** Signed-in staff who may read orders. */
const reader = () => getStaffActor("/orders");
/** Signed-in staff who may act on orders. */
async function writer() {
  const a = await getStaffActor("/orders");
  return a && canStaffAct(a.role) ? a : null;
}

type Api<T> = Awaited<ReturnType<typeof blinkApi<T>>>;
function done<T>(res: Api<T>): ActionResult<T> {
  return res.ok ? { ok: true, data: res.data } : fail(staffErrorCode(res), res.error);
}

// ─── Reads ───────────────────────────────────────────────────────────────────
export async function searchOrdersAction(filters: OrderFilters, offset: number, limit: number): Promise<OrdersPage> {
  if (!(await reader())) return { rows: [], total: 0, migrationPending: false, error: "Not authorized" };
  return searchOrders(filters, Math.max(0, offset | 0), Math.min(Math.max(1, limit | 0), 100));
}

export async function orderCountsAction() {
  if (!(await reader())) return null;
  return getOrderCounts();
}

/** Every row of the filtered list (up to EXPORT_MAX_ROWS), paged through the same search. */
export async function exportOrdersAction(filters: OrderFilters): Promise<{ rows: OrderRow[]; truncated: boolean; error: string | null }> {
  if (!(await reader())) return { rows: [], truncated: false, error: "Not authorized" };
  const rows: OrderRow[] = [];
  const step = 200;
  for (let offset = 0; offset < EXPORT_MAX_ROWS; offset += step) {
    const page = await searchOrders(filters, offset, step);
    if (page.error) return { rows, truncated: false, error: page.error };
    rows.push(...page.rows);
    if (rows.length >= page.total || page.rows.length < step) return { rows, truncated: false, error: null };
  }
  return { rows, truncated: true, error: null };
}

/** The store's phone, for the "call store" row button. */
export async function storePhoneAction(orderId: string): Promise<{ phone: string | null }> {
  if (!(await reader()) || !isUuid(orderId)) return { phone: null };
  const db = await createAdminClient();
  const { data: order } = await db.from("orders").select("store_id").eq("id", orderId).maybeSingle();
  const storeId = (order as { store_id?: string | null } | null)?.store_id;
  if (!storeId) return { phone: null };
  const { data: store } = await db.from("stores").select("phone").eq("id", storeId).maybeSingle();
  const phone = (store as { phone?: string | null } | null)?.phone;
  return { phone: phone || null };
}

export async function ridersAction(orderId: string): Promise<ActionResult<OfferRider[]>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const res = await blinkApi<unknown>(`/orders/admin/${orderId}/riders`, { roles: ROLES });
  return res.ok ? { ok: true, data: toOfferRiders(res.data) } : fail(staffErrorCode(res), res.error);
}

// ─── Writes ──────────────────────────────────────────────────────────────────
export async function offerAction(orderId: string, input: { riderId: string; expectedStatus: string }): Promise<ActionResult<{ expires_at: string | null }>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const v = checkOffer(input);
  if (!v.ok) return fail(v.code);
  return done(await blinkApi<{ ok: true; expires_at: string | null }>(`/orders/admin/${orderId}/offer`, { method: "POST", body: v.value, roles: ROLES }));
}

export async function withdrawOfferAction(orderId: string): Promise<ActionResult<null>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const res = await blinkApi(`/orders/admin/${orderId}/offer`, { method: "DELETE", roles: ROLES });
  return res.ok ? { ok: true, data: null } : fail(staffErrorCode(res), res.error);
}

export async function cancelOrderAction(
  orderId: string,
  input: { reason: string; note?: string; notify: boolean; expectedStatus: string },
): Promise<ActionResult<{ status: string }>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const v = checkCancel(input);
  if (!v.ok) return fail(v.code);
  return done(await blinkApi<{ ok: true; status: string }>(`/orders/admin/${orderId}/cancel`, { method: "POST", body: v.value, roles: ROLES }));
}

export async function changeStatusAction(orderId: string, input: { status: string; reason: string; expectedStatus: string }): Promise<ActionResult<{ status: string }>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const v = checkStatusChange(input);
  if (!v.ok) return fail(v.code);
  return done(await blinkApi<{ ok: true; status: string }>(`/orders/admin/${orderId}/status`, { method: "POST", body: v.value, roles: ROLES }));
}

export async function compensateAction(
  orderId: string,
  input: { kind: string; itemIndexes?: number[]; amount?: number | null; reason: string; idempotencyKey: string },
): Promise<ActionResult<{ coupon_code: string; amount: number }>> {
  const actor = await writer();
  if (!actor || !isUuid(orderId)) return fail("forbidden");
  const v = checkCompensation(input);
  if (!v.ok) return fail(v.code);
  // Fail fast on a typed amount; the server also recomputes and enforces this.
  if (v.value.amount !== undefined && needsSuperAdmin(v.value.amount) && actor.role !== "super_admin") return fail("needs_super_admin");
  return done(await blinkApi<{ ok: true; coupon_code: string; amount: number }>(`/orders/admin/${orderId}/compensate`, { method: "POST", body: v.value, roles: ROLES }));
}

export async function addNoteAction(orderId: string, input: { text: string }): Promise<ActionResult<null>> {
  if (!(await writer()) || !isUuid(orderId)) return fail("forbidden");
  const v = checkNote(input);
  if (!v.ok) return fail(v.code);
  const res = await blinkApi(`/orders/admin/${orderId}/notes`, { method: "POST", body: v.value, roles: ROLES });
  return res.ok ? { ok: true, data: null } : fail(staffErrorCode(res), res.error);
}

export interface BulkCancelItem {
  id: string;
  expectedStatus: string;
}
export interface BulkCancelResult {
  id: string;
  ok: boolean;
  code?: StaffErrorCode;
}

/** Cancels up to 20 orders one by one so each row keeps its own result (a stale row never blocks the rest). */
export async function bulkCancelAction(
  items: BulkCancelItem[],
  input: { reason: string; note?: string; notify: boolean },
): Promise<{ results: BulkCancelResult[]; code?: StaffErrorCode }> {
  if (!(await writer())) return { results: [], code: "forbidden" };
  if (!Array.isArray(items) || items.length === 0 || items.length > BULK_CANCEL_MAX) return { results: [], code: "invalid" };
  const unique = [...new Map(items.map((i) => [i.id, i])).values()];
  const results: BulkCancelResult[] = [];
  for (const item of unique) {
    if (!isUuid(item.id)) {
      results.push({ id: String(item.id), ok: false, code: "invalid" });
      continue;
    }
    const v = checkCancel({ ...input, expectedStatus: item.expectedStatus });
    if (!v.ok) {
      results.push({ id: item.id, ok: false, code: v.code });
      continue;
    }
    const res = await blinkApi(`/orders/admin/${item.id}/cancel`, { method: "POST", body: v.value, roles: ROLES });
    results.push(res.ok ? { id: item.id, ok: true } : { id: item.id, ok: false, code: staffErrorCode(res) });
  }
  return { results };
}
