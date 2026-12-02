// Pure logic for the referrals page: view models, filters, flags, settings and reason
// validation. No React, no I/O (logic.test.ts).

export type ReferralStatus = "pending" | "held" | "completed" | "cancelled";
export type ReferralFlag = "same_address" | "same_name" | "burst";

export const STATUSES = ["pending", "held", "completed", "cancelled"] as const satisfies readonly ReferralStatus[];
export const FLAGS = ["same_address", "same_name", "burst"] as const satisfies readonly ReferralFlag[];
export const PAGE_SIZE = 20;
export const MIN_REASON = 5;

export interface Person {
  id: string;
  name: string;
  phone: string;
}

export interface ReferralRow {
  id: string;
  referrer: Person;
  friend: Person | null;
  code: string;
  status: ReferralStatus;
  reward_amount: number;
  discount_amount: number;
  flags: ReferralFlag[];
  created_at: string;
  completed_at: string | null;
  order_id: string | null;
}

export interface ReferralSummary {
  total: number;
  this_week: number;
  completed: number;
  reward_total: number;
  flagged_open: number;
}

export interface ReferralSettings {
  reward_amount: number;
  discount_amount: number;
  min_order: number;
  enabled: boolean;
}

export const EMPTY_SUMMARY: ReferralSummary = { total: 0, this_week: 0, completed: 0, reward_total: 0, flagged_open: 0 };
export const DEFAULT_SETTINGS: ReferralSettings = { reward_amount: 500, discount_amount: 500, min_order: 1000, enabled: true };

const num = (v: unknown, d = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

function toPerson(p: unknown): Person | null {
  if (!p || typeof p !== "object") return null;
  const r = p as Record<string, unknown>;
  return { id: String(r.id ?? ""), name: String(r.name ?? ""), phone: String(r.phone ?? "") };
}

export function toReferralRow(r: Record<string, unknown>): ReferralRow {
  const status = STATUSES.includes(r.status as ReferralStatus) ? (r.status as ReferralStatus) : "pending";
  const flags = Array.isArray(r.flags) ? r.flags.filter((f): f is ReferralFlag => (FLAGS as readonly unknown[]).includes(f)) : [];
  return {
    id: String(r.id),
    referrer: toPerson(r.referrer) ?? { id: "", name: "", phone: "" },
    friend: toPerson(r.friend),
    code: String(r.code ?? ""),
    status,
    reward_amount: num(r.reward_amount),
    discount_amount: num(r.discount_amount),
    flags,
    created_at: String(r.created_at ?? ""),
    completed_at: typeof r.completed_at === "string" ? r.completed_at : null,
    order_id: typeof r.order_id === "string" ? r.order_id : null,
  };
}

export function toSummary(s: unknown): ReferralSummary {
  const r = (s ?? {}) as Record<string, unknown>;
  return {
    total: num(r.total),
    this_week: num(r.this_week),
    completed: num(r.completed),
    reward_total: num(r.reward_total),
    flagged_open: num(r.flagged_open),
  };
}

export function toSettings(s: unknown): ReferralSettings {
  const r = (s ?? {}) as Record<string, unknown>;
  return {
    reward_amount: num(r.reward_amount, DEFAULT_SETTINGS.reward_amount),
    discount_amount: num(r.discount_amount, DEFAULT_SETTINGS.discount_amount),
    min_order: num(r.min_order, DEFAULT_SETTINGS.min_order),
    enabled: r.enabled !== false,
  };
}

// ---- filters -----------------------------------------------------------------------------
export interface ReferralFilters {
  status: "" | ReferralStatus;
  flag: "" | ReferralFlag;
  q: string;
  page: number;
}

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Zero-trust parse of the URL search params. */
export function parseFilters(p: Params): ReferralFilters {
  const status = first(p.status);
  const flag = first(p.flag);
  const page = Math.floor(Number(first(p.page)));
  return {
    status: (STATUSES as readonly string[]).includes(status) ? (status as ReferralStatus) : "",
    flag: (FLAGS as readonly string[]).includes(flag) ? (flag as ReferralFilters["flag"]) : "",
    q: first(p.q).trim().slice(0, 80),
    page: Number.isFinite(page) && page >= 1 ? page : 1,
  };
}

/** Query string for the server list call (empty values left out). */
export function serverQuery(f: ReferralFilters, limit = PAGE_SIZE): string {
  const sp = new URLSearchParams();
  if (f.status) sp.set("status", f.status);
  if (f.flag) sp.set("flag", f.flag);
  if (f.q) sp.set("q", f.q);
  sp.set("page", String(f.page));
  sp.set("limit", String(limit));
  return sp.toString();
}

/** Query string for the dashboard URL (page 1 is implicit). */
export function pageQuery(f: ReferralFilters): string {
  const sp = new URLSearchParams();
  if (f.status) sp.set("status", f.status);
  if (f.flag) sp.set("flag", f.flag);
  if (f.q) sp.set("q", f.q);
  if (f.page > 1) sp.set("page", String(f.page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// ---- actions -----------------------------------------------------------------------------
export type ReferralAction = "hold" | "release" | "cancel";

export function allowedActions(status: ReferralStatus): ReferralAction[] {
  if (status === "pending") return ["hold", "cancel"];
  if (status === "held") return ["release", "cancel"];
  return [];
}

export function validateReason(reason: string): string | null {
  return reason.trim().length >= MIN_REASON ? null : "reason_short";
}

// ---- settings form -----------------------------------------------------------------------
export interface SettingsFormValues {
  reward_amount: string;
  discount_amount: string;
  min_order: string;
  enabled: boolean;
}

export const SETTINGS_MAX = { reward_amount: 5000, discount_amount: 5000, min_order: 20000 } as const;

export function settingsToForm(s: ReferralSettings): SettingsFormValues {
  return {
    reward_amount: String(s.reward_amount),
    discount_amount: String(s.discount_amount),
    min_order: String(s.min_order),
    enabled: s.enabled,
  };
}

function parseInt0(s: string): number {
  const norm = s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
  return norm === "" ? NaN : Number(norm);
}

export function validateSettings(v: SettingsFormValues): Partial<Record<"reward_amount" | "discount_amount" | "min_order", string>> {
  const e: Partial<Record<"reward_amount" | "discount_amount" | "min_order", string>> = {};
  for (const k of ["reward_amount", "discount_amount", "min_order"] as const) {
    const n = parseInt0(v[k]);
    if (Number.isNaN(n)) e[k] = "amount_required";
    else if (n < 0 || n > SETTINGS_MAX[k]) e[k] = "amount_range";
  }
  return e;
}

export function settingsToBody(v: SettingsFormValues): ReferralSettings {
  return {
    reward_amount: parseInt0(v.reward_amount),
    discount_amount: parseInt0(v.discount_amount),
    min_order: parseInt0(v.min_order),
    enabled: v.enabled,
  };
}

/** Not deployed yet (404/503) or migration missing: show the pending notice. */
export function isReferralsPending(status: number, error?: string): boolean {
  if (status === 404 || status === 503) return true;
  return /does not exist|schema cache|migration/i.test(error ?? "");
}
