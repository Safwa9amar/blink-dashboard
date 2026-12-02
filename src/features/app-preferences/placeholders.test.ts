import { describe, expect, it } from "vitest";
import { comparePlaceholders, extractPlaceholders, hasNesting, isTooLong } from "./placeholders";
import { rowFlags, warningsFor } from "./warnings";
import type { LangCell, TranslationRow } from "./types";

describe("extractPlaceholders", () => {
  it("finds unique names in order", () => {
    expect(extractPlaceholders("Hi {{name}}, {{count}} new, bye {{name}}")).toEqual(["name", "count"]);
  });
  it("tolerates spaces, formats and the unescape flag", () => {
    expect(extractPlaceholders("{{ name }} {{count, number}} {{- html}}")).toEqual(["name", "count", "html"]);
  });
  it("returns nothing for plain text", () => {
    expect(extractPlaceholders("Place order")).toEqual([]);
  });
});

describe("comparePlaceholders", () => {
  it("is empty when they match, whatever the order", () => {
    expect(comparePlaceholders("{{a}} then {{b}}", "{{b}} puis {{a}}")).toEqual({ missing: [], extra: [] });
  });
  it("names the missing and the extra", () => {
    expect(comparePlaceholders("{{a}} and {{b}}", "{{a}} and {{c}}")).toEqual({ missing: ["b"], extra: ["c"] });
  });
  it("accepts an Arabic plural form that drops {{count}} when the built-in drops it too", () => {
    expect(comparePlaceholders("طلب واحد", "طلب وحيد")).toEqual({ missing: [], extra: [] });
  });
});

describe("hasNesting", () => {
  it("flags $t(", () => {
    expect(hasNesting("see $t(other.key)")).toBe(true);
    expect(hasNesting("price $5")).toBe(false);
  });
});

describe("isTooLong", () => {
  it("needs more than 130% and more than 12 characters", () => {
    expect(isTooLong("Place order", "Place your order right now!")).toBe(true);
    expect(isTooLong("Pay", "Pay now")).toBe(false); // longer, but 7 characters
    expect(isTooLong("Place order", "Place orders")).toBe(false); // 12 characters, within 130%
    expect(isTooLong("0123456789", "01234567890123")).toBe(true); // 14 > 13
    expect(isTooLong("0123456789", "0123456789012")).toBe(false); // 13 is exactly 130%
  });
  it("is false when the language has no built-in text", () => {
    expect(isTooLong(null, "anything at all, however long")).toBe(false);
  });
});

const cell = (over: Partial<LangCell> = {}): LangCell => ({
  built_in: "Place order",
  draft: null,
  live: null,
  unpublished: false,
  built_in_changed: false,
  ...over,
});
const draft = { value: "Order now", base_value: "Place order", updated_at: "2026-12-02T10:00:00Z", updated_by: "Sam" };
const row = (langs: Partial<TranslationRow["langs"]> = {}, removed = false): TranslationRow => ({
  key: "checkout.place_order",
  removed,
  langs: { en: cell(), ar: cell(), fr: cell(), ch: cell(), ...langs },
});

describe("warningsFor", () => {
  it("is quiet for an untouched row", () => {
    expect(warningsFor(row(), "fr", "Place order")).toEqual([]);
  });
  it("warns when other languages were edited but this one was not", () => {
    expect(warningsFor(row({ en: cell({ draft }) }), "fr", "Place order")).toEqual(["others_edited"]);
  });
  it("stops warning once this language has its own draft or a new value", () => {
    expect(warningsFor(row({ en: cell({ draft }), fr: cell({ draft }) }), "fr", "Order now")).toEqual([]);
    expect(warningsFor(row({ en: cell({ draft }) }), "fr", "Commander")).toEqual([]);
  });
  it("warns on length and on a changed built-in text", () => {
    const r = row({ en: cell({ draft, built_in_changed: true }) });
    expect(warningsFor(r, "en", "Place your order right now!")).toEqual(["too_long", "built_in_changed"]);
  });
  it("ignores a language that is not editable", () => {
    expect(warningsFor(row({ ch: cell({ built_in: null }) }), "ch", "x".repeat(50))).toEqual([]);
  });
});

describe("rowFlags", () => {
  it("summarises the languages", () => {
    expect(rowFlags(row({ fr: cell({ unpublished: true, built_in_changed: true }) }, true))).toEqual({
      unpublished: true,
      builtInChanged: true,
      removed: true,
    });
  });
});
