// Pure coercion helpers for tolerant AI-draft normalizers (no server deps — safe
// in client components). A model asked for JSON without a schema may return
// numbers as strings, wrap the object, or invent enum values; these bring each
// field back to what a form expects.

export type Bag = Record<string, unknown>;

/** The object itself, or — when it lacks `probe` — the first object found under `wrappers`. */
export function unwrap(raw: unknown, probe: string, wrappers: string[]): Bag {
  const root = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Bag;
  if (root[probe] != null) return root;
  for (const key of wrappers) {
    const inner = root[key];
    if (inner && typeof inner === "object" && !Array.isArray(inner)) return inner as Bag;
  }
  return root;
}

/** First non-empty string (or number, stringified) among `keys`, trimmed; "" if none. */
export function pickStr(o: Bag, ...keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return "";
}

/** First value among `keys` that matches one of `allowed` (case-insensitive); "" if none. */
export function pickEnum<T extends string>(o: Bag, allowed: readonly T[], ...keys: string[]): T | "" {
  for (const k of keys) {
    const v = o[k];
    if (typeof v !== "string") continue;
    const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
    const hit = allowed.find((a) => a.toLowerCase() === s);
    if (hit) return hit;
  }
  return "";
}

/**
 * First usable number among `keys` as a form string ("" if none). Accepts numbers
 * and numeric text ("30%", "1 500 Da"); rejects values outside [min, max].
 */
export function pickNum(
  o: Bag,
  keys: string[],
  { min = 0, max = Infinity, integer = false }: { min?: number; max?: number; integer?: boolean } = {}
): string {
  for (const k of keys) {
    const v = o[k];
    let n: number;
    if (typeof v === "number") n = v;
    else if (typeof v === "string" && /\d/.test(v)) n = Number(v.replace(/[^\d.,-]/g, "").replace(/,/g, "."));
    else continue;
    if (!Number.isFinite(n)) continue;
    if (integer) n = Math.round(n);
    if (n < min || n > max) continue;
    return String(n);
  }
  return "";
}
