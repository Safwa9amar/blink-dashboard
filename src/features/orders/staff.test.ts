import { describe, expect, it } from "vitest";
import {
  availableActions,
  canOffer,
  canStaffAct,
  checkCancel,
  checkCompensation,
  checkNote,
  checkOffer,
  checkStatusChange,
  compensatedTotal,
  compensationPreview,
  formatCountdown,
  mergeTimeline,
  offerSecondsLeft,
  offerStatus,
  staffErrorCode,
  statusTargets,
  toOfferRiders,
  toOrderContext,
  toStaffAction,
  type CompensationOrder,
} from "./staff";

const KEY = "11111111-1111-4111-8111-111111111111";
const delivered: CompensationOrder = { status: "delivered", total: 1465, deliveryFee: 280, lineTotals: [520, 225, 440], alreadyCompensated: 0 };

describe("roles", () => {
  it("only ops_admin and super_admin act", () => {
    expect(canStaffAct("ops_admin")).toBe(true);
    expect(canStaffAct("super_admin")).toBe(true);
    expect(canStaffAct("support_agent")).toBe(false);
    expect(canStaffAct(null)).toBe(false);
  });
  it("shows no button to other roles", () => {
    const ctx = toOrderContext({ status: "searching", type: "ride" });
    expect(Object.values(availableActions(ctx, "support_agent")).some(Boolean)).toBe(false);
  });
  it("shows compensation only for final orders", () => {
    expect(availableActions(toOrderContext({ status: "delivered" }), "ops_admin")).toMatchObject({ compensate: true, cancel: false, changeStatus: false });
    expect(availableActions(toOrderContext({ status: "preparation", rider_id: "r", type: "merchant" }), "ops_admin")).toMatchObject({ compensate: false, cancel: true, changeStatus: true });
    expect(availableActions(toOrderContext({ status: "preparation", type: "merchant" }), "ops_admin").changeStatus).toBe(false);
  });
  it("offers and withdraws only while searching without a rider", () => {
    const offer = { offered_rider_id: "r", offered_at: "2026-12-02T10:00:00Z" };
    expect(availableActions(toOrderContext({ status: "searching", type: "ride", ...offer }), "ops_admin")).toMatchObject({ offer: true, withdraw: true });
    expect(availableActions(toOrderContext({ status: "searching", type: "ride" }), "ops_admin")).toMatchObject({ offer: true, withdraw: false });
    expect(availableActions(toOrderContext({ status: "searching", type: "ride", rider_id: "x" }), "ops_admin").offer).toBe(false);
    expect(availableActions(toOrderContext({ status: "searching", type: "ride", ...offer, offer_declined_at: "2026-12-02T10:01:00Z" }), "ops_admin").withdraw).toBe(false);
  });
  it("mirrors the server's offer rules", () => {
    const store = { type: "merchant", status: "searching" };
    expect(canOffer(toOrderContext({ ...store, merchant_status: "accepted" }))).toBe(true);
    expect(canOffer(toOrderContext({ ...store, merchant_status: "ready", status: "processing" }))).toBe(true);
    expect(canOffer(toOrderContext({ ...store, merchant_status: "pending" }))).toBe(false);
    expect(canOffer(toOrderContext({ ...store, merchant_status: "accepted", checkout_id: "c" }))).toBe(false);
    expect(canOffer(toOrderContext({ ...store, merchant_status: "accepted", store_driver_id: "d" }))).toBe(false);
    expect(canOffer(toOrderContext({ type: "courier", status: "processing" }))).toBe(false);
  });
});

describe("errors", () => {
  it("maps known codes then statuses", () => {
    expect(staffErrorCode({ status: 409, code: "stale" })).toBe("stale");
    expect(staffErrorCode({ status: 403, code: "needs_super_admin" })).toBe("needs_super_admin");
    expect(staffErrorCode({ status: 400, code: "checkout" })).toBe("checkout");
    expect(staffErrorCode({ status: 403 })).toBe("forbidden");
    expect(staffErrorCode({ status: 400, code: "transition_not_allowed" })).toBe("transition_not_allowed");
    expect(staffErrorCode({ status: 503, code: "migration_pending" })).toBe("migration_pending");
    expect(staffErrorCode({ status: 500 })).toBe("unavailable");
    expect(staffErrorCode({ status: 409 })).toBe("generic");
  });
});

describe("offer", () => {
  const o = { riderId: "r", riderName: "Yacine", offeredAt: "2026-12-02T10:00:00Z", declinedAt: null };
  const at = Date.parse(o.offeredAt);
  it("is pending for 2 minutes then expired", () => {
    expect(offerStatus(o, at + 119_000)).toBe("pending");
    expect(offerStatus(o, at + 120_000)).toBe("expired");
    expect(offerStatus({ ...o, declinedAt: "x" }, at)).toBe("declined");
    expect(offerStatus(null, at)).toBeNull();
  });
  it("counts down", () => {
    expect(offerSecondsLeft(o, at + 30_500)).toBe(90);
    expect(offerSecondsLeft(o, at + 500_000)).toBe(0);
    expect(formatCountdown(95)).toBe("1:35");
  });
});

