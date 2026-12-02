import type { PosHealth, PosOverview, PosStore } from "../types";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

const num = (v: unknown): number => {
  const x = typeof v === "number" ? v : typeof v === "string" ? Number(v) : 0;
  return Number.isFinite(x) ? x : 0;
};

const HEALTH: PosHealth[] = ["good", "warning", "inactive"];

/** Shape the pos_overview jsonb. Missing pieces become 0 / [] so the page shows honest zeros. */
export function toPosOverview(raw: unknown): PosOverview {
  const r = obj(raw);
  const k = obj(r.kpis);
  const stores: PosStore[] = (Array.isArray(r.stores) ? r.stores : []).map((x) => {
    const s = obj(x);
    const health = HEALTH.includes(s.health as PosHealth) ? (s.health as PosHealth) : "inactive";
    const last = s.last_sale_at ? String(s.last_sale_at) : null;
    return {
      store_id: String(s.store_id ?? ""),
      name: s.name ? String(s.name) : "—",
      tills_open: num(s.tills_open),
      sales_today: num(s.sales_today),
      sales_7d: num(s.sales_7d),
      receipts_7d: num(s.receipts_7d),
      last_sale_at: last && !Number.isNaN(new Date(last).getTime()) ? last : null,
      features: Array.isArray(s.features) ? s.features.filter((f) => f != null && f !== "").map(String) : [],
      flexy_failures: num(s.flexy_failures),
      health,
    };
  });
  return {
    kpis: {
      stores: num(k.stores),
      new_this_month: num(k.new_this_month),
      sales_today: num(k.sales_today),
      receipts_today: num(k.receipts_today),
      tills_open: num(k.tills_open),
      stores_open: num(k.stores_open),
      need_help: num(k.need_help),
    },
    stores,
  };
}

export type HealthReason =
  | { key: "good" }
  | { key: "flexy"; n: number }
  | { key: "no_sale_days"; n: number }
  | { key: "never_sold" }
  | { key: "quiet" };

/** Whole days since an ISO instant, never negative; null when unknown. */
export function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

/** Plain-words reason behind a store's health badge, from its own numbers. */
export function healthReason(s: PosStore, now: Date): HealthReason {
  if (s.health === "good") return { key: "good" };
  if (s.health === "warning") return s.flexy_failures > 0 ? { key: "flexy", n: s.flexy_failures } : { key: "quiet" };
  const d = daysSince(s.last_sale_at, now);
  return d == null ? { key: "never_sold" } : { key: "no_sale_days", n: d };
}

/** Nicest text for an unknown feature key: "bar_code" -> "Bar code". */
export function humanizeFeature(key: string): string {
  const s = key.replace(/[_-]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : key;
}
