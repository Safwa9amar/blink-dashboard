// Staff actions on an order: who may act, the offer state, the compensation preview, the
// input validation shared by the server actions and the dialogs, and the timeline merge.
// Pure (no I/O, no React); the server re-checks every rule (blink-server /orders/admin).
import { ACTIVE_STATUSES, isFinalStatus } from "./list";
import type { TimelineEntry } from "./detail";

/** Roles that may act on orders (super_admin is implied by ops_admin on the server). */
export const ORDER_ACTION_ROLES = ["ops_admin", "super_admin"] as const;
export const canStaffAct = (role: string | null | undefined) =>
  role === "ops_admin" || role === "super_admin";

/** Compensation above this needs a super_admin. */
export const SUPER_ADMIN_LIMIT = 5000;
/** Most a canceled / rejected order can be compensated in total. */
export const CANCELED_COMPENSATION_CAP = 500;
export const REASON_MIN = 5;
export const NOTE_MAX = 1000;

export const needsSuperAdmin = (amount: number) => amount > SUPER_ADMIN_LIMIT;

// ─── Server error codes ──────────────────────────────────────────────────────
export type StaffErrorCode =
  | "stale"
  | "final"
  | "not_final"
  | "checkout"
  | "needs_super_admin"
  | "transition_not_allowed"
  | "has_rider"
  | "not_offerable"
  | "vehicle_class"
  | "offline"
  | "busy"
  | "own_driver"
  | "rider_not_found"
  | "already_requested"
  | "cap_exceeded"
  | "idempotency_conflict"
  | "nothing_to_compensate"
  | "migration_pending"
  | "invalid_items"
  | "invalid_amount"
  | "forbidden"
  | "invalid"
  | "unavailable"
  | "generic";

const KNOWN = new Set([
  "stale", "final", "not_final", "checkout", "needs_super_admin", "transition_not_allowed", "has_rider", "not_offerable",
  "vehicle_class", "offline", "busy", "own_driver", "rider_not_found", "already_requested", "cap_exceeded",
  "idempotency_conflict", "nothing_to_compensate", "migration_pending", "invalid_items", "invalid_amount",
]);

/** blink-server error (status + machine code) to a code the dashboard has copy for. */
export function staffErrorCode(res: { status: number; code?: string }): StaffErrorCode {
  if (res.code && KNOWN.has(res.code)) return res.code as StaffErrorCode;
  if (res.status === 401 || res.status === 403) return "forbidden";
  if (res.status === 400 || res.status === 422) return "invalid";
  if (res.status === 404 || res.status === 0 || res.status >= 500) return "unavailable";
  return "generic";
}

// ─── Offer to a rider ────────────────────────────────────────────────────────
/** How long the requested rider has to answer (mirrors blink-server RIDER_OFFER_TTL_MS). */
export const OFFER_TTL_MS = 2 * 60 * 1000;

export interface OfferState {
  riderId: string;
  riderName: string;
  offeredAt: string;
  declinedAt: string | null;
}
export type OfferStatus = "pending" | "declined" | "expired";

/** The latest request on an unassigned, searching order (null when there is none). */
export function offerStatus(o: OfferState | null, now: number): OfferStatus | null {
  if (!o) return null;
  if (o.declinedAt) return "declined";
  const at = Date.parse(o.offeredAt);
  if (Number.isNaN(at)) return null;
  return now < at + OFFER_TTL_MS ? "pending" : "expired";
}

/** Seconds left to answer (0 once it lapsed). */
export function offerSecondsLeft(o: OfferState, now: number): number {
  const at = Date.parse(o.offeredAt);
  if (Number.isNaN(at)) return 0;
  return Math.max(0, Math.ceil((at + OFFER_TTL_MS - now) / 1000));
}

