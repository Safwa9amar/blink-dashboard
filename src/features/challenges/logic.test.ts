import { describe, expect, it } from "vitest";
import {
  DEFAULT_BENEFIT_FORM,
  DEFAULT_CHALLENGE_FORM,
  benefitStatus,
  benefitToBody,
  challengeStatus,
  challengeToBody,
  challengeToForm,
  fromAlgiersInput,
  isFrozen,
  isPerksPending,
  pickList,
  tabFor,
  toAlgiersInput,
  toChallengeRow,
  validateBenefitForm,
  validateChallengeForm,
  type ChallengeFormValues,
} from "./logic";

const ok: ChallengeFormValues = {
  ...DEFAULT_CHALLENGE_FORM,
  title: "Lunch rush",
  rules: "Do trips",
  reward_amount: "2000",
  target: "15",
  starts_at: "2026-12-06T08:00",
  ends_at: "2026-12-12T20:00",
};

describe("Algiers time", () => {
  it("shifts by one hour both ways", () => {
    expect(fromAlgiersInput("2026-12-06T08:00")).toBe("2026-12-06T07:00:00.000Z");
    expect(toAlgiersInput("2026-12-06T07:00:00.000Z")).toBe("2026-12-06T08:00");
  });
  it("crosses midnight", () => {
    expect(toAlgiersInput("2026-12-06T23:30:00.000Z")).toBe("2026-12-07T00:30");
    expect(fromAlgiersInput("2026-12-07T00:30")).toBe("2026-12-06T23:30:00.000Z");
  });
  it("rejects blank and impossible dates", () => {
    expect(fromAlgiersInput("")).toBeNull();
    expect(fromAlgiersInput("2026-02-31T10:00")).toBeNull();
    expect(toAlgiersInput(null)).toBe("");
  });
});

describe("status", () => {
  const now = new Date("2026-12-10T12:00:00Z").getTime();
  const base = { starts_at: "2026-12-06T00:00:00Z", ends_at: "2026-12-12T00:00:00Z", is_active: true };
  it("covers the four states", () => {
    expect(challengeStatus(base, now)).toBe("live");
    expect(challengeStatus({ ...base, starts_at: "2026-12-11T00:00:00Z" }, now)).toBe("scheduled");
    expect(challengeStatus({ ...base, ends_at: "2026-12-09T00:00:00Z" }, now)).toBe("ended");
    expect(challengeStatus({ ...base, is_active: false }, now)).toBe("inactive");
  });
  it("benefits expire by valid_until", () => {
    expect(benefitStatus({ valid_until: null, is_active: true }, now)).toBe("live");
    expect(benefitStatus({ valid_until: "2026-12-01T00:00:00Z", is_active: true }, now)).toBe("ended");
    expect(benefitStatus({ valid_until: null, is_active: false }, now)).toBe("inactive");
  });
});

describe("validateChallengeForm", () => {
  it("accepts a valid form", () => expect(validateChallengeForm(ok)).toEqual({}));
  it("checks reward range and target", () => {
    expect(validateChallengeForm({ ...ok, reward_amount: "50001" }).reward_amount).toBe("reward_range");
    expect(validateChallengeForm({ ...ok, reward_amount: "" }).reward_amount).toBe("reward_required");
    expect(validateChallengeForm({ ...ok, target: "0" }).target).toBe("target_positive");
  });
  it("hours come as a pair, in order", () => {
    expect(validateChallengeForm({ ...ok, hour_from: "11" }).hour_to).toBe("hours_both");
    expect(validateChallengeForm({ ...ok, hour_from: "15", hour_to: "11" }).hour_to).toBe("hours_order");
    expect(validateChallengeForm({ ...ok, hour_from: "20", hour_to: "24" })).toEqual({});
    expect(validateChallengeForm({ ...ok, hour_from: "24", hour_to: "24" }).hour_from).toBe("hour_from_range");
  });
  it("ends after starts", () => {
    expect(validateChallengeForm({ ...ok, ends_at: "2026-12-05T00:00" }).ends_at).toBe("ends_after_starts");
  });
  it("end may only move later once joined", () => {
    const original = toChallengeRow({ id: "1", title: "t", rules: "r", reward_amount: 1, target_trips: 1, starts_at: "2026-12-06T07:00:00Z", ends_at: "2026-12-12T19:00:00Z", joined: 3 });
    expect(validateChallengeForm({ ...ok, ends_at: "2026-12-10T10:00" }, { audience: "rider", original }).ends_at).toBe("ends_only_later");
    expect(validateChallengeForm({ ...ok, ends_at: "2026-12-13T10:00" }, { audience: "rider", original })).toEqual({});
  });
  it("operation type is agent only", () => {
    expect(validateChallengeForm({ ...ok, operation_type: "deposit" }).operation_type).toBe("operation_rider");
    expect(validateChallengeForm({ ...ok, operation_type: "deposit" }, { audience: "agent" })).toEqual({});
  });
});

