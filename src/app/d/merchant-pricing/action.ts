"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { StaffRole } from "@/lib/auth/access";
import { hasStaffRole } from "@/lib/auth/staff";
import { blinkApi } from "@/lib/blink-api";
import { blinkApiErrorMessage } from "@/lib/blink-api-errors";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  MODAL_LIMIT,
  buildPriceChangesQuery,
  toPriceChangePage,
  type PriceChange,
  type AdminLibraryMatch,
  type AdminLibraryProduct,
  type AddToLibraryInput,
  type LibraryCategoryOption,
} from "@/features/merchant-pricing";

// Catalog review decisions go through blink-server (PATCH /merchant/admin/products/{id}/review),
// never straight to the DB: the server copies an accepted suggested_price into price
// and notifies the merchant of every decision. Same roles that see /merchant-pricing.
const CATALOG_ROLES: readonly StaffRole[] = ["super_admin", "commerce_admin"];
const NS = "merchant_pricing";

export type CatalogDecision = "approve_price" | "reject_price" | "approve_product" | "reject_product";

/** What the admin saw when deciding — blink-server answers 409 if the row changed since. */
export interface CatalogDecisionInput {
  /** Required to reject (shown to the merchant); never sent with an approval. */
  note?: string;
  /** Price decisions: the suggested price on screen. */
  expectedSuggestedPrice?: number | null;
  /** Product decisions: the product row's `updated_at` as loaded (raw, untouched). */
  expectedUpdatedAt?: string | null;
}

const fail = async (status: number, error = "") => ({ error: await blinkApiErrorMessage(NS, { status, error }) });

export async function reviewCatalogProduct(
  productId: string,
  decision: CatalogDecision,
  { note, expectedSuggestedPrice, expectedUpdatedAt }: CatalogDecisionInput = {}
): Promise<{ error?: string }> {
  if (!(await hasStaffRole(...CATALOG_ROLES))) return fail(403);

  const trimmed = typeof note === "string" ? note.trim().slice(0, 300) : "";

  // Built with a switch (no lookup on a client-supplied key).
  const body: Record<string, string | number> = {};
  switch (decision) {
    case "approve_price":
      body.suggestion_status = "accepted";
      break;
    case "reject_price":
      body.suggestion_status = "rejected";
      body.note = trimmed;
      break;
    case "approve_product":
      body.review_status = "approved";
      break;
    case "reject_product":
      body.review_status = "rejected";
      body.note = trimmed;
      break;
    default:
      return fail(400, "Unknown decision");
  }
  // Preconditions: what the admin saw. Price decisions carry the suggested price,
  // product decisions the row version (raw `updated_at`).
  if (decision === "approve_price" || decision === "reject_price") {
    if (typeof expectedSuggestedPrice === "number" && Number.isFinite(expectedSuggestedPrice)) {
      body.expected_suggested_price = expectedSuggestedPrice;
    }
  } else if (typeof expectedUpdatedAt === "string" && expectedUpdatedAt && expectedUpdatedAt.length <= 64) {
    body.expected_updated_at = expectedUpdatedAt;
  }
  if ((decision === "reject_price" || decision === "reject_product") && !trimmed) {
    const t = await getTranslations(`${NS}.review`);
    return { error: t("note_required") };
  }

  const res = await blinkApi(`/merchant/admin/products/${encodeURIComponent(productId)}/review`, {
    method: "PATCH",
    body,
    roles: CATALOG_ROLES,
  });
  if (!res.ok) {
    // 409 = the product changed / was already decided since the admin loaded it;
    // 404 = it's gone. Either way the queue on screen is stale: refresh it.
    if (res.status === 409 || res.status === 404) revalidatePath("/d/merchant-pricing", "layout");
    return { error: await blinkApiErrorMessage(NS, res) };
  }

  revalidatePath("/d/merchant-pricing", "layout");
  return {};
}

/** One product's recorded price changes (newest first) for the review modals — read-only. */
export async function fetchProductPriceChanges(
  productId: string
): Promise<{ changes: PriceChange[]; error?: string }> {
  if (typeof productId !== "string" || !productId || productId.length > 64) return { changes: [] };
  const res = await blinkApi(
    `/merchant/admin/price-changes?${buildPriceChangesQuery({ page: 1, productId }, MODAL_LIMIT)}`,
    { roles: CATALOG_ROLES }
  );
  if (!res.ok) return { changes: [], error: await blinkApiErrorMessage(NS, res) };
  return { changes: toPriceChangePage(res.data).changes };
}