export const formatCountdown = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** The order facts the action bar needs, read from the raw `orders` row. */
export interface OrderContext {
  status: string;
  type: string;
  riderId: string | null;
  storeDriverId: string | null;
  checkoutId: string | null;
  merchantStatus: string | null;
  offer: { riderId: string; offeredAt: string; declinedAt: string | null } | null;
}

type Rec = Record<string, unknown>;
const sn = (v: unknown) => (typeof v === "string" && v ? v : null);
export function toOrderContext(row: Rec): OrderContext {
  const offeredRider = sn(row.offered_rider_id);
  const offeredAt = sn(row.offered_at);
  return {
    status: typeof row.status === "string" ? row.status : "",
    type: typeof row.type === "string" ? row.type : "",
    riderId: sn(row.rider_id),
    storeDriverId: sn(row.store_driver_id),
    checkoutId: sn(row.checkout_id),
    merchantStatus: sn(row.merchant_status),
    offer: offeredRider && offeredAt ? { riderId: offeredRider, offeredAt, declinedAt: sn(row.offer_declined_at) } : null,
  };
}

/** Which actions the bar shows for this order and role. A role without the right sees none. */
export interface AvailableActions {
  contact: boolean;
  offer: boolean;
  withdraw: boolean;
  changeStatus: boolean;
  compensate: boolean;
  cancel: boolean;
  note: boolean;
}

export function availableActions(ctx: OrderContext, role: string | null | undefined): AvailableActions {
  const none: AvailableActions = { contact: false, offer: false, withdraw: false, changeStatus: false, compensate: false, cancel: false, note: false };
  if (!canStaffAct(role)) return none;
  const final = isFinalStatus(ctx.status);
  return {
    contact: true,
    offer: canOffer(ctx),
    withdraw: ctx.status === "searching" && !ctx.riderId && !ctx.checkoutId && ctx.offer !== null && !ctx.offer.declinedAt,
    changeStatus: statusTargets(ctx).length > 0,
    compensate: final,
    cancel: !final,
    note: true,
  };
}

/**
 * Mirrors blink-server offerBlock: staff can ask a Blink rider only for a single-store order
 * nobody holds yet. A store order needs the store's acceptance first (accepted / ready).
 */
export function canOffer(ctx: OrderContext): boolean {
  if (ctx.checkoutId || ctx.riderId || ctx.storeDriverId) return false;
  if (ctx.type === "merchant") {
    return (ctx.merchantStatus === "accepted" || ctx.merchantStatus === "ready") && (ctx.status === "processing" || ctx.status === "searching");
  }
  return ctx.status === "searching";
}

// ─── Status change ───────────────────────────────────────────────────────────
const STORE_CHAIN = ["heading_to_store", "preparation", "pickup", "on_the_way"];
const PARCEL_CHAIN = ["heading_to_store", "pickup", "on_the_way"];

/**
 * Statuses staff may move the order to by hand. Mirrors blink-server allowedStaffTransitions
 * (the server is the authority): one step either way along the delivery chain, only while a
 * rider or store driver holds the order, never for a multi-store checkout, never `delivered`
 * (the rider's advance completes the trip and pays commission) and rides only step back.
 */
export function statusTargets(ctx: Pick<OrderContext, "status" | "type" | "riderId" | "storeDriverId" | "checkoutId">): string[] {
  if (isFinalStatus(ctx.status) || ctx.checkoutId) return [];
  if (!ctx.riderId && !ctx.storeDriverId) return [];
  const chain = ctx.type === "merchant" || ctx.type === "shopper" ? STORE_CHAIN : PARCEL_CHAIN;
  const i = chain.indexOf(ctx.status);
  if (i < 0) return [];
  const out: string[] = [];
  if (chain[i - 1]) out.push(chain[i - 1]);
  if (chain[i + 1] && ctx.type !== "ride") out.push(chain[i + 1]);
  return out;
}

// ─── Cancel ──────────────────────────────────────────────────────────────────
export const CANCEL_REASONS = ["no_rider", "store_unavailable", "customer_request", "fraud", "other"] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

