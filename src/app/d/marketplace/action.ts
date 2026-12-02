"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffActor, hasStaffRole } from "@/lib/auth/staff";
import { blinkApi } from "@/lib/blink-api";
import { blinkApiErrorKey, type BlinkApiErrorKey } from "@/lib/blink-api-errors";
import { buildReviewRequest } from "@/app/d/verification/review-request";
import {
  CATEGORY_ROLES,
  EXPORT_MAX_ROWS,
  STORE_VISIBILITY_ROLES,
  canDeleteCategory,
  cleanHideNote,
  cleanQuery,
  isUuid,
  labelKeyFor,
  productsCsv,
  storesCsv,
  validateCategory,
  visibilityAction,
  type CategoryError,
  type CategoryInput,
  type ProductFilters,
  type ProductRow,
  type StoreFilters,
  type StoreReviewState,
  type StoreRow,
  type StoreSummary,
} from "@/features/marketplace";
import { getStoreReviewState, getStoreSummary, queryProducts, queryStores, type Page } from "./queries";

// Every action re-checks the caller: reads need access to /marketplace; store
// visibility goes through blink-server (which re-checks ops_admin / hr_admin /
// super_admin and the allowed transitions); categories need commerce_admin or
// super_admin. Inputs are validated here, not only in the form.

const PATH = "/marketplace";
const EMPTY = <T,>(error: string): Page<T> => ({ rows: [], total: 0, migrationPending: false, error });

function sanitizeStoreFilters(f: Partial<StoreFilters>): StoreFilters {
  const filter = f.filter;
  return {
    q: cleanQuery(f.q),
    filter: filter === "open" || filter === "low_stock" || filter === "no_orders" || filter === "private" ? filter : "all",
  };
}
function sanitizeProductFilters(f: Partial<ProductFilters>): ProductFilters {
  return {
    q: cleanQuery(f.q),
    filter: f.filter === "out_of_stock" || f.filter === "pending" ? f.filter : "all",
    store: isUuid(f.store) ? f.store : "",
  };
}

export async function searchStores(input: Partial<StoreFilters> & { offset?: number }): Promise<Page<StoreRow>> {
  if (!(await getStaffActor(PATH))) return EMPTY("forbidden");
  return queryStores(sanitizeStoreFilters(input), input.offset ?? 0);
}

export async function searchProducts(input: Partial<ProductFilters> & { offset?: number }): Promise<Page<ProductRow>> {
  if (!(await getStaffActor(PATH))) return EMPTY("forbidden");
  return queryProducts(sanitizeProductFilters(input), input.offset ?? 0);
}

export interface StoreDetail {
  summary: StoreSummary | null;
  state: StoreReviewState | null;
  migrationPending: boolean;
}

export async function getStoreDetail(id: string, row: StoreRow | null): Promise<StoreDetail | { error: string }> {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" };
  if (!isUuid(id)) return { error: "invalid" };
  const [{ summary, migrationPending }, state] = await Promise.all([getStoreSummary(id, row), getStoreReviewState(id)]);
  return { summary, state, migrationPending };
}

// ─── Hide / show a store ─────────────────────────────────────────────

export type VisibilityResult = { ok: true } | { ok: false; code: BlinkApiErrorKey | "stale" | "invalid_state" | "owner_leaving" | "note_required" };

/**
 * Hide = deactivate (blink-server needs a note, shown to the merchant). There is
 * no show here: an approval verifies every document the store has, so showing a
 * store again goes through Store verification where staff see the documents.
 * The server enforces roles, transitions and the expected_updated_at race check;
 * the current state is re-read so a stale panel can't send the wrong decision.
 */
export async function setStoreVisibility(
  storeId: string,
  action: "hide",
  note?: string
): Promise<VisibilityResult> {
  if (!(await getStaffActor(PATH)) || !(await hasStaffRole(...STORE_VISIBILITY_ROLES))) return { ok: false, code: "forbidden" };
  if (!isUuid(storeId) || action !== "hide") return { ok: false, code: "invalid" };

  const state = await getStoreReviewState(storeId);
  if (!state) return { ok: false, code: "not_found" };
  if (visibilityAction(state) !== action) return { ok: false, code: "invalid_state" };

  const cleaned = cleanHideNote(note);
  if (!cleaned) return { ok: false, code: "note_required" };

  const request = buildReviewRequest(
    { kind: "merchant_store", storeId, expectedUpdatedAt: state.updatedAt },
    "deactivate",
    cleaned
  );
  if ("code" in request) return { ok: false, code: "invalid" };

  const res = await blinkApi(request.path, { method: "PATCH", body: request.body, roles: STORE_VISIBILITY_ROLES });
  if (!res.ok) {
    if (res.status === 409 || res.status === 404) revalidatePath(`/d${PATH}`);
    if (res.code === "stale" || res.code === "invalid_state" || res.code === "owner_leaving" || res.code === "note_required") {
      return { ok: false, code: res.code };
    }
    return { ok: false, code: blinkApiErrorKey(res.status) };
  }
  revalidatePath(`/d${PATH}`);
  return { ok: true };
}

