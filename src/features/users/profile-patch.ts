import { wilayas } from "algeria-locations";

// The only `users` columns the console's people pages may write. Server actions
// receive whatever the browser sends and write with the service role, so the patch is
// rebuilt from this list: a forged `staff_role` (or id, pin_hash…) never reaches the row.
const TEXT_FIELDS = ["first_name", "last_name", "email", "wilaya"] as const;
const APP_ROLES = ["customer", "rider", "merchant", "agent"] as const;
const MAX_LENGTH = 200;

export type ProfilePatch = Partial<Record<(typeof TEXT_FIELDS)[number] | "role", string>> & { wilaya_code?: string | null };

const fold = (s: string) =>
  s.replace(/\s*\(\d+\)\s*$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const CODE_BY_NAME = new Map(
  (wilayas as { code: string | number; name: string; name_ar: string }[]).flatMap((w) => [
    [fold(w.name), String(w.code)] as const,
    [fold(w.name_ar), String(w.code)] as const,
  ])
);

/** The allowed fields of `input`, or null when there is nothing valid to write. */
export function profilePatch(input: unknown, opts: { role?: boolean } = {}): ProfilePatch | null {
  if (!input || typeof input !== "object") return null;
  const src = input as Record<string, unknown>;
  const out: ProfilePatch = {};
  for (const f of TEXT_FIELDS) {
    const v = src[f];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > MAX_LENGTH) return null;
    out[f] = v.trim();
  }
  // The code follows the name: searches and analytics match on it.
  if (out.wilaya !== undefined) out.wilaya_code = CODE_BY_NAME.get(fold(out.wilaya)) ?? null;
  if (opts.role && src.role !== undefined) {
    if (!(APP_ROLES as readonly unknown[]).includes(src.role)) return null;
    out.role = src.role as string;
  }
  return Object.keys(out).length ? out : null;
}
