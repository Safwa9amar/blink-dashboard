// Row mappers for the Marketplace RPCs (admin_search_stores / admin_store_summary /
// admin_search_products) and the plain-query fallbacks. Pure.

export type StoreStatus = "active" | "inactive" | "under_review";

export interface StoreRow {
  id: string;
  name: string;
  ownerName: string | null;
  ownerPhone: string | null;
  city: string | null;
  category: string | null;
  logoUrl: string | null;
  products: number | null;
  outOfStock: number | null;
  orders30d: number | null;
  sales30d: number | null;
  rating: number | null;
  status: StoreStatus;
  isOpen: boolean;
  visibility: "public" | "private";
}

export interface StoreSummary extends StoreRow {
  commissionOwed: number | null;
  medianPrepMin: number | null;
}

/** What the visibility decision needs, read straight from `stores`. */
export interface StoreReviewState {
  status: StoreStatus;
  reviewNote: string | null;
  updatedAt: string | null;
}

export interface ProductRow {
  id: string;
  title: string;
  imageUrl: string | null;
  storeId: string;
  storeName: string | null;
  price: number | null;
  blinkPrice: number | null;
  stock: number | null;
  soldBy: "unit" | "weight";
  reviewStatus: string;
}

type Raw = Record<string, unknown>;

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function toStoreStatus(v: unknown): StoreStatus {
  return v === "inactive" || v === "under_review" ? v : "active";
}

export function mapStoreRow(r: Raw): StoreRow {
  return {
    id: String(r.id),
    name: str(r.name) ?? "—",
    ownerName: str(r.owner_name),
    ownerPhone: str(r.owner_phone),
    city: str(r.city),
    category: str(r.category),
    logoUrl: str(r.logo_url),
    products: num(r.products),
    outOfStock: num(r.out_of_stock),
    orders30d: num(r.orders_30d),
    sales30d: num(r.sales_30d),
    rating: num(r.rating),
    status: toStoreStatus(r.status),
    isOpen: r.is_open !== false,
    visibility: r.visibility === "private" ? "private" : "public",
  };
}

export function mapStoreSummary(r: Raw): StoreSummary {
  return { ...mapStoreRow(r), commissionOwed: num(r.commission_owed), medianPrepMin: num(r.median_prep_min) };
}

export function mapProductRow(r: Raw): ProductRow {
  return {
    id: String(r.id),
    title: str(r.title) ?? "—",
    imageUrl: str(r.image_url),
    storeId: String(r.store_id),
    storeName: str(r.store_name),
    price: num(r.price),
    blinkPrice: num(r.blink_price),
    stock: num(r.stock),
    soldBy: r.sold_by === "weight" ? "weight" : "unit",
    reviewStatus: str(r.review_status) ?? "approved",
  };
}

/** Fallback (no RPC): a `stores` row with the owner joined as `users`. */
export function mapStoreFallback(r: Raw): StoreRow {
  const owner = (Array.isArray(r.users) ? r.users[0] : r.users) as Raw | null | undefined;
  const slugs = Array.isArray(r.category_slugs) ? (r.category_slugs as string[]) : [];
  return mapStoreRow({
    id: r.id,
    name: r.name,
    owner_name: owner ? [owner.first_name, owner.last_name].filter(Boolean).join(" ") : null,
    owner_phone: owner?.phone_number,
    city: r.city ?? r.wilaya,
    category: slugs[0] ?? null,
    logo_url: r.logo ?? r.image,
    rating: r.rating,
    status: r.status,
    is_open: r.is_open,
    visibility: r.visibility,
  });
}

/** Fallback (no RPC): a `store_products` row with its store joined as `stores`. */
export function mapProductFallback(r: Raw): ProductRow {
  const store = (Array.isArray(r.stores) ? r.stores[0] : r.stores) as Raw | null | undefined;
  return mapProductRow({
    id: r.id,
    title: r.title,
    image_url: r.image,
    store_id: r.store_id,
    store_name: store?.name,
    price: r.price,
    blink_price: r.blink_price,
    stock: r.stock,
    sold_by: r.sold_by,
    review_status: r.review_status,
  });
}

// ─── Visibility ──────────────────────────────────────────────────────

export type VisibilityAction = "hide" | "show" | null;

/**
 * What staff can do with a store from the panel. A live store can be hidden;
 * a store staff took down (inactive WITH a note) can be shown again. One hidden
 * for another reason (inactive, no note: the owner is leaving) and one waiting
 * for review (that is Store verification) offer nothing here.
 */
export function visibilityAction(s: Pick<StoreReviewState, "status" | "reviewNote">): VisibilityAction {
  if (s.status === "active") return "hide";
  if (s.status === "inactive" && s.reviewNote?.trim()) return "show";
  return null;
}

export const NOTE_MAX = 300;

/** The note blink-server requires when hiding; null = invalid. */
export function cleanHideNote(note: unknown): string | null {
  const t = typeof note === "string" ? note.trim() : "";
  return t && t.length <= NOTE_MAX ? t : null;
}