describe("status", () => {
  const held = { type: "merchant", riderId: "r", storeDriverId: null, checkoutId: null };
  it("steps one way or the other along the delivery chain", () => {
    expect(statusTargets({ ...held, status: "preparation" })).toEqual(["heading_to_store", "pickup"]);
    expect(statusTargets({ ...held, status: "heading_to_store" })).toEqual(["preparation"]);
    expect(statusTargets({ ...held, status: "on_the_way" })).toEqual(["pickup"]);
    expect(statusTargets({ ...held, type: "courier", status: "heading_to_store" })).toEqual(["pickup"]);
  });
  it("rides only step back, and never skip ahead", () => {
    expect(statusTargets({ ...held, type: "ride", status: "pickup" })).toEqual(["heading_to_store"]);
  });
  it("offers nothing without a holder, for a checkout, off the chain or once final", () => {
    expect(statusTargets({ ...held, riderId: null, status: "pickup" })).toEqual([]);
    expect(statusTargets({ ...held, storeDriverId: "d", riderId: null, status: "pickup" }).length).toBe(2);
    expect(statusTargets({ ...held, checkoutId: "c", status: "pickup" })).toEqual([]);
    expect(statusTargets({ ...held, status: "searching" })).toEqual([]);
    expect(statusTargets({ ...held, status: "delivered" })).toEqual([]);
  });
  it("never offers delivered", () => {
    expect(statusTargets({ ...held, status: "on_the_way" })).not.toContain("delivered");
  });
  it("validates", () => {
    expect(checkStatusChange({ status: "pickup", reason: "rider confirmed", expectedStatus: "preparation" }).ok).toBe(true);
    expect(checkStatusChange({ status: "delivered", reason: "rider confirmed", expectedStatus: "preparation" }).ok).toBe(false);
    expect(checkStatusChange({ status: "pickup", reason: "abc", expectedStatus: "preparation" }).ok).toBe(false);
  });
});

describe("cancel and note validation", () => {
  it("validates the cancel body", () => {
    expect(checkCancel({ reason: "fraud", note: " x ", notify: true, expectedStatus: "searching" })).toEqual({
      ok: true, value: { reason: "fraud", note: "x", notify: true, expected_status: "searching" },
    });
    expect(checkCancel({ reason: "nope", notify: true, expectedStatus: "searching" }).ok).toBe(false);
    expect(checkCancel({ reason: "fraud", notify: "yes", expectedStatus: "searching" }).ok).toBe(false);
  });
  it("bounds notes", () => {
    expect(checkNote({ text: "  " }).ok).toBe(false);
    expect(checkNote({ text: "a".repeat(1001) }).ok).toBe(false);
    expect(checkNote({ text: "ok" })).toEqual({ ok: true, value: { text: "ok" } });
  });
  it("validates the offer", () => {
    expect(checkOffer({ riderId: KEY, expectedStatus: "searching" }).ok).toBe(true);
    expect(checkOffer({ riderId: "nope", expectedStatus: "searching" }).ok).toBe(false);
  });
});

describe("compensation preview", () => {
  it("is not available before the order is final", () => {
    expect(compensationPreview({ ...delivered, status: "pickup" }, { kind: "full" }).problem).toBe("not_final");
  });
  it("computes each kind from the order", () => {
    expect(compensationPreview(delivered, { kind: "full" }).amount).toBe(1465);
    expect(compensationPreview(delivered, { kind: "delivery_fee" }).amount).toBe(280);
    expect(compensationPreview(delivered, { kind: "items", itemIndexes: [0, 2, 2, 9] }).amount).toBe(960);
    expect(compensationPreview(delivered, { kind: "items", itemIndexes: [] }).problem).toBe("no_selection");
    expect(compensationPreview(delivered, { kind: "custom", amount: 150.456 }).amount).toBe(150.46);
    expect(compensationPreview(delivered, { kind: "custom", amount: -3 }).problem).toBe("invalid_amount");
  });
  it("caps the total at the order total once delivered", () => {
    const p = compensationPreview({ ...delivered, alreadyCompensated: 1000 }, { kind: "full" });
    expect(p).toMatchObject({ remaining: 465, problem: "over_cap" });
    expect(compensationPreview({ ...delivered, alreadyCompensated: 1465 }, { kind: "custom", amount: 1 }).problem).toBe("nothing_left");
  });
  it("caps canceled and rejected orders at 500 Da", () => {
    const c = { ...delivered, status: "canceled" };
    expect(compensationPreview(c, { kind: "custom", amount: 500 }).problem).toBeNull();
    expect(compensationPreview(c, { kind: "custom", amount: 501 }).problem).toBe("over_cap");
    expect(compensationPreview({ ...c, status: "merchant_rejected", alreadyCompensated: 300 }, { kind: "custom", amount: 250 }).problem).toBe("over_cap");
  });
  it("flags amounts above 5,000 Da for a super admin", () => {
    const big = { ...delivered, total: 9000 };
    expect(compensationPreview(big, { kind: "full" }).needsSuperAdmin).toBe(true);
    expect(compensationPreview(big, { kind: "custom", amount: 5000 }).needsSuperAdmin).toBe(false);
  });
  it("validates the body", () => {
    expect(checkCompensation({ kind: "full", reason: "late order", idempotencyKey: KEY }).ok).toBe(true);
    expect(checkCompensation({ kind: "full", reason: "late", idempotencyKey: KEY }).ok).toBe(false);
    expect(checkCompensation({ kind: "full", reason: "late order", idempotencyKey: "x" }).ok).toBe(false);
    expect(checkCompensation({ kind: "items", itemIndexes: [], reason: "late order", idempotencyKey: KEY }).ok).toBe(false);
    expect(checkCompensation({ kind: "custom", reason: "late order", idempotencyKey: KEY }).ok).toBe(false);
    expect(checkCompensation({ kind: "custom", amount: 100, reason: "late order", idempotencyKey: KEY })).toMatchObject({ ok: true, value: { amount: 100 } });
  });
});

