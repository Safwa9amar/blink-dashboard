import { describe, expect, it } from "vitest";
import { daysSince, healthReason, humanizeFeature, toPosOverview } from "./pos";
import type { PosStore } from "../types";

const base: PosStore = {
  store_id: "s",
  name: "S",
  tills_open: 0,
  sales_today: 0,
  sales_7d: 0,
  receipts_7d: 0,
  last_sale_at: null,
  features: [],
  flexy_failures: 0,
  health: "good",
};
const now = new Date("2026-12-02T12:00:00Z");

describe("pos", () => {
  it("handles an empty / null payload", () => {
    const o = toPosOverview(null);
    expect(o.stores).toEqual([]);
    expect(o.kpis.stores).toBe(0);
  });
  it("coerces numbers and unknown health", () => {
    const o = toPosOverview({
      kpis: { stores: "3", sales_today: 1500 },
      stores: [{ store_id: "a", name: "A", sales_7d: "20", health: "weird", features: ["flexy", null, ""], last_sale_at: "bad" }],
    });
    expect(o.kpis.stores).toBe(3);
    expect(o.stores[0].sales_7d).toBe(20);
    expect(o.stores[0].health).toBe("inactive");
    expect(o.stores[0].features).toEqual(["flexy"]);
    expect(o.stores[0].last_sale_at).toBeNull();
  });
  it("explains health in plain terms", () => {
    expect(healthReason(base, now)).toEqual({ key: "good" });
    expect(healthReason({ ...base, health: "warning", flexy_failures: 2 }, now)).toEqual({ key: "flexy", n: 2 });
    expect(healthReason({ ...base, health: "warning" }, now)).toEqual({ key: "quiet" });
    expect(healthReason({ ...base, health: "inactive" }, now)).toEqual({ key: "never_sold" });
    expect(healthReason({ ...base, health: "inactive", last_sale_at: "2026-11-25T12:00:00Z" }, now)).toEqual({
      key: "no_sale_days",
      n: 7,
    });
  });
  it("daysSince never goes negative", () => {
    expect(daysSince("2026-12-05T00:00:00Z", now)).toBe(0);
    expect(daysSince(null, now)).toBeNull();
  });
  it("humanizes feature keys", () => {
    expect(humanizeFeature("bar_code")).toBe("Bar code");
  });
});
