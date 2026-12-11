// AI draft generation for promotions — the prompt + tolerant normalizer handed to
// the shared AI client (src/lib/ai). Pure data/strings (no server-only code), so
// it's safe to import from both the streaming route and the form. Mirrors
// src/features/notifications/ai.ts.

import type { ChatMessage } from "@/lib/ai";
import { pickEnum, pickNum, pickStr, unwrap } from "@/lib/ai/coerce";
import { ACTIONS, CATEGORIES, DISCOUNT_TYPES, INFO_ICONS, KINDS } from "./form";
import type { DiscountType, PromotionAction, PromotionKind } from "./types";

// What the model returns, already shaped as form strings. "" = no suggestion
// (the form keeps its current value).
export interface PromoDraft {
  kind: PromotionKind | "";
  category: string;
  title: string;
  subtitle: string;
  code: string;
  action: PromotionAction | "";
  discount_type: DiscountType | "";
  discount_value: string;
  min_order: string;
  max_discount: string;
  valid_days: string;
  badge_text: string;
  value_text: string;
  info_text: string;
  info_icon: string;
}

// Optional context from the form so the draft fits what the operator is editing.
export interface PromoDraftRequest {
  topic: string;
  /** Set when editing an existing promotion: keep its kind. */
  kind?: string;
  /** Deal chips already in use, offered to the model as category suggestions. */
  dealCategories?: string[];
}

const SYSTEM = `You are the marketing assistant for Blink, a multi-service delivery super-app for the Algerian market (rides, food, supermarket, marketplace, cosmetics, parcels). Amounts are in Algerian Dinar, written "Da". From a short brief you design ONE promotion campaign for the customer app.

There are two kinds:
- "promo": a card in the app's Promos tab. Its category is exactly one of: ${CATEGORIES.join(", ")}.
- "deal": a card in the home "Top Deals" row, usually tied to a store. Its category is a short free-text chip (e.g. "Food & Drinks", "Grocery", "Fashion", "Beauty").

Fields:
- title: the card headline, punchy, at most ~40 characters, no trailing period.
- subtitle: one short supporting line, at most ~70 characters.
- discount_type: "percent", "fixed" (an amount in Da) or "free_delivery".
- discount_value: a number — the percentage (1-100) or the amount in Da. 0 for free_delivery.
- min_order: minimum order in Da to use it (0 for none).
- max_discount: for "percent" only, the cap in Da (null for no cap).
- valid_days: how many days a customer's coupon stays valid after they get it (integer, usually 7-30).
- action: how customers get it — "activate" or "claim" (both issue a personal coupon), "copy" (shows a code to copy — requires "code") or "view" (opens the store).
- code: an optional promo code, 3-24 characters, uppercase letters and digits only (e.g. "RAMADAN25"). Use null when no code fits.
- For a "deal" only: badge_text (1-2 words, e.g. "Hot"), value_text (a compact value such as "-30%" or "500 Da"), info_text (a short detail such as "Ends Sunday") and info_icon (one of: ${INFO_ICONS.join(", ")}). Use null for these on a "promo".

Write the customer-facing text (title, subtitle, badge_text, value_text, info_text) in the language the brief is written in — English, French or Arabic — as idiomatic copy. Keep numbers realistic for Algeria and consistent with the brief; never invent a discount larger than the brief asks for.

Respond with ONLY this exact JSON object — no markdown, no commentary:
{
  "kind": "promo" | "deal",
  "category": "...",
  "title": "...",
  "subtitle": "...",
  "discount_type": "percent" | "fixed" | "free_delivery",
  "discount_value": 0,
  "min_order": 0,
  "max_discount": null,
  "valid_days": 30,
  "action": "activate" | "copy" | "claim" | "view",
  "code": null,
  "badge_text": null,
  "value_text": null,
  "info_text": null,
  "info_icon": null
}
Use exactly these keys, with numbers as JSON numbers.`;

// Builds the chat messages for one draft request, weaving in the form's context.
export function promoDraftMessages(req: PromoDraftRequest): ChatMessage[] {
  const lines = [`Promotion brief: ${req.topic}`];
  if (req.kind && (KINDS as string[]).includes(req.kind)) {
    lines.push(`Kind: ${req.kind} (keep it).`);
  }
  const chips = (req.dealCategories ?? [])
    .filter((c) => typeof c === "string" && c.trim())
    .slice(0, 12)
    .map((c) => c.trim().slice(0, 40));
  if (chips.length) {
    lines.push(`Deal categories already in use (prefer one of them for a deal): ${chips.join(", ")}.`);
  }
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: lines.join("\n") },
  ];
}

// ─── Tolerant draft normalization ────────────────────────────────────
// Without a JSON-schema constraint the model may wrap the object, send numbers as
// text ("30%") or pick values outside the allowed lists. This coerces whatever
// came back into form-ready strings and drops anything the form would reject.
// Throws if there is no title (nothing usable).

const CODE_RE = /^[A-Z0-9_-]{3,24}$/;

export function normalizePromoDraft(raw: unknown): PromoDraft {
  const o = unwrap(raw, "title", ["promotion", "promo", "deal", "campaign", "draft", "data", "result"]);
  const title = pickStr(o, "title", "headline", "name");
  if (!title) throw new Error("The model returned an unexpected JSON shape — try again or switch model.");

  const kind = pickEnum(o, KINDS, "kind", "type");
  const discount_type = pickEnum(o, DISCOUNT_TYPES, "discount_type", "discountType");

  // A promo's category must be one of the service codes; a deal's is free text.
  const rawCategory = pickStr(o, "category", "chip");
  const code = (CATEGORIES as readonly string[]).find((c) => c === rawCategory.toUpperCase());
  const category = kind === "deal" ? rawCategory.slice(0, 40) : (code ?? "");

  const promoCode = pickStr(o, "code", "promo_code").toUpperCase().replace(/\s+/g, "");
  const validCode = CODE_RE.test(promoCode) ? promoCode : "";

  let action = pickEnum(o, ACTIONS, "action", "action_type");
  // "Copy code" without a code can't be saved — fall back to issuing a coupon.
  if (action === "copy" && !validCode) action = "activate";

  const free = discount_type === "free_delivery";
  const icon = pickEnum(o, INFO_ICONS, "info_icon", "icon");
  const deal = kind === "deal";

  return {
    kind,
    category,
    title: title.slice(0, 80),
    subtitle: pickStr(o, "subtitle", "description", "tagline").slice(0, 140),
    code: validCode,
    action,
    discount_type,
    discount_value: free
      ? ""
      : pickNum(o, ["discount_value", "discountValue", "value"], {
          min: 0.01,
          max: discount_type === "percent" ? 100 : Infinity,
        }),
    min_order: pickNum(o, ["min_order", "minOrder", "minimum_order"]),
    max_discount: discount_type === "percent" ? pickNum(o, ["max_discount", "maxDiscount", "cap"], { min: 0.01 }) : "",
    valid_days: pickNum(o, ["valid_days", "validDays", "validity_days"], { min: 1, max: 365, integer: true }),
    badge_text: deal ? pickStr(o, "badge_text", "badge").slice(0, 24) : "",
    value_text: deal ? pickStr(o, "value_text", "value_label").slice(0, 24) : "",
    info_text: deal ? pickStr(o, "info_text", "info").slice(0, 60) : "",
    info_icon: deal ? icon : "",
  };
}