describe("riders", () => {
  it("maps the riders body", () => {
    const r = toOfferRiders({ riders: [{ id: "a", name: "Y", rating: 4.8, distance_km: 0.8, eta_min: 3, availability: "available", requested: false, declined: true }, { nope: 1 }, { id: "b", availability: "weird" }] });
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ id: "a", distanceKm: 0.8, declined: true });
    expect(r[1].availability).toBe("offline");
    expect(toOfferRiders(null)).toEqual([]);
  });
});

describe("timeline", () => {
  const a = toStaffAction({ id: "1", action: "note", created_at: "2026-12-02T10:05:00Z", reason: "hello", amount: null, details: {} }, "Hamza")!;
  const b = toStaffAction({ id: "2", action: "compensate", created_at: "2026-12-02T10:10:00Z", amount: "300.00", details: null }, null)!;
  it("rejects unknown actions", () => {
    expect(toStaffAction({ id: "1", action: "zzz", created_at: "2026-12-02T10:05:00Z" }, null)).toBeNull();
  });
  it("merges oldest first with order steps winning ties", () => {
    const m = mergeTimeline(
      [{ step: "placed", at: "2026-12-02T10:00:00Z" }, { step: "canceled", at: "2026-12-02T10:05:00Z" }],
      [b, a],
    );
    expect(m.map((e) => e.key)).toEqual(["o:placed", "o:canceled", "s:1", "s:2"]);
  });
  it("sums compensations", () => {
    expect(compensatedTotal([a, b])).toBe(300);
  });
});

import { attentionFor } from "./staff";
describe("attention", () => {
  const now = Date.parse("2026-12-02T11:00:00Z");
  const placed = (iso: string) => [{ step: "placed" as const, at: iso }];
  it("flags a searching order, danger past 15 minutes", () => {
    const ctx = toOrderContext({ status: "searching", type: "ride" });
    expect(attentionFor(ctx, placed("2026-12-02T10:40:00Z"), now)).toMatchObject({ rule: "searching", minutes: 20, severity: "danger" });
    expect(attentionFor(ctx, placed("2026-12-02T10:52:00Z"), now)).toMatchObject({ severity: "warning" });
    expect(attentionFor(ctx, placed("2026-12-02T10:58:00Z"), now)).toBeNull();
  });
  it("notes a declined request", () => {
    const ctx = toOrderContext({ status: "searching", offered_rider_id: "r", offered_at: "2026-12-02T10:50:00Z", offer_declined_at: "2026-12-02T10:51:00Z" });
    expect(attentionFor(ctx, placed("2026-12-02T10:40:00Z"), now)?.declined).toBe(true);
  });
  it("flags a store that has not answered, a late pickup and a long ride", () => {
    expect(attentionFor(toOrderContext({ status: "processing", type: "merchant" }), placed("2026-12-02T10:45:00Z"), now)?.rule).toBe("store_pending");
    expect(attentionFor(toOrderContext({ status: "pickup" }), [{ step: "placed", at: "2026-12-02T09:00:00Z" }, { step: "rider_assigned", at: "2026-12-02T10:20:00Z" }], now)?.rule).toBe("not_picked_up");
    expect(attentionFor(toOrderContext({ status: "on_the_way" }), [{ step: "picked_up", at: "2026-12-02T09:30:00Z" }], now)?.rule).toBe("on_the_way");
  });
  it("ignores final orders", () => {
    expect(attentionFor(toOrderContext({ status: "delivered" }), placed("2026-12-02T08:00:00Z"), now)).toBeNull();
  });
});
