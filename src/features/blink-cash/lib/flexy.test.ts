import { describe, expect, it } from "vitest";
import { parseFlexyFilters, parseMerchantWalletFilters } from "./filters";
import { balanceAfter, canRefreshOrder, isLowFlexyBalance, normalizeFlexyOrders, normalizeMerchantWalletDetail, normalizeMerchantWallets, normalizeFlexySettings, parseCommission } from "./flexy";

describe("flexy lib", () => {
  it("parses commission input", () => {
    expect(parseCommission("")).toBeNull();
    expect(parseCommission("2,5")).toBe(2.5);
    expect(parseCommission("0")).toBe(0);
    expect(parseCommission("100")).toBeUndefined();
    expect(parseCommission("-1")).toBeUndefined();
    expect(parseCommission("abc")).toBeUndefined();
  });
  it("flags low provider balance and refreshable orders", () => {
    expect(isLowFlexyBalance(49_999)).toBe(true);
    expect(isLowFlexyBalance(50_000)).toBe(false);
    expect(canRefreshOrder("pending") && canRefreshOrder("unknown")).toBe(true);
    expect(canRefreshOrder("sent")).toBe(false);
  });
  it("previews the balance after an adjustment", () => {
    expect(balanceAfter(1000.1, -200.05)).toBe(800.05);
    expect(balanceAfter(100, -300)).toBe(-200);
  });
  it("normalizes payloads defensively", () => {
    expect(normalizeMerchantWallets(null)).toEqual({ rows: [], total: 0 });
    const w = normalizeMerchantWallets({ items: [{ user_id: "u", name: "A", stores: [{ id: "s", name: "S" }], balance: "12", flexy_spent_30d: 5, status: "frozen" }], total: 9 });
    expect(w.total).toBe(9);
    expect(w.rows[0]).toMatchObject({ userId: "u", balance: 12, flexySpent30d: 5, status: "frozen", held: 0 });
    const d = normalizeMerchantWalletDetail({ balance: 1, entries: [{ id: "e", kind: "adjustment", amount: -3, balance_after: 7, actor_name: "Sam" }], total: 1 });
    expect(d.entries[0]).toMatchObject({ amount: -3, balanceAfter: 7, actorName: "Sam" });
    const o = normalizeFlexyOrders({ items: [{ id: "o", merchant: { user_id: "m" }, face_value: 500, price: 490, provider_amount: 485, status: "sent" }], totals: { count: 1, blink_margin: 5 } });
    expect(o.rows[0]).toMatchObject({ faceValue: 500, providerAmount: 485 });
    expect(o.totals).toMatchObject({ count: 1, blinkMargin: 5 });
    expect(normalizeFlexySettings({ topup: 2, voucher: null })).toEqual({ topup: 2, voucher: null });
  });
  it("parses filters", () => {
    expect(parseFlexyFilters({ status: "pending", kind: "x", from: "2026-01-02", page: "3" })).toMatchObject({ status: "pending", kind: undefined, from: "2026-01-02", page: 3 });
    expect(parseMerchantWalletFilters({ status: "frozen" }).status).toBe("frozen");
  });
});