// ─── Compensation (a coupon, never money) ────────────────────────────────────
export const COMPENSATION_KINDS = ["full", "items", "delivery_fee", "custom"] as const;
export type CompensationKind = (typeof COMPENSATION_KINDS)[number];

export interface CompensationOrder {
  status: string;
  total: number;
  deliveryFee: number;
  /** Per-line totals, in the order of the order's items. */
  lineTotals: number[];
  /** Sum of the compensations already issued for this order. */
  alreadyCompensated: number;
}

export interface CompensationInput {
  kind: CompensationKind;
  itemIndexes?: number[];
  amount?: number | null;
}

export type CompensationProblem = "not_final" | "no_selection" | "invalid_amount" | "over_cap" | "nothing_left";

export interface CompensationPreview {
  amount: number;
  /** Most that can still be issued for this order (null when the order is not final). */
  remaining: number | null;
  needsSuperAdmin: boolean;
  problem: CompensationProblem | null;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * What the coupon would be worth. Only a preview: the server recomputes the amount from the
 * order and never trusts this figure.
 */
export function compensationPreview(order: CompensationOrder, input: CompensationInput): CompensationPreview {
  if (!isFinalStatus(order.status)) {
    return { amount: 0, remaining: null, needsSuperAdmin: false, problem: "not_final" };
  }
  const cap = order.status === "delivered" ? order.total : CANCELED_COMPENSATION_CAP;
  const remaining = Math.max(0, round2(cap - order.alreadyCompensated));

  let amount = 0;
  let problem: CompensationProblem | null = null;
  switch (input.kind) {
    case "full":
      amount = order.total;
      break;
    case "delivery_fee":
      amount = order.deliveryFee;
      break;
    case "items": {
      const picked = [...new Set(input.itemIndexes ?? [])].filter((i) => Number.isInteger(i) && i >= 0 && i < order.lineTotals.length);
      if (picked.length === 0) problem = "no_selection";
      amount = picked.reduce((sum, i) => sum + order.lineTotals[i], 0);
      break;
    }
    case "custom": {
      const a = input.amount;
      if (typeof a !== "number" || !Number.isFinite(a) || a <= 0) problem = "invalid_amount";
      else amount = a;
      break;
    }
  }
  amount = round2(amount);
  if (!problem && amount <= 0) problem = "invalid_amount";
  if (!problem && remaining <= 0) problem = "nothing_left";
  if (!problem && amount > remaining) problem = "over_cap";
  return { amount, remaining, needsSuperAdmin: needsSuperAdmin(amount), problem };
}

// ─── Input validation (the server actions run this before calling blink-server) ──
export type Checked<T> = { ok: true; value: T } | { ok: false; code: StaffErrorCode };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const bad = { ok: false, code: "invalid" } as const;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function checkCancel(input: { reason?: unknown; note?: unknown; notify?: unknown; expectedStatus?: unknown }): Checked<{
  reason: CancelReason;
  note?: string;
  notify: boolean;
  expected_status: string;
}> {
  const reason = input.reason as CancelReason;
  const note = text(input.note);
  if (!CANCEL_REASONS.includes(reason) || typeof input.notify !== "boolean" || !text(input.expectedStatus) || note.length > NOTE_MAX) return bad;
  return { ok: true, value: { reason, ...(note ? { note } : {}), notify: input.notify, expected_status: text(input.expectedStatus) } };
}

export function checkStatusChange(input: { status?: unknown; reason?: unknown; expectedStatus?: unknown }): Checked<{
  status: string;
  reason: string;
  expected_status: string;
}> {
  const status = text(input.status);
  const reason = text(input.reason);
  const expected = text(input.expectedStatus);
  // Final statuses are never set from here: cancel and compensation have their own actions.
  if (!(ACTIVE_STATUSES as readonly string[]).includes(status) || reason.length < REASON_MIN || !expected) return bad;
  return { ok: true, value: { status, reason, expected_status: expected } };
}

export function checkNote(input: { text?: unknown }): Checked<{ text: string }> {
  const t = text(input.text);
  if (t.length < 1 || t.length > NOTE_MAX) return bad;
  return { ok: true, value: { text: t } };
}

export function checkCompensation(input: {
  kind?: unknown;
  itemIndexes?: unknown;
  amount?: unknown;
  reason?: unknown;
  idempotencyKey?: unknown;
}): Checked<{ kind: CompensationKind; item_indexes?: number[]; amount?: number; reason: string; idempotency_key: string }> {
  const kind = input.kind as CompensationKind;
  const reason = text(input.reason);
  if (!COMPENSATION_KINDS.includes(kind) || reason.length < REASON_MIN || !isUuid(input.idempotencyKey)) return bad;
  const base = { kind, reason, idempotency_key: input.idempotencyKey };
  if (kind === "items") {
    const idx = input.itemIndexes;
    if (!Array.isArray(idx) || idx.length === 0 || idx.length > 100 || !idx.every((i) => Number.isInteger(i) && i >= 0)) return bad;
    return { ok: true, value: { ...base, item_indexes: [...new Set(idx as number[])] } };
  }
  if (kind === "custom") {
    const a = input.amount;
    if (typeof a !== "number" || !Number.isFinite(a) || a <= 0 || a > 1_000_000) return bad;
    return { ok: true, value: { ...base, amount: round2(a) } };
  }
  return { ok: true, value: base };
}

export function checkOffer(input: { riderId?: unknown; expectedStatus?: unknown }): Checked<{ rider_id: string; expected_status: string }> {
  if (!isUuid(input.riderId) || !text(input.expectedStatus)) return bad;
  return { ok: true, value: { rider_id: input.riderId, expected_status: text(input.expectedStatus) } };
}

// ─── Riders list (GET /orders/admin/{id}/riders) ─────────────────────────────
export interface OfferRider {
  id: string;
  name: string;
  photoUrl: string | null;
  rating: number | null;
  distanceKm: number | null;
  etaMin: number | null;
  availability: "available" | "busy" | "offline";
  requested: boolean;
  declined: boolean;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
export function toOfferRiders(body: unknown): OfferRider[] {
  const list = (body as { riders?: unknown } | null)?.riders;
  if (!Array.isArray(list)) return [];
  return list.flatMap((r: Rec) => {
    if (!r || typeof r.id !== "string") return [];
    const a = r.availability;
    return [
      {
        id: r.id,
        name: typeof r.name === "string" ? r.name : "",
        photoUrl: sn(r.photo_url),
        rating: num(r.rating),
        distanceKm: num(r.distance_km),
        etaMin: num(r.eta_min),
        availability: a === "available" || a === "busy" ? a : "offline",
        requested: r.requested === true,
        declined: r.declined === true,
      } satisfies OfferRider,
    ];
  });
}

// ─── Staff timeline ──────────────────────────────────────────────────────────
export const STAFF_ACTIONS = ["offer", "offer_withdraw", "status", "cancel", "compensate", "note"] as const;
export type StaffActionKind = (typeof STAFF_ACTIONS)[number];

export interface StaffAction {
  id: string;
  action: StaffActionKind;
  actorName: string | null;
  reason: string | null;
  amount: number | null;
  details: Record<string, unknown>;
  createdAt: string;
}

/** An `order_staff_actions` row (actor name resolved by the caller). */
export function toStaffAction(row: Rec, actorName: string | null): StaffAction | null {
  const action = row.action;
  if (typeof row.id !== "string" || typeof row.created_at !== "string" || !(STAFF_ACTIONS as readonly string[]).includes(action as string)) return null;
  const amount = typeof row.amount === "string" && row.amount.trim() ? Number(row.amount) : row.amount;
  const d = row.details;
  return {
    id: row.id,
    action: action as StaffActionKind,
    actorName,
    reason: sn(row.reason),
    amount: typeof amount === "number" && Number.isFinite(amount) ? amount : null,
    details: typeof d === "object" && d !== null && !Array.isArray(d) ? (d as Record<string, unknown>) : {},
    createdAt: row.created_at,
  };
}

export type MergedTimelineEntry =
  | { kind: "order"; key: string; at: string; step: TimelineEntry["step"] }
  | { kind: "staff"; key: string; at: string; action: StaffAction };

/** The order's own steps and the staff actions in one list, oldest first (order steps win ties). */
export function mergeTimeline(order: TimelineEntry[], staff: StaffAction[]): MergedTimelineEntry[] {
  const entries: MergedTimelineEntry[] = [
    ...order.map((e) => ({ kind: "order" as const, key: `o:${e.step}`, at: e.at, step: e.step })),
    ...staff.map((a) => ({ kind: "staff" as const, key: `s:${a.id}`, at: a.createdAt, action: a })),
  ];
  return entries
    .map((e, i) => ({ e, i, t: Date.parse(e.at) }))
    .filter((x) => !Number.isNaN(x.t))
    .sort((a, b) => a.t - b.t || (a.e.kind === b.e.kind ? a.i - b.i : a.e.kind === "order" ? -1 : 1))
    .map((x) => x.e);
}

/** Total already compensated, from the staff actions. */
export const compensatedTotal = (staff: StaffAction[]) =>
  round2(staff.filter((a) => a.action === "compensate").reduce((s, a) => s + (a.amount ?? 0), 0));

/** What every staff server action returns; the dialogs translate `code` with `errors.<code>`. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; code: StaffErrorCode; error?: string };

// ─── Attention banner (the Live ops thresholds, see features/live-ops/aggregate.ts) ──
export type AttentionRule = "searching" | "store_pending" | "not_picked_up" | "on_the_way";
export interface Attention {
  rule: AttentionRule;
  minutes: number;
  severity: "warning" | "danger";
  /** The requested rider declined (searching only). */
  declined: boolean;
}

const THRESHOLD = { searchingWarn: 5, searchingDanger: 15, storePending: 10, notPickedUp: 30, onTheWay: 60 } as const;
const minsSince = (iso: string | null | undefined, now: number) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 60_000));
};

