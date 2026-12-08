// Pure logic for challenges & benefits: tabs, status, Africa/Algiers time, form mapping and
// validation. No React, no I/O, so it is unit tested (logic.test.ts).

export type Audience = "rider" | "agent" | "merchant";
export type PerkKind = "challenges" | "benefits";

export const TABS = [
  { slug: "rider-challenges", audience: "rider", kind: "challenges" },
  { slug: "rider-benefits", audience: "rider", kind: "benefits" },
  { slug: "agent-challenges", audience: "agent", kind: "challenges" },
  { slug: "agent-benefits", audience: "agent", kind: "benefits" },
  { slug: "merchant-challenges", audience: "merchant", kind: "challenges" },
  { slug: "merchant-benefits", audience: "merchant", kind: "benefits" },
] as const satisfies readonly { slug: string; audience: Audience; kind: PerkKind }[];

export type TabSlug = (typeof TABS)[number]["slug"];
export type Tab = (typeof TABS)[number];

export function tabFor(slug: string): Tab | null {
  return TABS.find((t) => t.slug === slug) ?? null;
}

export const BENEFIT_CATEGORIES: Record<Audience, readonly string[]> = {
  rider: ["fuel", "maintenance", "other"],
  agent: ["supplies", "telecom", "other"],
  merchant: ["supplies", "services", "other"],
};

/** Server field holding a challenge's target, per audience. */
export const TARGET_KEY = {
  rider: "target_trips",
  agent: "target_operations",
  merchant: "target_orders",
} as const satisfies Record<Audience, string>;

/** What a challenge counts, per audience (labels `form.target_<unit>`, `preview.goal_<unit>`). */
export const TARGET_UNIT = { rider: "trips", agent: "operations", merchant: "orders" } as const satisfies Record<Audience, string>;

export const MAX_REWARD = 50_000;

// ---- Africa/Algiers time (UTC+1, no daylight saving) -------------------------------------
const ALGIERS_OFFSET_MS = 60 * 60 * 1000;
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** ISO instant -> "YYYY-MM-DDTHH:mm" wall clock in Algiers (value for datetime-local). */
export function toAlgiersInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  return new Date(t + ALGIERS_OFFSET_MS).toISOString().slice(0, 16);
}

/** Algiers wall clock "YYYY-MM-DDTHH:mm" -> ISO instant, or null when blank / invalid. */
export function fromAlgiersInput(local: string | null | undefined): string | null {
  const m = LOCAL_RE.exec((local ?? "").trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(utc);
  // Reject rolled-over dates such as 2026-02-31.
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) return null;
  return new Date(utc - ALGIERS_OFFSET_MS).toISOString();
}

