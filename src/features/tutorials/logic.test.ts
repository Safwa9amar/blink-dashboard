import { describe, expect, it } from "vitest";
import {
  coerceTutorialForm,
  DEFAULT_TUTORIAL_FORM,
  formatDuration,
  parseDuration,
  parseYoutubeId,
  toTutorialRow,
  tutorialToBody,
  validateTutorialForm,
} from "./logic";

describe("parseYoutubeId", () => {
  it("reads a bare id and the common link shapes", () => {
    expect(parseYoutubeId("abcDEF12345")).toBe("abcDEF12345");
    expect(parseYoutubeId("https://www.youtube.com/watch?v=abcDEF12345&t=9")).toBe("abcDEF12345");
    expect(parseYoutubeId("https://youtu.be/abcDEF12345")).toBe("abcDEF12345");
    expect(parseYoutubeId("https://www.youtube.com/shorts/abcDEF12345")).toBe("abcDEF12345");
  });
  it("rejects other hosts and junk", () => {
    expect(parseYoutubeId("https://example.com/watch?v=abcDEF12345")).toBeNull();
    expect(parseYoutubeId("hello")).toBeNull();
  });
});

describe("duration", () => {
  it("parses m:ss and plain seconds", () => {
    expect(parseDuration("2:30")).toBe(150);
    expect(parseDuration("90")).toBe(90);
    expect(parseDuration("2:75")).toBeNaN();
    expect(formatDuration(150)).toBe("2:30");
    expect(formatDuration(null)).toBe("");
  });
});

describe("tutorial form", () => {
  const ok = { ...DEFAULT_TUTORIAL_FORM, title_en: "Welcome", youtube: "https://youtu.be/abcDEF12345" };
  it("needs an English title and a real YouTube link", () => {
    expect(validateTutorialForm(ok)).toEqual({});
    expect(validateTutorialForm({ ...ok, title_en: " " }).title_en).toBe("title_required");
    expect(validateTutorialForm({ ...ok, youtube: "nope" }).youtube).toBe("youtube_invalid");
    expect(validateTutorialForm({ ...ok, sort_order: "-1" }).sort_order).toBe("order_invalid");
  });
  it("mirrors the server bounds", () => {
    const ok = { ...DEFAULT_TUTORIAL_FORM, title_en: "Hello", youtube: "abcDEF12345" };
    expect(validateTutorialForm({ ...ok, youtube: "dQw4w9WgXcQ" }).youtube).toBe("youtube_placeholder");
    expect(validateTutorialForm({ ...ok, youtube: "https://youtu.be/jNQXAC9IVRw" }).youtube).toBe("youtube_placeholder");
    expect(validateTutorialForm({ ...ok, duration: "36000" }).duration).toBeUndefined();
    expect(validateTutorialForm({ ...ok, duration: "36001" }).duration).toBe("duration_range");
    expect(validateTutorialForm({ ...ok, duration: "0" }).duration).toBe("duration_range");
    expect(validateTutorialForm({ ...ok, sort_order: "100000" }).sort_order).toBeUndefined();
    expect(validateTutorialForm({ ...ok, sort_order: "100001" }).sort_order).toBe("order_too_large");
    expect(validateTutorialForm({ ...ok, title_en: "a".repeat(121) }).title_en).toBe("title_too_long");
    expect(validateTutorialForm({ ...ok, title_fr: "a".repeat(120) }).title_fr).toBeUndefined();
    expect(validateTutorialForm({ ...ok, description_ar: "a".repeat(401) }).description_ar).toBe("description_too_long");
    expect(validateTutorialForm({ ...ok, youtube: "a".repeat(301) }).youtube).toBe("youtube_invalid");
  });
  it("coerce never truncates", () => {
    expect(coerceTutorialForm({ description_en: "x".repeat(900) }).description_en).toHaveLength(900);
  });
  it("builds the request body", () => {
    expect(tutorialToBody({ ...ok, duration: "1:05", title_fr: "Bienvenue" })).toMatchObject({
      role: "customer",
      title: { en: "Welcome", fr: "Bienvenue" },
      duration_seconds: 65,
      sort_order: 0,
    });
  });
  it("maps a server row", () => {
    const r = toTutorialRow({ id: "1", role: "rider", title: { en: "A" }, youtube_id: "abcDEF12345", sort_order: 2 });
    expect(r).toMatchObject({ role: "rider", title: { en: "A", fr: "", ar: "" }, sort_order: 2, is_active: true });
  });
});
