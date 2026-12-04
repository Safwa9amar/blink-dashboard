// Delivery configuration of a store, controlled only by Blink staff.
// `delivery_fee` / `min_order` are DZD numerics >= 0 (min_order 0 = no minimum);
// `delivery_time` is free text like "15-25" (minutes), nullable.

export interface StoreDelivery {
  delivery_fee: number;
  min_order: number;
  delivery_time: string | null;
}

export type DeliveryInput = { delivery_fee: unknown; min_order: unknown; delivery_time: unknown };

export type DeliveryResult =
  | { ok: true; value: StoreDelivery }
  | { ok: false; field: "delivery_fee" | "min_order" | "delivery_time" };

const TIME = /^\d+(-\d+)?$/;
const MAX_AMOUNT = 1_000_000;

function amount(v: unknown): number | null {
  const n = typeof v === "string" ? (v.trim() === "" ? NaN : Number(v)) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) return null;
  return Math.round(n * 100) / 100;
}

export function parseDelivery(input: DeliveryInput): DeliveryResult {
  const fee = amount(input.delivery_fee);
  if (fee === null) return { ok: false, field: "delivery_fee" };
  const min = amount(input.min_order);
  if (min === null) return { ok: false, field: "min_order" };
  const raw = typeof input.delivery_time === "string" ? input.delivery_time.trim() : "";
  if (input.delivery_time != null && typeof input.delivery_time !== "string") {
    return { ok: false, field: "delivery_time" };
  }
  if (raw.length > 20 || (raw !== "" && !TIME.test(raw))) return { ok: false, field: "delivery_time" };
  return { ok: true, value: { delivery_fee: fee, min_order: min, delivery_time: raw === "" ? null : raw } };
}
