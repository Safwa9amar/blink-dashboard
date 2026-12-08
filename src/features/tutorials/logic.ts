// Pure logic for the tutorial videos console: roles, row mapping, YouTube link parsing and the
// form <-> request body mapping. No React, no I/O (unit tested in logic.test.ts).

export const TUTORIAL_ROLES = ["customer", "merchant", "rider", "agent"] as const;
export type TutorialRole = (typeof TUTORIAL_ROLES)[number];

export interface TutorialRow {
  id: string;
  role: TutorialRole;
  title: { en: string; fr: string; ar: string };
  description: { en: string; fr: string; ar: string };
  youtube_id: string;
  duration_seconds: number | null;
  sort_order: number;
  is_active: boolean;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const isRole = (v: unknown): v is TutorialRole => (TUTORIAL_ROLES as readonly string[]).includes(v as string);

export function toTutorialRow(r: Record<string, unknown>): TutorialRow {
  const title = (r.title ?? {}) as Record<string, unknown>;
  const desc = (r.description ?? {}) as Record<string, unknown>;
  const dur = Number(r.duration_seconds);
  return {
    id: String(r.id),
    role: isRole(r.role) ? r.role : "customer",
    title: { en: str(title.en), fr: str(title.fr), ar: str(title.ar) },
    description: { en: str(desc.en), fr: str(desc.fr), ar: str(desc.ar) },
    youtube_id: str(r.youtube_id),
    duration_seconds: r.duration_seconds != null && Number.isFinite(dur) && dur > 0 ? dur : null,
    sort_order: Number.isFinite(Number(r.sort_order)) ? Number(r.sort_order) : 0,
    is_active: r.is_active !== false,
  };
}

export function pickVideos(data: unknown): Record<string, unknown>[] {
  const list = (data as Record<string, unknown> | null)?.videos;
  return Array.isArray(list) ? (list as Record<string, unknown>[]) : [];
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

// Bounds mirrored from the server's validator (blink-server src/validators/app-preferences.ts
// and src/lib/tutorial-videos.ts): keep them in step.
export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 400;
export const YOUTUBE_INPUT_MAX = 300;
export const DURATION_MAX_SECONDS = 36000;
export const SORT_ORDER_MAX = 100000;
/** The ids the app used to ship as placeholders: the server never accepts them. */
export const PLACEHOLDER_IDS: ReadonlySet<string> = new Set(["dQw4w9WgXcQ", "jNQXAC9IVRw", "M7lc1UVf-VE"]);

/** The 11-character id from a bare id or a YouTube link; null when there is none. */
export function parseYoutubeId(input: string): string | null {
  const raw = input.trim();
  if (YOUTUBE_ID.test(raw)) return raw;
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1] ?? null;
    }
    return id && YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const thumbnailUrl = (youtubeId: string) => `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;

export function formatDuration(seconds: number | null): string {
  if (!seconds) return "";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "2:30" or "150" (seconds) -> seconds; NaN when invalid. */
export function parseDuration(input: string): number {
  const s = input.trim();
  if (!s) return NaN;
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

export interface TutorialFormValues {
  role: TutorialRole;
  title_en: string;
  title_fr: string;
  title_ar: string;
  description_en: string;
  description_fr: string;
  description_ar: string;
  youtube: string;
  duration: string;
  sort_order: string;
}

export const DEFAULT_TUTORIAL_FORM: TutorialFormValues = {
  role: "customer",
  title_en: "",
  title_fr: "",
  title_ar: "",
  description_en: "",
  description_fr: "",
  description_ar: "",
  youtube: "",
  duration: "",
  sort_order: "0",
};

export function tutorialToForm(v: TutorialRow): TutorialFormValues {
  return {
    role: v.role,
    title_en: v.title.en,
    title_fr: v.title.fr,
    title_ar: v.title.ar,
    description_en: v.description.en,
    description_fr: v.description.fr,
    description_ar: v.description.ar,
    youtube: v.youtube_id,
    duration: formatDuration(v.duration_seconds),
    sort_order: String(v.sort_order),
  };
}

export type TutorialErrors = Partial<Record<keyof TutorialFormValues, string>>;

/** Error values are keys under `tutorials.errors.*`. Mirrors the server's bounds. */
export function validateTutorialForm(v: TutorialFormValues): TutorialErrors {
  const e: TutorialErrors = {};
  if (!isRole(v.role)) e.role = "role_invalid";

  if (!v.title_en.trim()) e.title_en = "title_required";
  for (const k of ["title_en", "title_fr", "title_ar"] as const) {
    if (v[k].trim().length > TITLE_MAX) e[k] = "title_too_long";
  }
  for (const k of ["description_en", "description_fr", "description_ar"] as const) {
    if (v[k].trim().length > DESCRIPTION_MAX) e[k] = "description_too_long";
  }

  const id = parseYoutubeId(v.youtube);
  if (v.youtube.trim().length > YOUTUBE_INPUT_MAX || !id) e.youtube = "youtube_invalid";
  else if (PLACEHOLDER_IDS.has(id)) e.youtube = "youtube_placeholder";

  if (v.duration.trim()) {
    const d = parseDuration(v.duration);
    if (Number.isNaN(d)) e.duration = "duration_invalid";
    else if (d < 1 || d > DURATION_MAX_SECONDS) e.duration = "duration_range";
  }

  const order = Number(v.sort_order);
  if (!v.sort_order.trim() || !Number.isInteger(order) || order < 0) e.sort_order = "order_invalid";
  else if (order > SORT_ORDER_MAX) e.sort_order = "order_too_large";
  return e;
}

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

export function tutorialToBody(v: TutorialFormValues): Record<string, unknown> {
  const dur = v.duration.trim() ? parseDuration(v.duration) : null;
  return {
    role: v.role,
    title: { en: v.title_en.trim(), fr: opt(v.title_fr), ar: opt(v.title_ar) },
    description: { en: opt(v.description_en), fr: opt(v.description_fr), ar: opt(v.description_ar) },
    youtube: v.youtube.trim(),
    duration_seconds: dur,
    sort_order: Number(v.sort_order),
  };
}

/** Zero-trust coercion for the server action: strings only. Never truncates: oversize values are
 *  reported by validateTutorialForm instead of being silently cut. */
export function coerceTutorialForm(input: unknown): TutorialFormValues {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULT_TUTORIAL_FORM };
  for (const k of Object.keys(DEFAULT_TUTORIAL_FORM)) if (typeof src[k] === "string") out[k] = src[k];
  return out as unknown as TutorialFormValues;
}
