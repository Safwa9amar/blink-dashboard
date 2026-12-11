import { describe, expect, it } from "vitest";
import {
  BULK_CANCEL_MAX,
  bulkCancelSelection,
  isMissingFunction,
  isMissingTable,
  minutesSince,
  orderFiltersToQuery,
  ordersToCsv,
  parseOrderFilters,
  rangeFrom,
  rowAction,
  searchArgs,
  toOrderCounts,
  toOrderRow,
  toPaymentMethod,
  toPaymentStatus,
  withPayment,
  type OrderRow,
} from "./list";

const row = (o: Partial<OrderRow> = {}): OrderRow => ({
  id: "id", ref: "A41F9C", type: "merchant", status: "searching", storeName: "Store", customerId: null,
  customerName: "Amina", customerPhone: "+213550", riderId: null, riderName: "", total: 1465,
  createdAt: "2026-12-02T10:00:00Z", waitFrom: null, attention: false, wilaya: "Alger", paymentMethod: "cash", paymentStatus: null, ...o,
});

describe("filters", () => {
  it("parses and ignores unknown values", () => {
    expect(parseOrderFilters(new URLSearchParams("tab=zzz&type=ride&range=7d&q=%20abc "))).toEqual({
      tab: "active", q: "abc", type: "ride", wilaya: "", range: "7d", payment: "",
    });
  });
  it("omits defaults from the query and round-trips", () => {
    expect(orderFiltersToQuery(parseOrderFilters(new URLSearchParams()))).toBe("");
    const q = orderFiltersToQuery({ tab: "canceled", q: "x y", type: "", wilaya: "Oran", range: "today", payment: "blink_cash" });
    expect(parseOrderFilters(new URLSearchParams(q))).toEqual({ tab: "canceled", q: "x y", type: "", wilaya: "Oran", range: "today", payment: "blink_cash" });
  });
  it("maps tabs to rpc arguments", () => {
    const now = new Date("2026-12-02T12:00:00Z");
    expect(searchArgs({ tab: "attention", q: "", type: "", wilaya: "", range: "all", payment: "" }, now)).toMatchObject({ p_attention: true, p_from: null });
    expect(searchArgs({ tab: "canceled", q: "", type: "", wilaya: "", range: "all", payment: "" }, now).p_statuses).toEqual(["canceled", "merchant_rejected"]);
    expect(searchArgs({ tab: "all", q: "", type: "", wilaya: "", range: "all", payment: "" }, now).p_statuses).toBeNull();
  });
  it("starts today at Algiers midnight", () => {
    expect(rangeFrom("today", new Date("2026-12-02T23:30:00Z"))).toBe("2026-12-02T23:00:00.000Z");
    expect(rangeFrom("today", new Date("2026-12-02T10:00:00Z"))).toBe("2026-12-01T23:00:00.000Z");
    expect(rangeFrom("7d", new Date("2026-12-02T10:00:00Z"))).toBe("2026-11-25T23:00:00.000Z");
  });
});

describe("rpc errors", () => {
  it("detects a missing function or table", () => {
    expect(isMissingFunction({ code: "PGRST202" })).toBe(true);
    expect(isMissingFunction({ code: "42883" })).toBe(true);
    expect(isMissingFunction({ code: "23505" })).toBe(false);
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable(null)).toBe(false);
  });
});

describe("rows", () => {
  it("maps an rpc row and falls back to a short ref", () => {
    const r = toOrderRow({ id: "abcdef123", total: "12.5", attention: true, customer_name: "A" });
    expect(r).toMatchObject({ ref: "ABCDEF12", total: 12.5, attention: true, customerName: "A", riderId: null });
  });
  it("strips the # of a server short_ref", () => {
    expect(toOrderRow({ id: "x", short_ref: "#A41F9C12" }).ref).toBe("A41F9C12");
  });
  it("maps counts", () => {
    expect(toOrderCounts({ active: 3, median_rider_min: 4 })).toMatchObject({ active: 3, noRider: 0, medianRiderMin: 4, medianRiderMinYesterday: null });
    expect(toOrderCounts(null).active).toBe(0);
  });
  it("counts waiting minutes", () => {
    expect(minutesSince("2026-12-02T10:00:00Z", new Date("2026-12-02T10:17:30Z"))).toBe(17);
    expect(minutesSince(null, new Date())).toBeNull();
  });
});

describe("row action", () => {
  it("offers a rider to staff only", () => {
    expect(rowAction(row(), true)).toBe("offer");
    expect(rowAction(row(), false)).toBe("open");
  });
  it("does not offer once a rider is assigned", () => {
    expect(rowAction(row({ riderId: "r" }), true)).toBe("open");
  });
  it("calls the store while it has not answered", () => {
    expect(rowAction(row({ status: "processing" }), false)).toBe("call_store");
    expect(rowAction(row({ status: "processing", type: "courier" }), true)).toBe("open");
  });
});

describe("bulk cancel", () => {
  it("skips final orders and caps at 20", () => {
    const rows = Array.from({ length: 25 }, (_, i) => row({ id: `o${i}` }));
    rows.push(row({ id: "done", status: "delivered" }));
    const sel = new Set(rows.map((r) => r.id));
    const r = bulkCancelSelection(rows, sel);
    expect(r.ids).toHaveLength(BULK_CANCEL_MAX);
    expect(r.skippedFinal).toBe(1);
    expect(r.overLimit).toBe(5);
  });
});

describe("csv", () => {
  it("is injection safe and starts with a BOM", () => {
    const csv = ordersToCsv([row({ customerName: "=HYPERLINK(1)", storeName: 'A "B", C' })], {
      headers: { ref: "Ref", type: "Type", status: "Status", customer: "Customer", phone: "Phone", store: "Store", rider: "Rider", total: "Total", created: "Created", wilaya: "Wilaya", payment: "Payment" },
      type: (v) => v,
      status: (v) => v,
      payment: (v) => v,
    });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain('"A ""B"", C"');
  });
});

describe("payment", () => {
  it("a missing method is cash and cash has no status", () => {
    expect(toPaymentMethod(undefined)).toBe("cash");
    expect(toPaymentMethod("blink_cash")).toBe("blink_cash");
    expect(toPaymentMethod("card")).toBe("cash");
    expect(toPaymentStatus("held", "cash")).toBeNull();
    expect(toPaymentStatus("captured", "blink_cash")).toBe("captured");
    expect(toPaymentStatus(undefined, "blink_cash")).toBeNull();
    expect(toPaymentStatus("weird", "blink_cash")).toBeNull();
  });
  it("maps the columns of an orders row and defaults the rest to cash", () => {
    expect(toOrderRow({ id: "x" })).toMatchObject({ paymentMethod: "cash", paymentStatus: null });
    expect(toOrderRow({ id: "x", payment_method: "blink_cash", payment_status: "held" })).toMatchObject({ paymentMethod: "blink_cash", paymentStatus: "held" });
  });
  it("merges payment columns fetched apart from the search", () => {
    const rows = withPayment([row({ id: "a" }), row({ id: "b" })], new Map([["a", { payment_method: "blink_cash", payment_status: "released" }]]));
    expect(rows[0]).toMatchObject({ paymentMethod: "blink_cash", paymentStatus: "released" });
    expect(rows[1]).toMatchObject({ paymentMethod: "cash", paymentStatus: null });
  });
});