/** Why this order needs a person right now, or null. Same rules as the Live ops attention list. */
export function attentionFor(ctx: OrderContext, timeline: TimelineEntry[], now: number): Attention | null {
  const at = (step: TimelineEntry["step"]) => timeline.find((e) => e.step === step)?.at ?? null;
  const placed = minsSince(at("placed"), now);
  if (ctx.status === "searching" && placed !== null && placed > THRESHOLD.searchingWarn) {
    return { rule: "searching", minutes: placed, severity: placed > THRESHOLD.searchingDanger ? "danger" : "warning", declined: !!ctx.offer?.declinedAt };
  }
  if (ctx.type === "merchant" && (ctx.status === "processing" || ctx.merchantStatus === "pending") && placed !== null && placed > THRESHOLD.storePending) {
    return { rule: "store_pending", minutes: placed, severity: "warning", declined: false };
  }
  const assigned = minsSince(at("rider_assigned"), now);
  if (assigned !== null && !at("picked_up") && ctx.status !== "on_the_way" && !isFinalStatus(ctx.status) && assigned > THRESHOLD.notPickedUp) {
    return { rule: "not_picked_up", minutes: assigned, severity: "warning", declined: false };
  }
  if (ctx.status === "on_the_way") {
    const since = minsSince(at("picked_up") ?? at("placed"), now);
    if (since !== null && since > THRESHOLD.onTheWay) return { rule: "on_the_way", minutes: since, severity: "warning", declined: false };
  }
  return null;
}