// ─── Add a reviewed product to the Blink Library (staff choice — never automatic) ───

const idOk = (id: unknown): id is string => typeof id === "string" && !!id && id.length <= 64;

/** Library items that look like this product + the active categories for the create form. */
export async function loadLibraryMatches(
  productId: string
): Promise<{ matches: AdminLibraryMatch[]; categories: LibraryCategoryOption[]; error?: string }> {
  if (!idOk(productId)) return { matches: [], categories: [] };
  if (!(await hasStaffRole(...CATALOG_ROLES))) return { matches: [], categories: [], error: (await fail(403)).error };

  const supabase = await createAdminClient();
  const [res, cats] = await Promise.all([
    blinkApi<{ matches?: AdminLibraryMatch[] }>(
      `/merchant/admin/products/${encodeURIComponent(productId)}/library-matches`,
      { roles: CATALOG_ROLES }
    ),
    supabase
      .from("library_categories")
      .select("name_en, name_fr, name_ar")
      .eq("status", "active")
      .order("sort_order", { ascending: true }),
  ]);
  const categories = ((cats.data ?? []) as { name_en: string; name_fr: string | null; name_ar: string | null }[]).map(
    (c) => ({ nameEn: c.name_en, nameFr: c.name_fr ?? "", nameAr: c.name_ar ?? "" })
  );
  if (!res.ok) return { matches: [], categories, error: await blinkApiErrorMessage(NS, res) };
  return { matches: res.data.matches ?? [], categories };
}

export interface AddToLibraryResult {
  error?: string;
  /** blink-server's machine code for the 409/400 cases the modal reacts to. */
  code?: string;
  /** `library_duplicate`: the item that already has this barcode (offer "Link to it"). */
  existing?: AdminLibraryProduct;
  linked?: boolean;
  libraryProduct?: AdminLibraryProduct;
}

const LIBRARY_ERROR_CODES = ["not_approved", "already_in_library", "library_duplicate", "category_required"];

/** `POST /merchant/admin/products/{id}/library` — create a library item from the product, or link an existing one. */
export async function addProductToLibrary(
  productId: string,
  input: AddToLibraryInput
): Promise<AddToLibraryResult> {
  if (!idOk(productId)) return fail(400, "Invalid product");
  if (!(await hasStaffRole(...CATALOG_ROLES))) return fail(403);

  // Whitelist + trim: never forward client-supplied keys as-is.
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
  const body: Record<string, string> = {};
  const link = str(input.link_library_product_id, 64);
  if (link) {
    body.link_library_product_id = link;
  } else {
    for (const k of ["name_en", "name_fr", "name_ar"] as const) {
      const v = str(input[k], 200);
      if (v) body[k] = v;
    }
    for (const k of ["description_en", "description_fr", "description_ar"] as const) {
      const v = str(input[k], 2000);
      if (v) body[k] = v;
    }
    const category = str(input.category, 120);
    if (category) body.category = category;
    body.status = input.status === "draft" ? "draft" : "published";
  }

  const res = await blinkApi<{ library_product: AdminLibraryProduct; linked: boolean }>(
    `/merchant/admin/products/${encodeURIComponent(productId)}/library`,
    { method: "POST", body, roles: CATALOG_ROLES }
  );
  if (!res.ok) {
    if (res.status === 404 || res.status === 409) revalidatePath("/d/merchant-pricing", "layout");
    const code = res.code && LIBRARY_ERROR_CODES.includes(res.code) ? res.code : undefined;
    if (code) {
      const t = await getTranslations(`${NS}.library.errors`);
      const existing =
        code === "library_duplicate"
          ? (res.body as { library_product?: AdminLibraryProduct } | undefined)?.library_product
          : undefined;
      return { error: t(code), code, ...(existing ? { existing } : {}) };
    }
    return { error: await blinkApiErrorMessage(NS, res) };
  }

  revalidatePath("/d/merchant-pricing", "layout");
  revalidatePath("/d/library");
  return { linked: res.data.linked, libraryProduct: res.data.library_product };
}
