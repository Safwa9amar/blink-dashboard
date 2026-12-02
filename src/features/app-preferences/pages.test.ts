import { describe, expect, it } from "vitest";
import { ALL_PAGES, formatPages, listStateToQuery, pageCount, parseListState, parsePages } from "./pages";

describe("parsePages", () => {
  it("reads a page, a range and nothing", () => {
    expect(parsePages("12")).toEqual({ from: 12, to: null });
    expect(parsePages("10-15")).toEqual({ from: 10, to: 15 });
    expect(parsePages("  ")).toEqual(ALL_PAGES);
  });
  it("accepts spaces, other dashes, reversed ranges and Arabic digits", () => {
    expect(parsePages("10 – 15")).toEqual({ from: 10, to: 15 });
    expect(parsePages("15-10")).toEqual({ from: 10, to: 15 });
    expect(parsePages("١٠-١٥")).toEqual({ from: 10, to: 15 });
  });
  it("refuses what it can't understand", () => {
    for (const bad of ["abc", "0", "-3", "1-", "0-4", "1-2-3"]) expect(parsePages(bad)).toBeNull();
  });
  it("round-trips through the URL", () => {
    for (const s of ["", "12", "10-15", "4-4"]) expect(formatPages(parsePages(s)!)).toBe(s);
  });
});

describe("list state", () => {
  it("leaves defaults out of the URL and reads them back", () => {
    expect(listStateToQuery(parseListState({}))).toBe("");
    const s = parseListState({ search: " pay ", section: "cart", status: "unpublished", per: "100", pages: "2-3" });
    expect(s).toEqual({ search: "pay", section: "cart", status: "unpublished", limit: 100, pages: { from: 2, to: 3 } });
    expect(parseListState(Object.fromEntries(new URLSearchParams(listStateToQuery(s))))).toEqual(s);
  });
  it("ignores bad values", () => {
    expect(parseListState({ status: "x", per: "7", pages: "x" })).toEqual(parseListState({}));
  });
  it("counts pages", () => {
    expect([pageCount(0, 50), pageCount(50, 50), pageCount(51, 50), pageCount(4752, 50)]).toEqual([1, 1, 2, 96]);
  });
});
