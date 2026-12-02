// Marketplace categories = the real `marketplace_categories` table. Columns:
// slug (stable key stores reference through stores.category_slugs), label_key
// (the app-text key the mobile app resolves, so the per-language NAME lives in
// App preferences), icon, bg_color, icon_color, sort_order, is_active. Pure.

export interface CategoryRow {
  id: string;
  slug: string;
  labelKey: string;
  icon: string;
  bgColor: string;
  iconColor: string;
  sortOrder: number;
  isActive: boolean;
  /** Stores (any status) listing this slug. */
  storeCount: number;
}

export interface CategoryInput {
  slug: string;
  icon: string;
  bgColor: string;
  iconColor: string;
  sortOrder: number;
  isActive: boolean;
}

export type CategoryError = "slug" | "icon" | "color" | "order";

/** Icon names the mobile app already ships for the seeded categories (free text is allowed). */
export const CATEGORY_ICON_HINTS = [
  "fork.knife",
  "cart.fill",
  "entypo.box",
  "birthday.cake.fill",
  "sparkles",
  "square.grid.2x2.fill",
  "square.grid.2x2",
] as const;

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/;
const COLOR_RE = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
const ICON_RE = /^[A-Za-z0-9._-]{1,48}$/;

export const labelKeyFor = (slug: string) => `marketplace.categories.${slug}`;
export const isColor = (v: unknown): v is string => typeof v === "string" && COLOR_RE.test(v.trim());

/** Validated copy of the form values, or the first problem. */
export function validateCategory(
  input: Partial<Record<keyof CategoryInput, unknown>>,
  { creating }: { creating: boolean }
): { ok: true; value: CategoryInput } | { ok: false; error: CategoryError } {
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  if (creating && !SLUG_RE.test(slug)) return { ok: false, error: "slug" };
  const icon = typeof input.icon === "string" ? input.icon.trim() : "";
  if (!ICON_RE.test(icon)) return { ok: false, error: "icon" };
  const bg = typeof input.bgColor === "string" ? input.bgColor.trim() : "";
  const fg = typeof input.iconColor === "string" ? input.iconColor.trim() : "";
  if (!isColor(bg) || !isColor(fg)) return { ok: false, error: "color" };
  const order = typeof input.sortOrder === "number" ? input.sortOrder : Number(input.sortOrder);
  if (!Number.isInteger(order) || order < 0 || order > 999) return { ok: false, error: "order" };
  return {
    ok: true,
    value: { slug, icon, bgColor: bg, iconColor: fg, sortOrder: order, isActive: input.isActive !== false },
  };
}

/** Deleting a category a store still uses would orphan its slug. */
export const canDeleteCategory = (c: Pick<CategoryRow, "storeCount">) => c.storeCount === 0;

export function mapCategoryRow(r: Record<string, unknown>, storeCount: number): CategoryRow {
  return {
    id: String(r.id),
    slug: String(r.slug),
    labelKey: String(r.label_key ?? labelKeyFor(String(r.slug))),
    icon: String(r.icon ?? "square.grid.2x2"),
    bgColor: String(r.bg_color ?? "#F2F2F7"),
    iconColor: String(r.icon_color ?? "#8E8E93"),
    sortOrder: Number(r.sort_order ?? 0),
    isActive: r.is_active !== false,
    storeCount,
  };
}

/** Counts how many stores list each slug. */
export function countBySlug(storeSlugs: (string[] | null)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const slugs of storeSlugs) for (const s of new Set(slugs ?? [])) out[s] = (out[s] ?? 0) + 1;
  return out;
}
