import { describe, expect, it } from "vitest";
import {
  canChangeStoreVisibility,
  canManageCategories,
  filtersToQuery,
  isMissingRpc,
  likeTerm,
  parseProductFilters,
  parseStoreFilters,
} from "./search";
import { cleanHideNote, mapProductFallback, mapStoreFallback, mapStoreRow, visibilityAction } from "./rows";
import { canDeleteCategory, countBySlug, validateCategory } from "./categories";

describe("filters", () => {
  it("parses and ignores unknown values", () => {
    expect(parseStoreFilters({ q: " pizza ", filter: "open" })).toEqual({ q: "pizza", filter: "open" });
    expect(parseStoreFilters({ filter: "bogus" })).toEqual({ q: "", filter: "all" });
    expect(parseProductFilters({ filter: "pending", store: "nope" })).toEqual({ q: "", filter: "pending", store: "" });
    const id = "11111111-1111-4111-8111-111111111111";
    expect(parseProductFilters(new URLSearchParams({ store: id })).store).toBe(id);
  });
  it("omits defaults from the query string", () => {
    expect(filtersToQuery({ q: "", filter: "all" })).toBe("");
    expect(filtersToQuery({ q: "a b", filter: "private" })).toBe("q=a+b&filter=private");
  });
  it("escapes like wildcards and list separators", () => {
    expect(likeTerm("50%_off,(x)")).toBe("50\\%\\_off  x ");
  });
});

describe("isMissingRpc", () => {
  it("detects PostgREST and Postgres codes", () => {
    expect(isMissingRpc({ code: "PGRST202" })).toBe(true);
    expect(isMissingRpc({ code: "42883" })).toBe(true);
    expect(isMissingRpc({ message: "Could not find the function public.x in the schema cache" })).toBe(true);
    expect(isMissingRpc({ code: "42501", message: "denied" })).toBe(false);
    expect(isMissingRpc(null)).toBe(false);
  });
});

describe("permissions", () => {
  it("matches the blink-server roles", () => {
    expect(canChangeStoreVisibility("ops_admin")).toBe(true);
    expect(canChangeStoreVisibility("hr_admin")).toBe(true);
    expect(canChangeStoreVisibility("super_admin")).toBe(true);
    expect(canChangeStoreVisibility("commerce_admin")).toBe(false);
    expect(canChangeStoreVisibility(null)).toBe(false);
    expect(canManageCategories("commerce_admin")).toBe(true);
    expect(canManageCategories("ops_admin")).toBe(false);
  });
});

describe("visibility", () => {
  it("offers hide on live stores and review-and-show (Store verification) on ones staff took down", () => {
    expect(visibilityAction({ status: "active", reviewNote: null })).toBe("hide");
    expect(visibilityAction({ status: "inactive", reviewNote: "Fake photos" })).toBe("show");
    expect(visibilityAction({ status: "inactive", reviewNote: "  " })).toBeNull();
    expect(visibilityAction({ status: "under_review", reviewNote: null })).toBeNull();
  });
  it("requires a bounded note", () => {
    expect(cleanHideNote("  reason ")).toBe("reason");
    expect(cleanHideNote("   ")).toBeNull();
    expect(cleanHideNote("x".repeat(301))).toBeNull();
    expect(cleanHideNote(5)).toBeNull();
  });
});

describe("row mappers", () => {
  it("maps rpc rows with numeric strings", () => {
    const r = mapStoreRow({ id: "s", name: "Shop", products: "12", sales_30d: "1500.50", status: "weird", visibility: "private" });
    expect(r).toMatchObject({ products: 12, sales30d: 1500.5, status: "active", visibility: "private", isOpen: true });
  });
  it("maps the fallbacks", () => {
    const s = mapStoreFallback({
      id: "s",
      name: "A",
      users: [{ first_name: "Sam", last_name: "K", phone_number: "+213" }],
      category_slugs: ["pastry"],
      status: "inactive",
      is_open: false,
    });
    expect(s).toMatchObject({ ownerName: "Sam K", category: "pastry", status: "inactive", isOpen: false });
    const p = mapProductFallback({ id: "p", store_id: "s", title: "T", stores: { name: "A" }, stock: "0.000", sold_by: "weight" });
    expect(p).toMatchObject({ storeName: "A", stock: 0, soldBy: "weight" });
  });
});

describe("categories", () => {
  const ok = { slug: "Pharmacy", icon: "cross.fill", bgColor: "#FFE4E1", iconColor: "#ff6347", sortOrder: "6", isActive: true };
  it("validates and normalises", () => {
    const v = validateCategory(ok, { creating: true });
    expect(v).toEqual({
      ok: true,
      value: { slug: "pharmacy", icon: "cross.fill", bgColor: "#FFE4E1", iconColor: "#ff6347", sortOrder: 6, isActive: true },
    });
  });
  it("rejects bad slug, colour, icon and order", () => {
    expect(validateCategory({ ...ok, slug: "a b" }, { creating: true })).toEqual({ ok: false, error: "slug" });
    expect(validateCategory({ ...ok, slug: "" }, { creating: false })).toMatchObject({ ok: true });
    expect(validateCategory({ ...ok, bgColor: "red" }, { creating: true })).toEqual({ ok: false, error: "color" });
    expect(validateCategory({ ...ok, icon: "" }, { creating: true })).toEqual({ ok: false, error: "icon" });
    expect(validateCategory({ ...ok, sortOrder: -1 }, { creating: true })).toEqual({ ok: false, error: "order" });
    expect(validateCategory({ ...ok, sortOrder: 1.5 }, { creating: true })).toEqual({ ok: false, error: "order" });
  });
  it("blocks deleting a used category", () => {
    expect(canDeleteCategory({ storeCount: 0 })).toBe(true);
    expect(canDeleteCategory({ storeCount: 2 })).toBe(false);
    expect(countBySlug([["a", "b", "a"], ["a"], null])).toEqual({ a: 2, b: 1 });
  });
});

import { formatDa, formatRating, initials } from "./format";
describe("format", () => {
  it("formats money, rating and initials", () => {
    expect(formatDa(1500.4, "en")).toBe("1,500 Da");
    expect(formatDa(null)).toBe("—");
    expect(formatRating(0)).toBe("—");
    expect(formatRating(4.26)).toBe("4.3");
    expect(initials("Superette El Amel")).toBe("SE");
    expect(initials("")).toBe("?");
  });
});
