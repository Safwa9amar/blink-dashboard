import { describe, expect, it } from "vitest";
import { normalizePromoDraft, promoDraftMessages } from "./ai";

describe("normalizePromoDraft", () => {
  it("shapes a clean promo draft as form strings", () => {
    const d = normalizePromoDraft({
      kind: "promo",
      category: "food",
      title: "Ramadan Nights",
      subtitle: "25% off dinner",
      discount_type: "percent",
      discount_value: 25,
      min_order: 1500,
      max_discount: 500,
      valid_days: 14,
      action: "copy",
      code: "ramadan25",
      badge_text: "Hot",
    });
    expect(d).toMatchObject({
      kind: "promo",
      category: "FOOD",
      title: "Ramadan Nights",
      discount_type: "percent",
      discount_value: "25",
      min_order: "1500",
      max_discount: "500",
      valid_days: "14",
      action: "copy",
      code: "RAMADAN25",
      badge_text: "", // deal-only field dropped on a promo
    });
  });

  it("unwraps a nested object and reads numbers written as text", () => {
    const d = normalizePromoDraft({
      promotion: { kind: "deal", category: "Grocery", title: "Weekend Basket", discount_type: "fixed", discount_value: "500 Da", info_icon: "Gift" },
    });
    expect(d.kind).toBe("deal");
    expect(d.category).toBe("Grocery");
    expect(d.discount_value).toBe("500");
    expect(d.info_icon).toBe("gift");
    expect(d.max_discount).toBe("");
  });

  it("drops values the form would reject", () => {
    const d = normalizePromoDraft({
      kind: "promo",
      category: "Bakery",
      title: "Free Delivery Week",
      discount_type: "free_delivery",
      discount_value: 100,
      valid_days: 0,
      action: "copy",
      code: "no",
    });
    expect(d.category).toBe("");
    expect(d.discount_value).toBe("");
    expect(d.valid_days).toBe("");
    expect(d.code).toBe("");
    expect(d.action).toBe("activate"); // copy needs a code
  });

  it("rejects a percentage above 100 and a draft without a title", () => {
    expect(normalizePromoDraft({ title: "x", discount_type: "percent", discount_value: 150 }).discount_value).toBe("");
    expect(() => normalizePromoDraft({ subtitle: "no title" })).toThrow();
    expect(() => normalizePromoDraft(null)).toThrow();
  });
});

describe("promoDraftMessages", () => {
  it("adds the kind and deal categories to the brief", () => {
    const [, user] = promoDraftMessages({ topic: "Weekend deal", kind: "deal", dealCategories: ["Grocery", ""] });
    expect(user.content).toContain("Weekend deal");
    expect(user.content).toContain("Kind: deal");
    expect(user.content).toContain("Grocery");
  });

  it("ignores an unknown kind", () => {
    const [, user] = promoDraftMessages({ topic: "x", kind: "banner" });
    expect(user.content).not.toContain("Kind:");
  });
});
