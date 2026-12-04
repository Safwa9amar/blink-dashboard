import { describe, expect, it } from "vitest";
import { parseDelivery } from "./delivery";

describe("parseDelivery", () => {
  it("accepts valid values and empties time to null", () => {
    expect(parseDelivery({ delivery_fee: "150", min_order: 0, delivery_time: "" })).toEqual({
      ok: true,
      value: { delivery_fee: 150, min_order: 0, delivery_time: null },
    });
    expect(parseDelivery({ delivery_fee: 0, min_order: "500.5", delivery_time: " 15-25 " })).toEqual({
      ok: true,
      value: { delivery_fee: 0, min_order: 500.5, delivery_time: "15-25" },
    });
  });
  it("rejects negatives, NaN and blanks", () => {
    expect(parseDelivery({ delivery_fee: -1, min_order: 0, delivery_time: null })).toEqual({ ok: false, field: "delivery_fee" });
    expect(parseDelivery({ delivery_fee: 1, min_order: "", delivery_time: null })).toEqual({ ok: false, field: "min_order" });
    expect(parseDelivery({ delivery_fee: "abc", min_order: 0, delivery_time: null })).toEqual({ ok: false, field: "delivery_fee" });
  });
  it("rejects bad delivery_time", () => {
    for (const bad of ["fast", "15-", "15-25-30", "1".repeat(21)]) {
      expect(parseDelivery({ delivery_fee: 0, min_order: 0, delivery_time: bad })).toEqual({ ok: false, field: "delivery_time" });
    }
  });
});