describe("challenge mapping", () => {
  it("reads target from either column", () => {
    expect(toChallengeRow({ id: "a", target_operations: "7", operation_type: "withdrawal" })).toMatchObject({ target: 7, operation_type: "withdrawal" });
    expect(toChallengeRow({ id: "a", target_trips: 9 }).target).toBe(9);
  });
  it("round-trips the form", () => {
    const row = toChallengeRow({ id: "a", title: "T", rules: "R", reward_amount: "2000.00", target_trips: 5, hour_from: 11, hour_to: 15, max_cancellations: 1, starts_at: "2026-12-06T07:00:00Z", ends_at: "2026-12-12T19:00:00Z" });
    const form = challengeToForm(row);
    expect(form.starts_at).toBe("2026-12-06T08:00");
    const body = challengeToBody(form, "rider");
    expect(body).toMatchObject({ reward_amount: 2000, target_trips: 5, hour_from: 11, starts_at: "2026-12-06T07:00:00.000Z", ends_at: "2026-12-12T19:00:00.000Z" });
  });
  it("uses target_operations for agents and drops frozen fields once joined", () => {
    expect(challengeToBody({ ...ok, operation_type: "deposit" }, "agent")).toMatchObject({ target_operations: 15, operation_type: "deposit" });
    const body = challengeToBody(ok, "rider", 2);
    expect(Object.keys(body).sort()).toEqual(["ends_at", "image_url", "rules", "title"]);
  });
  it("frozen fields", () => {
    expect(isFrozen("reward_amount", 1)).toBe(true);
    expect(isFrozen("reward_amount", 0)).toBe(false);
    expect(isFrozen("ends_at", 5)).toBe(false);
    expect(isFrozen("title", 5)).toBe(false);
  });
});

describe("benefits", () => {
  const b = { ...DEFAULT_BENEFIT_FORM, partner_name: "Total", offer_text: "15% off" };
  it("validates required fields and category per audience", () => {
    expect(validateBenefitForm(b, "rider")).toEqual({});
    expect(validateBenefitForm({ ...b, partner_name: " " }, "rider").partner_name).toBe("partner_required");
    expect(validateBenefitForm({ ...b, category: "fuel" }, "agent").category).toBe("category_invalid");
  });
  it("cleans lists and blanks", () => {
    const body = benefitToBody({ ...b, redeem_steps: ["a", " ", "b "], terms: [""], valid_until: "2026-12-31T23:30" });
    expect(body).toMatchObject({ redeem_steps: ["a", "b"], terms: [], phone: null, valid_until: "2026-12-31T22:30:00.000Z" });
  });
});

describe("misc", () => {
  it("tabFor", () => {
    expect(tabFor("agent-benefits")).toMatchObject({ audience: "agent", kind: "benefits" });
    expect(tabFor("nope")).toBeNull();
  });
  it("pickList", () => {
    expect(pickList({ challenges: [{ id: 1 }] }, "challenges")).toHaveLength(1);
    expect(pickList([{ id: 1 }], "benefits")).toHaveLength(1);
    expect(pickList(null, "benefits")).toEqual([]);
  });
  it("pending detection", () => {
    expect(isPerksPending(404)).toBe(true);
    expect(isPerksPending(503)).toBe(true);
    expect(isPerksPending(500, 'relation "rider_challenges" does not exist')).toBe(true);
    expect(isPerksPending(500, "boom")).toBe(false);
  });
});

import { coerceBenefitForm, coerceChallengeForm } from "./logic";
describe("coerce", () => {
  it("drops non-strings and unknown keys", () => {
    const c = coerceChallengeForm({ title: 5, rules: "ok", evil: "x" });
    expect(c.title).toBe("");
    expect(c.rules).toBe("ok");
    expect("evil" in c).toBe(false);
    expect(coerceBenefitForm({ terms: ["a", 1] }).terms).toEqual(["a"]);
    expect(coerceBenefitForm(null).redeem_steps).toEqual([""]);
  });
});

describe("merchant audience", () => {
  it("has its own tabs, categories and target field", async () => {
    const m = await import("./logic");
    expect(m.tabFor("merchant-challenges")).toMatchObject({ audience: "merchant", kind: "challenges" });
    expect(m.tabFor("merchant-benefits")).toMatchObject({ audience: "merchant", kind: "benefits" });
    expect(m.BENEFIT_CATEGORIES.merchant).toEqual(["supplies", "services", "other"]);
    expect(m.toChallengeRow({ id: "1", target_orders: 12 }).target).toBe(12);
  });
});
