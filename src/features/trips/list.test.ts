import { describe, expect, it } from "vitest";
import { parseTripFilters, toTripRow, tripFiltersToQuery, tripSearchArgs, tripsToCsv } from "./list";

describe("trip filters", () => {
  it("parses, defaults and round-trips", () => {
    expect(parseTripFilters(new URLSearchParams("tab=bogus&range=30d&q=%20TR-1 "))).toEqual({ tab: "all", q: "TR-1", range: "30d" });
    expect(tripFiltersToQuery(parseTripFilters(new URLSearchParams()))).toBe("");
    const q = tripFiltersToQuery({ tab: "under_review", q: "a b", range: "today" });
    expect(parseTripFilters(new URLSearchParams(q))).toEqual({ tab: "under_review", q: "a b", range: "today" });
  });
  it("maps to rpc arguments", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    expect(tripSearchArgs({ tab: "all", q: " x ", range: "all" }, now)).toEqual({ p_q: "x", p_statuses: null, p_from: null, p_to: null });
    expect(tripSearchArgs({ tab: "completed", q: "", range: "today" }, now)).toMatchObject({ p_statuses: ["completed"], p_from: "2026-12-01T23:00:00.000Z" });
  });
});

describe("trip rows", () => {
  it("maps a row and tolerates numeric strings", () => {
    expect(toTripRow({ id: "t", display_id: "TR-1", distance_km: "3.2", net_payout: 410, status: "completed" })).toMatchObject({
      displayId: "TR-1", distanceKm: 3.2, payout: 410, pickup: "",
    });
    expect(toTripRow({}).payout).toBeNull();
  });
  it("exports an injection-safe csv", () => {
    const csv = tripsToCsv([toTripRow({ id: "t", display_id: "TR-1", pickup_label: "=cmd", status: "completed" })], {
      headers: { id: "ID", pickup: "Pickup", dropoff: "Dropoff", status: "Status", distance: "Km", payout: "Payout", created: "Created" },
      status: (v) => v,
    });
    expect(csv).toContain("'=cmd");
  });
});
