import { describe, expect, it } from "vitest";
import { avgViewsPerStoreDay, fillDays, leastUsed, parseQuery, sharePct, withKnown } from "./usage";
import { KNOWN_FEATURES, featureLabelKey } from "./known";
import en from "../locales/en.json";
import fr from "../locales/fr.json";
import ar from "../locales/ar.json";

const now = new Date("2026-12-18T10:00:00Z");

describe("parseQuery", () => {
  it("defaults to the last 30 days", () => {
    expect(parseQuery({}, now)).toEqual({ preset: "30", from: "2026-11-19", to: "2026-12-18", storeId: "" });
  });
  it("handles presets and a custom range", () => {
    expect(parseQuery({ range: "7" }, now).from).toBe("2026-12-12");
    expect(parseQuery({ range: "custom", from: "2026-12-10", to: "2026-12-01" }, now)).toMatchObject({ from: "2026-12-01", to: "2026-12-10" });
    expect(parseQuery({ range: "custom", from: "2020-01-01", to: "2026-12-18" }, now).from).toBe("2025-12-18");
    expect(parseQuery({ range: "custom", from: "x" }, now).preset).toBe("30");
  });
  it("accepts only a uuid store", () => {
    expect(parseQuery({ store: "nope" }, now).storeId).toBe("");
    expect(parseQuery({ store: "3f2504e0-4f89-11d3-9a0c-0305e82c3301" }, now).storeId).not.toBe("");
  });
});

describe("ranking helpers", () => {
  it("adds known keys with zero uses and sorts the least used first", () => {
    const rows = [{ key: "a", count: 5, stores: 2 }, { key: "b", count: 1, stores: 1 }];
    expect(withKnown(rows, ["a", "c"]).map((r) => r.key)).toEqual(["a", "b", "c"]);
    expect(leastUsed(rows, ["a", "c"], 2).map((r) => r.key)).toEqual(["c", "b"]);
  });
  it("computes shares and averages", () => {
    expect(sharePct(1, 4)).toBe(25);
    expect(sharePct(1, 0)).toBe(0);
    const daily = [{ day: "d1", page_views: 10, feature_uses: 0, active_stores: 2 }, { day: "d2", page_views: 10, feature_uses: 0, active_stores: 3 }];
    expect(avgViewsPerStoreDay({ totals: { page_views: 20, feature_uses: 0, active_stores: 3, active_days: 2 }, daily })).toBe(4);
  });
  it("fills the missing days", () => {
    expect(fillDays([{ day: "2026-12-02", page_views: 1, feature_uses: 1, active_stores: 1 }], "2026-12-01", "2026-12-03").map((d) => d.page_views)).toEqual([0, 1, 0]);
  });
});

describe("locales", () => {
  it.each([["en", en], ["fr", fr], ["ar", ar]] as const)("%s labels every known feature", (_l, msg) => {
    const labels = (msg as unknown as { posUsage: { features: Record<string, string> } }).posUsage.features;
    for (const k of KNOWN_FEATURES) expect(labels[featureLabelKey(k)], k).toBeTruthy();
  });
});