// ─── CSV export of the filtered rows ─────────────────────────────────

async function collect<T>(fetchPage: (offset: number) => Promise<Page<T>>): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let offset = 0; offset < EXPORT_MAX_ROWS; offset += 200) {
    const page = await fetchPage(offset);
    if (page.error) return { rows, error: page.error };
    rows.push(...page.rows);
    if (rows.length >= page.total || !page.rows.length) break;
  }
  return { rows: rows.slice(0, EXPORT_MAX_ROWS), error: null };
}

export async function exportStores(input: Partial<StoreFilters>) {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" as const };
  const f = sanitizeStoreFilters(input);
  const { rows, error } = await collect((o) => queryStores(f, o, 200));
  return error ? { error } : { file: storesCsv(rows) };
}

export async function exportProducts(input: Partial<ProductFilters>) {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" as const };
  const f = sanitizeProductFilters(input);
  const { rows, error } = await collect((o) => queryProducts(f, o, 200));
  return error ? { error } : { file: productsCsv(rows) };
}

// ─── Categories ──────────────────────────────────────────────────────

export type CategoryResult = { error: null } | { error: "forbidden" | "exists" | "in_use" | "not_found" | "failed" | CategoryError };

async function canManage() {
  return !!(await getStaffActor(PATH)) && (await hasStaffRole(...CATEGORY_ROLES));
}

function revalidateCategories() {
  revalidatePath(`/d${PATH}`);
  revalidatePath(`/d${PATH}/categories`);
}

export async function createCategory(input: Partial<Record<keyof CategoryInput, unknown>>): Promise<CategoryResult> {
  if (!(await canManage())) return { error: "forbidden" };
  const v = validateCategory(input, { creating: true });
  if (!v.ok) return { error: v.error };
  const supabase = await createAdminClient();
  const { slug, icon, bgColor, iconColor, sortOrder, isActive } = v.value;
  const { error } = await supabase.from("marketplace_categories").insert({
    slug,
    label_key: labelKeyFor(slug),
    icon,
    bg_color: bgColor,
    icon_color: iconColor,
    sort_order: sortOrder,
    is_active: isActive,
  });
  if (error) return { error: error.code === "23505" ? "exists" : "failed" };
  revalidateCategories();
  return { error: null };
}

export async function updateCategory(id: string, input: Partial<Record<keyof CategoryInput, unknown>>): Promise<CategoryResult> {
  if (!(await canManage())) return { error: "forbidden" };
  if (!isUuid(id)) return { error: "not_found" };
  // The slug is what stores reference: it never changes after creation.
  const v = validateCategory(input, { creating: false });
  if (!v.ok) return { error: v.error };
  const supabase = await createAdminClient();
  const { icon, bgColor, iconColor, sortOrder, isActive } = v.value;
  const { data, error } = await supabase
    .from("marketplace_categories")
    .update({ icon, bg_color: bgColor, icon_color: iconColor, sort_order: sortOrder, is_active: isActive })
    .eq("id", id)
    .select("id");
  if (error) return { error: "failed" };
  if (!data?.length) return { error: "not_found" };
  revalidateCategories();
  return { error: null };
}

export async function deleteCategory(id: string): Promise<CategoryResult> {
  if (!(await canManage())) return { error: "forbidden" };
  if (!isUuid(id)) return { error: "not_found" };
  const supabase = await createAdminClient();
  const { data: cat } = await supabase.from("marketplace_categories").select("slug").eq("id", id).maybeSingle();
  if (!cat) return { error: "not_found" };
  const used = await supabase
    .from("stores")
    .select("id", { count: "exact", head: true })
    .contains("category_slugs", [(cat as { slug: string }).slug]);
  if (used.error) return { error: "failed" };
  if (!canDeleteCategory({ storeCount: used.count ?? 0 })) return { error: "in_use" };
  const { error } = await supabase.from("marketplace_categories").delete().eq("id", id);
  if (error) return { error: "failed" };
  revalidateCategories();
  return { error: null };
}
