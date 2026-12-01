import { describe, expect, it } from "vitest";
import {
  aggregateLibraryRows,
  libraryFiltersToQuery,
  parseLibraryFilters,
  hasActiveFilters,
  EMPTY_FILTERS,
} from "./search";

describe("library filters <-> URL", () => {
  it("parses valid params and drops invalid enums", () => {
    const f = parseLibraryFilters({
      q: " tomate ",
      category: "Vegetables",
      status: "bogus",
      sold_by: "weight",
      source: "seed",
    });
    expect(f).toEqual({
      q: "tomate",
      category: "Vegetables",
      status: "",
      source: "seed",
      soldBy: "weight",
    });
  });
  it("accepts URLSearchParams and array values", () => {
    expect(
      parseLibraryFilters(new URLSearchParams("status=draft")).status,
    ).toBe("draft");
    expect(parseLibraryFilters({ q: ["a", "b"] }).q).toBe("a");
  });
  it("round-trips and omits empty values", () => {
    expect(libraryFiltersToQuery(EMPTY_FILTERS)).toBe("");
    const f = { ...EMPTY_FILTERS, q: "طماطم", soldBy: "weight" as const };
    expect(
      parseLibraryFilters(new URLSearchParams(libraryFiltersToQuery(f))),
    ).toEqual(f);
    expect(hasActiveFilters(f)).toBe(true);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });
});

describe("aggregateLibraryRows", () => {
  it("counts totals, published, stock and categories", () => {
    const a = aggregateLibraryRows([
      { category: "A", status: "published", store_count: 2 },
      { category: "A", status: "draft", store_count: null },
      { category: "B", status: "published", store_count: 1 },
    ]);
    expect(a).toEqual({
      total: 3,
      published: 2,
      stockedByStores: 3,
      byCategory: { A: 2, B: 1 },
    });
  });
});
