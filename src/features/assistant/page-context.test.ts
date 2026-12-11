import { describe, expect, it } from "vitest";
import { dashboardPath, squash, surfaceHref, toPageAction } from "./page-context";
import { toStreamEvent } from "./sse";

describe("dashboard paths", () => {
  it("drops the dev-only /d prefix and nothing else", () => {
    expect(dashboardPath("/d")).toBe("/");
    expect(dashboardPath("/d/promotions/new")).toBe("/promotions/new");
    expect(dashboardPath("/promotions/new")).toBe("/promotions/new");
    expect(dashboardPath("/deep-links")).toBe("/deep-links");
    expect(dashboardPath("/demand")).toBe("/demand");
  });

  it("builds a link for the surface we are on", () => {
    expect(surfaceHref("/coupons/new", "/promotions")).toBe("/coupons/new");
    expect(surfaceHref("/coupons/new", "/d/promotions")).toBe("/d/coupons/new");
    expect(surfaceHref("/", "/d/promotions")).toBe("/d");
    expect(surfaceHref("/", "/demand")).toBe("/");
  });

  it("squashes whitespace", () => {
    expect(squash("  Card \n action\t ")).toBe("Card action");
    expect(squash(null)).toBe("");
  });
});

describe("page actions from the server", () => {
  it("accepts a fill and drops malformed fields", () => {
    expect(toPageAction({ id: "c1", kind: "fill", fields: [{ id: "f1", value: "Deal" }, { id: "f2" }, null] })).toEqual({
      id: "c1",
      kind: "fill",
      fields: [{ id: "f1", value: "Deal" }],
    });
    expect(toPageAction({ id: "c1", kind: "fill", fields: [] })).toBeNull();
    expect(toPageAction({ kind: "fill", fields: [{ id: "f1", value: "x" }] })).toBeNull();
  });

  it("accepts only in-app paths for navigation", () => {
    expect(toPageAction({ id: "c2", kind: "navigate", path: "/coupons/new" })).toEqual({ id: "c2", kind: "navigate", path: "/coupons/new" });
    expect(toPageAction({ id: "c2", kind: "navigate", path: "https://evil.example" })).toBeNull();
    expect(toPageAction({ id: "c2", kind: "navigate", path: "//evil.example" })).toBeNull();
    expect(toPageAction({ id: "c2", kind: "click", path: "/x" })).toBeNull();
  });

  it("is parsed from the SSE `page` event", () => {
    const ev = toStreamEvent({ event: "page", data: JSON.stringify({ id: "c3", kind: "navigate", path: "/orders" }) });
    expect(ev).toEqual({ type: "page", action: { id: "c3", kind: "navigate", path: "/orders" } });
    expect(toStreamEvent({ event: "page", data: "{}" })).toBeNull();
  });
});

describe("field labels", () => {
  it("shows the staff member the label without its hint", async () => {
    const { shortLabel } = await import("./page-context");
    expect(shortLabel("Card action (Activate and Claim issue a coupon)")).toBe("Card action");
    expect(shortLabel("Title")).toBe("Title");
  });
});

describe("rich text values", () => {
  it("keeps formatting and links, drops images, scripts and handlers", async () => {
    const { toEditorHtml } = await import("./page-context");
    const html = toEditorHtml(
      '<h2>News</h2><p onclick="x()">Free <strong>delivery</strong> <a href="https://blink.dz">here</a></p><img src="https://evil.example/a.png"><script>alert(1)</script>'
    );
    expect(html).toContain("<h2>News</h2>");
    expect(html).toContain('<a href="https://blink.dz">here</a>');
    for (const bad of ["<img", "<script", "onclick", "alert(1)"]) expect(html).not.toContain(bad);
  });

  it("turns plain text into paragraphs", async () => {
    const { toEditorHtml } = await import("./page-context");
    expect(toEditorHtml("First line\nsame para\n\n5 < 6 & more")).toBe("<p>First line<br>same para</p><p>5 &lt; 6 &amp; more</p>");
    expect(toEditorHtml("  ")).toBe("");
  });
});
