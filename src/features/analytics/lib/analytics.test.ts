import { describe, expect, it } from "vitest";
import { DEFAULT_RANGE, parseRange, parseWilaya, rangeWindow } from "./ranges";
import {
  allZero,
  barWidth,
  bucketLabel,
  changePct,
  changePoints,
  heatStep,
  share,
  stackRows,
} from "./metrics";
import { toCustomers, toOverview, toRetention, toRiders, toStores } from "./normalize";
import { isMissingFunction } from "./rpc";

describe("ranges", () => {
  it("falls back to 8 weeks for anything unknown", () => {
    expect(parseRange(undefined)).toBe(DEFAULT_RANGE);
    expect(parseRange("90d")).toBe("8w");
    expect(parseRange("7d")).toBe("7d");
    expect(parseRange(["12m", "7d"])).toBe("12m");
  });
  it("cleans the wilaya", () => {
    expect(parseWilaya("  Alger\n")).toBe("Alger");
    expect(parseWilaya(undefined)).toBe("");
    expect(parseWilaya("x".repeat(100))).toHaveLength(40);
  });
  it("starts at Algiers midnight and picks the bucket size", () => {
    const now = new Date("2026-12-02T10:30:00Z");
    const w = rangeWindow("7d", now);
    expect(w.granularity).toBe("day");
    expect(w.from).toBe("2026-11-25T23:00:00.000Z"); // 26 Nov 00:00 Algiers
    expect(w.to).toBe(now.toISOString());
    expect(rangeWindow("8w", now).granularity).toBe("week");
    expect(rangeWindow("12m", now).granularity).toBe("month");
  });
  it("rolls to the next Algiers day after 23:00 UTC", () => {
    const w = rangeWindow("7d", new Date("2026-12-02T23:30:00Z"));
    expect(w.from).toBe("2026-11-26T23:00:00.000Z");
  });
});

describe("metrics", () => {
  it("changePct guards a zero baseline", () => {
    expect(changePct(120, 100)).toBe(20);
    expect(changePct(50, 100)).toBe(-50);
    expect(changePct(10, 0)).toBeNull();
    expect(changePct(0, 0)).toBeNull();
    expect(changePct(NaN, 5)).toBeNull();
  });
  it("changePoints and share", () => {
    expect(changePoints(12.5, 10)).toBe(2.5);
    expect(share(1, 0)).toBe(0);
    expect(share(1, 4)).toBe(25);
  });
  it("shapes buckets with totals", () => {
    const rows = stackRows(
      [{ start: "2026-11-26T23:00:00Z", merchant: 100, shopper: 50, courier: 0, ride: 25 }],
      "day",
      "en"
    );
    expect(rows[0].total).toBe(175);
    expect(rows[0].label).toBe("27 Nov");
    expect(allZero(rows, ["merchant", "shopper", "courier", "ride"])).toBe(false);
    expect(allZero([], ["merchant"])).toBe(true);
  });
  it("labels months and survives a bad date", () => {
    expect(bucketLabel("nope", "day", "en")).toBe("");
    expect(bucketLabel("2026-11-30T23:00:00Z", "month", "en")).toContain("Dec");
  });
  it("barWidth and heatStep never divide by zero", () => {
    expect(barWidth(5, 0)).toBe(0);
    expect(barWidth(0, 10)).toBe(0);
    expect(barWidth(10, 10)).toBe(100);
    expect(barWidth(0.1, 100)).toBe(2);
    expect(heatStep(null)).toBeNull();
    expect(heatStep(0)).toBe(0);
    expect(heatStep(5)).toBe(1);
    expect(heatStep(30)).toBe(3);
    expect(heatStep(100)).toBe(4);
  });
});

describe("normalizers", () => {
  it("turns null / garbage into empty data", () => {
    const o = toOverview(null);
    expect(o.kpis.revenue).toBe(0);
    expect(o.buckets).toEqual([]);
    expect(toRetention("x")).toEqual([]);
    expect(toStores(undefined)).toEqual([]);
    expect(toRiders({})).toEqual([]);
    expect(toCustomers(null).by_day).toEqual([]);
  });
  it("coerces numeric strings and keeps rates as 0..100", () => {
    const o = toOverview({
      kpis: { revenue: "1200.5", no_rider_rate: 12.5, no_rider_rate_prev: null },
      by_wilaya: [
        { wilaya: "Oran", orders: 2 },
        { wilaya: null, orders: "9" },
      ],
    });
    expect(o.kpis.revenue).toBe(1200.5);
    expect(o.kpis.no_rider_rate).toBe(12.5);
    expect(o.kpis.no_rider_rate_prev).toBe(0);
    expect(o.by_wilaya[0]).toEqual({ wilaya: "—", orders: 9 });
  });
  it("keeps missing ratings and medians as null", () => {
    const [s] = toStores([{ id: "a", name: "S", orders: 1, rating: null, median_prep_min: null }]);
    expect(s.rating).toBeNull();
    expect(s.median_prep_min).toBeNull();
    const [r] = toRiders([{ id: "r", cancel_rate: 0.8 }]);
    expect(r.cancel_rate).toBe(0.8);
    expect(toRiders([{ id: "r", cancel_rate: 140 }])[0].cancel_rate).toBe(100);
    expect(toCustomers({ orders_per_customer: null }).orders_per_customer).toBeNull();
  });
  it("keeps null cells in the retention matrix", () => {
    const [c] = toRetention([{ cohort: "2026-09", size: 10, months: [100, 40, null] }]);
    expect(c.months).toEqual([100, 40, null]);
  });
});

describe("rpc errors", () => {
  it("recognises a missing function", () => {
    expect(isMissingFunction({ code: "PGRST202" })).toBe(true);
    expect(isMissingFunction({ code: "42883" })).toBe(true);
    expect(isMissingFunction({ message: "Could not find the function public.analytics_overview" })).toBe(true);
    expect(isMissingFunction({ code: "57014", message: "timeout" })).toBe(false);
    expect(isMissingFunction(null)).toBe(false);
  });
});
