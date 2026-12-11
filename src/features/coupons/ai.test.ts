import { describe, expect, it } from "vitest";
import { normalizeCouponDraft } from "./ai";

describe("normalizeCouponDraft", () => {
  it("shapes a clean draft as form strings", () => {
    const d = normalizeCouponDraft({
      title: "Sorry for the delay",
      discount_type: "fixed",
      discount_value: 300,
      min_order: 0,
      max_discount: 200,
      art: "food",
      valid_days: 14,
      note: "Order arrived two hours late.",
    });
    expect(d).toEqual({
      title: "Sorry for the delay",
      discount_type: "fixed",
      discount_value: "300",
      min_order: "0",
      max_discount: "", // a cap only applies to a percentage
      art: "food",
      valid_days: "14",
      note: "Order arrived two hours late.",
    });
  });

  it("unwraps a nested object and drops invalid values", () => {
    const d = normalizeCouponDraft({
      coupon: { title: "Thank you", discount_type: "percent", discount_value: "120%", art: "pizza", valid_days: 900 },
    });
    expect(d.title).toBe("Thank you");
    expect(d.discount_type).toBe("percent");
    expect(d.discount_value).toBe("");
    expect(d.art).toBe("");
    expect(d.valid_days).toBe("");
  });

  it("clears the value for free delivery and throws without a title", () => {
    expect(normalizeCouponDraft({ title: "Free ride home", discount_type: "free delivery", discount_value: 0 })).toMatchObject({
      discount_type: "free_delivery",
      discount_value: "",
    });
    expect(() => normalizeCouponDraft({ note: "nothing" })).toThrow();
  });
});
