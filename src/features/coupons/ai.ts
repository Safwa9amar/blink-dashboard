// AI draft generation for a staff-issued coupon — the prompt + tolerant normalizer
// handed to the shared AI client (src/lib/ai). Pure data/strings (no server-only
// code), so it's safe to import from both the streaming route and the form.
// Mirrors src/features/promotions/ai.ts.

import type { ChatMessage } from "@/lib/ai";
import { pickEnum, pickNum, pickStr, unwrap } from "@/lib/ai/coerce";
import { COUPON_ART } from "./status";
import type { CouponDiscountType } from "./types";

const DISCOUNT_TYPES: CouponDiscountType[] = ["percent", "fixed", "free_delivery"];

// What the model returns, shaped as form strings. "" = no suggestion.
export interface CouponDraft {
  title: string;
  discount_type: CouponDiscountType | "";
  discount_value: string;
  min_order: string;
  max_discount: string;
  art: string;
  /** Days from today until the coupon expires. */
  valid_days: string;
  /** Internal staff note (why the coupon was issued). */
  note: string;
}

const SYSTEM = `You are the customer-care assistant for Blink, a multi-service delivery super-app for the Algerian market (rides, food, supermarket, marketplace, cosmetics, parcels). Amounts are in Algerian Dinar, written "Da". A staff member describes why they want to give ONE customer a personal coupon (an apology, a goodwill gesture, a reward…); you propose the coupon.

Fields:
- title: the name the customer sees on the coupon card, at most ~40 characters, no trailing period. Write it in the language the brief is written in (English, French or Arabic).
- discount_type: "percent", "fixed" (an amount in Da) or "free_delivery".
- discount_value: a number — the percentage (1-100) or the amount in Da. 0 for free_delivery.
- min_order: minimum order in Da to use it (0 for none).
- max_discount: for "percent" only, the cap in Da (null for no cap).
- art: the card illustration — the service the coupon fits best, one of: ${COUPON_ART.join(", ")} ("others" when unsure).
- valid_days: days until it expires, counted from today (integer, usually 7-30).
- note: one short internal sentence for other staff explaining why it was issued. Never shown to the customer.

Stay proportionate: follow any amount the brief gives, and when it gives none, propose a modest value that fits the situation. Never promise more than the brief asks for.

Respond with ONLY this exact JSON object — no markdown, no commentary:
{
  "title": "...",
  "discount_type": "percent" | "fixed" | "free_delivery",
  "discount_value": 0,
  "min_order": 0,
  "max_discount": null,
  "art": "others",
  "valid_days": 14,
  "note": "..."
}
Use exactly these keys, with numbers as JSON numbers.`;

export function couponDraftMessages(req: { topic: string }): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: `Coupon brief: ${req.topic}` },
  ];
}

// Coerces whatever the model returned into form-ready strings, dropping values
// the form would reject. Throws if there is no title (nothing usable).
export function normalizeCouponDraft(raw: unknown): CouponDraft {
  const o = unwrap(raw, "title", ["coupon", "voucher", "draft", "data", "result"]);
  const title = pickStr(o, "title", "name", "headline");
  if (!title) throw new Error("The model returned an unexpected JSON shape — try again or switch model.");

  const discount_type = pickEnum(o, DISCOUNT_TYPES, "discount_type", "discountType", "type");
  const free = discount_type === "free_delivery";

  return {
    title: title.slice(0, 80),
    discount_type,
    discount_value: free
      ? ""
      : pickNum(o, ["discount_value", "discountValue", "value"], {
          min: 0.01,
          max: discount_type === "percent" ? 100 : Infinity,
        }),
    min_order: pickNum(o, ["min_order", "minOrder", "minimum_order"]),
    max_discount: discount_type === "percent" ? pickNum(o, ["max_discount", "maxDiscount", "cap"], { min: 0.01 }) : "",
    art: pickEnum(o, COUPON_ART, "art", "category", "service"),
    valid_days: pickNum(o, ["valid_days", "validDays", "expires_in_days"], { min: 1, max: 365, integer: true }),
    note: pickStr(o, "note", "reason", "internal_note").slice(0, 300),
  };
}