/** Display an instant in Algiers time, identical on server and browser. */
export function formatAlgiers(iso: string | null | undefined, locale: string, withTime = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale === "en" ? "en-GB" : locale, {
    timeZone: "Africa/Algiers",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

// ---- rows --------------------------------------------------------------------------------
export interface ChallengeRow {
  id: string;
  title: string;
  image_url: string | null;
  rules: string;
  reward_amount: number;
  /** target_trips (rider), target_operations (agent) or target_orders (merchant). */
  target: number;
  operation_type: "deposit" | "withdrawal" | null;
  hour_from: number | null;
  hour_to: number | null;
  max_cancellations: number | null;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  joined: number;
  won: number;
  paid_out: number;
}

export interface BenefitRow {
  id: string;
  partner_name: string;
  offer_text: string;
  offer_title: string | null;
  subtext: string | null;
  category: string;
  image_url: string | null;
  about_text: string | null;
  redeem_steps: string[];
  terms: string[];
  phone: string | null;
  location: string | null;
  valid_until: string | null;
  is_active: boolean;
  sort_order: number;
}

const num = (v: unknown, d = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const numOrNull = (v: unknown): number | null => (v == null || v === "" ? null : num(v));
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Server row (snake_case table columns + joined/won/paid_out) -> view model. */
export function toChallengeRow(r: Record<string, unknown>): ChallengeRow {
  const op = r.operation_type;
  return {
    id: String(r.id),
    title: String(r.title ?? ""),
    image_url: strOrNull(r.image_url),
    rules: String(r.rules ?? ""),
    reward_amount: num(r.reward_amount),
    target: num(r.target_trips ?? r.target_operations ?? r.target_orders),
    operation_type: op === "deposit" || op === "withdrawal" ? op : null,
    hour_from: numOrNull(r.hour_from),
    hour_to: numOrNull(r.hour_to),
    max_cancellations: numOrNull(r.max_cancellations),
    starts_at: String(r.starts_at ?? ""),
    ends_at: String(r.ends_at ?? ""),
    is_active: r.is_active !== false,
    joined: num(r.joined),
    won: num(r.won),
    paid_out: num(r.paid_out),
  };
}

export function toBenefitRow(r: Record<string, unknown>): BenefitRow {
  return {
    id: String(r.id),
    partner_name: String(r.partner_name ?? ""),
    offer_text: String(r.offer_text ?? ""),
    offer_title: strOrNull(r.offer_title),
    subtext: strOrNull(r.subtext),
    category: String(r.category ?? "other"),
    image_url: strOrNull(r.image_url),
    about_text: strOrNull(r.about_text),
    redeem_steps: strList(r.redeem_steps),
    terms: strList(r.terms),
    phone: strOrNull(r.phone),
    location: strOrNull(r.location),
    valid_until: strOrNull(r.valid_until),
    is_active: r.is_active !== false,
    sort_order: num(r.sort_order),
  };
}

/** Pull the array out of `{ challenges: [...] }`, `{ benefits: [...] }` or a bare array. */
export function pickList(data: unknown, key: PerkKind): Record<string, unknown>[] {
  const list = Array.isArray(data) ? data : (data as Record<string, unknown> | null)?.[key];
  return Array.isArray(list) ? (list as Record<string, unknown>[]) : [];
}

// ---- status ------------------------------------------------------------------------------
export type PerkStatus = "scheduled" | "live" | "ended" | "inactive";

export function challengeStatus(
  c: Pick<ChallengeRow, "starts_at" | "ends_at" | "is_active">,
  now: number = Date.now()
): PerkStatus {
  const start = new Date(c.starts_at).getTime();
  const end = new Date(c.ends_at).getTime();
  if (end <= now) return "ended";
  if (!c.is_active) return "inactive";
  if (start > now) return "scheduled";
  return "live";
}

export type BenefitStatus = "live" | "ended" | "inactive";

export function benefitStatus(b: Pick<BenefitRow, "valid_until" | "is_active">, now: number = Date.now()): BenefitStatus {
  if (b.valid_until && new Date(b.valid_until).getTime() <= now) return "ended";
  return b.is_active ? "live" : "inactive";
}

export const STATUS_VARIANT = {
  scheduled: "info",
  live: "success",
  ended: "default",
  inactive: "warning",
} as const;

// ---- challenge form ----------------------------------------------------------------------
export interface ChallengeFormValues {
  title: string;
  image_url: string;
  rules: string;
  reward_amount: string;
  target: string;
  operation_type: "" | "deposit" | "withdrawal";
  hour_from: string;
  hour_to: string;
  max_cancellations: string;
  starts_at: string; // Algiers wall clock
  ends_at: string;
}

export const DEFAULT_CHALLENGE_FORM: ChallengeFormValues = {
  title: "",
  image_url: "",
  rules: "",
  reward_amount: "",
  target: "",
  operation_type: "",
  hour_from: "",
  hour_to: "",
  max_cancellations: "",
  starts_at: "",
  ends_at: "",
};

export function challengeToForm(c: ChallengeRow): ChallengeFormValues {
  return {
    title: c.title,
    image_url: c.image_url ?? "",
    rules: c.rules,
    reward_amount: String(c.reward_amount),
    target: String(c.target),
    operation_type: c.operation_type ?? "",
    hour_from: c.hour_from == null ? "" : String(c.hour_from),
    hour_to: c.hour_to == null ? "" : String(c.hour_to),
    max_cancellations: c.max_cancellations == null ? "" : String(c.max_cancellations),
    starts_at: toAlgiersInput(c.starts_at),
    ends_at: toAlgiersInput(c.ends_at),
  };
}

/** Parses a typed number (accepts Arabic-Indic digits and a decimal comma); NaN when blank/invalid. */
export function parseNum(s: string): number {
  const norm = s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(",", ".")
    .trim();
  return norm === "" ? NaN : Number(norm);
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/**
 * Validation keys are i18n keys under `challenges.errors.*`. `original` (the saved row, when
 * editing) lets `ends_at` be checked against "may only move later".
 */
export function validateChallengeForm(
  v: ChallengeFormValues,
  opts: { audience: Audience; original?: ChallengeRow | null } = { audience: "rider" }
): FieldErrors<ChallengeFormValues> {
  const e: FieldErrors<ChallengeFormValues> = {};
  if (!v.title.trim()) e.title = "title_required";
  if (!v.rules.trim()) e.rules = "rules_required";

  const reward = parseNum(v.reward_amount);
  if (Number.isNaN(reward)) e.reward_amount = "reward_required";
  else if (reward < 0 || reward > MAX_REWARD) e.reward_amount = "reward_range";

  const target = parseNum(v.target);
  if (Number.isNaN(target) || !Number.isInteger(target) || target < 1) e.target = "target_positive";

  if (v.max_cancellations.trim() !== "") {
    const m = parseNum(v.max_cancellations);
    if (Number.isNaN(m) || !Number.isInteger(m) || m < 0) e.max_cancellations = "cancellations_invalid";
  }

  const hasFrom = v.hour_from.trim() !== "";
  const hasTo = v.hour_to.trim() !== "";
  if (hasFrom !== hasTo) {
    e[hasFrom ? "hour_to" : "hour_from"] = "hours_both";
  } else if (hasFrom && hasTo) {
    const from = parseNum(v.hour_from);
    const to = parseNum(v.hour_to);
    if (Number.isNaN(from) || !Number.isInteger(from) || from < 0 || from > 23) e.hour_from = "hour_from_range";
    if (Number.isNaN(to) || !Number.isInteger(to) || to < 1 || to > 24) e.hour_to = "hour_to_range";
    if (!e.hour_from && !e.hour_to && to <= from) e.hour_to = "hours_order";
  }

  const starts = fromAlgiersInput(v.starts_at);
  const ends = fromAlgiersInput(v.ends_at);
  if (!starts) e.starts_at = "starts_required";
  if (!ends) e.ends_at = "ends_required";
  if (starts && ends && new Date(ends) <= new Date(starts)) e.ends_at = "ends_after_starts";
  if (!e.ends_at && ends && opts.original && opts.original.joined > 0 && new Date(ends) < new Date(opts.original.ends_at)) {
    e.ends_at = "ends_only_later";
  }

  if (opts.audience !== "agent" && v.operation_type) e.operation_type = "operation_rider";
  return e;
}

/** Fields locked once at least one participant joined (server code `has_participants`). */
export const FROZEN_CHALLENGE_FIELDS = [
  "reward_amount",
  "target",
  "starts_at",
  "hour_from",
  "hour_to",
  "max_cancellations",
] as const satisfies readonly (keyof ChallengeFormValues)[];

export function isFrozen(field: keyof ChallengeFormValues, joined: number): boolean {
  return joined > 0 && (FROZEN_CHALLENGE_FIELDS as readonly string[]).includes(field);
}

/**
 * Request body. With participants, the frozen fields are left out so the server never sees a
 * change to them (it would answer 409 has_participants).
 */
export function challengeToBody(
  v: ChallengeFormValues,
  audience: Audience,
  joined = 0
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: v.title.trim(),
    image_url: v.image_url.trim() || null,
    rules: v.rules.trim(),
    ends_at: fromAlgiersInput(v.ends_at),
  };
  if (audience === "agent") body.operation_type = v.operation_type || null;
  if (joined === 0) {
    body.reward_amount = parseNum(v.reward_amount);
    body[TARGET_KEY[audience]] = parseNum(v.target);
    body.starts_at = fromAlgiersInput(v.starts_at);
    body.hour_from = v.hour_from.trim() === "" ? null : parseNum(v.hour_from);
    body.hour_to = v.hour_to.trim() === "" ? null : parseNum(v.hour_to);
    body.max_cancellations = v.max_cancellations.trim() === "" ? null : parseNum(v.max_cancellations);
  }
  return body;
}

// ---- benefit form ------------------------------------------------------------------------
export interface BenefitFormValues {
  partner_name: string;
  offer_text: string;
  offer_title: string;
  subtext: string;
  category: string;
  image_url: string;
  about_text: string;
  redeem_steps: string[];
  terms: string[];
  phone: string;
  location: string;
  valid_until: string; // Algiers wall clock, blank = no end
}

export const DEFAULT_BENEFIT_FORM: BenefitFormValues = {
  partner_name: "",
  offer_text: "",
  offer_title: "",
  subtext: "",
  category: "other",
  image_url: "",
  about_text: "",
  redeem_steps: [""],
  terms: [""],
  phone: "",
  location: "",
  valid_until: "",
};

export function benefitToForm(b: BenefitRow): BenefitFormValues {
  return {
    partner_name: b.partner_name,
    offer_text: b.offer_text,
    offer_title: b.offer_title ?? "",
    subtext: b.subtext ?? "",
    category: b.category,
    image_url: b.image_url ?? "",
    about_text: b.about_text ?? "",
    redeem_steps: b.redeem_steps.length ? b.redeem_steps : [""],
    terms: b.terms.length ? b.terms : [""],
    phone: b.phone ?? "",
    location: b.location ?? "",
    valid_until: toAlgiersInput(b.valid_until),
  };
}

export function validateBenefitForm(v: BenefitFormValues, audience: Audience): FieldErrors<BenefitFormValues> {
  const e: FieldErrors<BenefitFormValues> = {};
  if (!v.partner_name.trim()) e.partner_name = "partner_required";
  if (!v.offer_text.trim()) e.offer_text = "offer_required";
  if (!BENEFIT_CATEGORIES[audience].includes(v.category)) e.category = "category_invalid";
  if (v.valid_until.trim() !== "" && !fromAlgiersInput(v.valid_until)) e.valid_until = "valid_until_invalid";
  return e;
}

const cleanList = (l: string[]) => l.map((s) => s.trim()).filter(Boolean);

export function benefitToBody(v: BenefitFormValues): Record<string, unknown> {
  const nul = (s: string) => (s.trim() === "" ? null : s.trim());
  return {
    partner_name: v.partner_name.trim(),
    offer_text: v.offer_text.trim(),
    offer_title: nul(v.offer_title),
    subtext: nul(v.subtext),
    category: v.category,
    image_url: nul(v.image_url),
    about_text: nul(v.about_text),
    redeem_steps: cleanList(v.redeem_steps),
    terms: cleanList(v.terms),
    phone: nul(v.phone),
    location: nul(v.location),
    valid_until: v.valid_until.trim() === "" ? null : fromAlgiersInput(v.valid_until),
  };
}

// ---- server errors -----------------------------------------------------------------------
/** Not deployed yet (404/503) or the migration is not applied: show the pending notice. */
export function isPerksPending(status: number, error?: string): boolean {
  if (status === 404 || status === 503) return true;
  return /does not exist|schema cache|relation .* does not|migration/i.test(error ?? "");
}

// ---- zero-trust coercion (server actions) -------------------------------------------------
function coerce<T extends object>(defaults: T, input: unknown): T {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [k, d] of Object.entries(defaults)) {
    const x = src[k];
    if (Array.isArray(d)) out[k] = Array.isArray(x) ? x.filter((i): i is string => typeof i === "string").slice(0, 20) : d;
    else if (typeof x === "string") out[k] = x.slice(0, 2000);
  }
  return out as T;
}
export const coerceChallengeForm = (input: unknown) => coerce(DEFAULT_CHALLENGE_FORM, input);
export const coerceBenefitForm = (input: unknown) => coerce(DEFAULT_BENEFIT_FORM, input);
