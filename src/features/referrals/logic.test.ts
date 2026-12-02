import { describe, expect, it } from "vitest";
import {
  allowedActions,
  isReferralsPending,
  pageQuery,
  parseFilters,
  serverQuery,
  settingsToBody,
  settingsToForm,
  toReferralRow,
  toSummary,
  validateReason,
  validateSettings,
} from "./logic";

describe("parseFilters", () => {
  it("accepts known values only", () => {
    expect(parseFilters({ status: "held", flag: "burst", q: " ali ", page: "3" })).toEqual({ status: "held", flag: "burst", q: "ali", page: 3 });
    expect(parseFilters({ status: "x", flag: "any", page: "-2" })).toEqual({ status: "", flag: "", q: "", page: 1 });
    expect(parseFilters({ status: ["pending", "held"] }).status).toBe("pending");
  });
});

describe("queries", () => {
  it("builds server and page queries", () => {
    const f = parseFilters({ status: "pending", q: "a b" });
    expect(serverQuery(f)).toBe("status=pending&q=a+b&page=1&limit=20");
    expect(pageQuery(f)).toBe("?status=pending&q=a+b");
    expect(pageQuery(parseFilters({}))).toBe("");
    expect(pageQuery({ ...f, page: 2 })).toContain("page=2");
  });
});

describe("mapping", () => {
  it("normalises rows", () => {
    const r = toReferralRow({
      id: "1",
      referrer: { id: "u", name: "A", phone: "05" },
      friend: null,
      status: "weird",
      reward_amount: "500.00",
      flags: ["burst", "nope"],
    });
    expect(r).toMatchObject({ status: "pending", reward_amount: 500, flags: ["burst"], friend: null });
    expect(toSummary(undefined).total).toBe(0);
  });
});

describe("actions", () => {
  it("only pending and held can change", () => {
    expect(allowedActions("pending")).toEqual(["hold", "cancel"]);
    expect(allowedActions("held")).toEqual(["release", "cancel"]);
    expect(allowedActions("completed")).toEqual([]);
    expect(allowedActions("cancelled")).toEqual([]);
  });
  it("reason needs 5 characters", () => {
    expect(validateReason(" ab ")).toBe("reason_short");
    expect(validateReason("same address")).toBeNull();
  });
});

describe("settings", () => {
  const f = settingsToForm({ reward_amount: 500, discount_amount: 500, min_order: 1000, enabled: true });
  it("validates ranges", () => {
    expect(validateSettings(f)).toEqual({});
    expect(validateSettings({ ...f, reward_amount: "5001" }).reward_amount).toBe("amount_range");
    expect(validateSettings({ ...f, min_order: "20001" }).min_order).toBe("amount_range");
    expect(validateSettings({ ...f, discount_amount: "" }).discount_amount).toBe("amount_required");
    expect(validateSettings({ ...f, reward_amount: "0" })).toEqual({});
  });
  it("maps Arabic digits to the body", () => {
    expect(settingsToBody({ ...f, reward_amount: "٦٠٠", enabled: false })).toEqual({ reward_amount: 600, discount_amount: 500, min_order: 1000, enabled: false });
  });
});

describe("pending", () => {
  it("detects an undeployed server", () => {
    expect(isReferralsPending(404)).toBe(true);
    expect(isReferralsPending(500, "relation referral_settings does not exist")).toBe(true);
    expect(isReferralsPending(500, "x")).toBe(false);
  });
});
