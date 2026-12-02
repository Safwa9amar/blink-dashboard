import { describe, expect, it } from "vitest";
import { cleanWilaya, mapPersonFallback, mapPersonRow, parsePeopleFilters, peopleCsv, peopleFiltersToQuery, personName } from "./people";

describe("people filters", () => {
  it("parses q and a valid wilaya code", () => {
    expect(parsePeopleFilters({ q: " 0550 ", wilaya: "16" })).toEqual({ q: "0550", wilaya: "16" });
    expect(parsePeopleFilters(new URLSearchParams("wilaya=99"))).toEqual({ q: "", wilaya: "" });
    expect(cleanWilaya("58")).toBe("58");
    expect(cleanWilaya("0")).toBe("");
    expect(cleanWilaya("1; drop")).toBe("");
  });
  it("omits empty filters from the URL", () => {
    expect(peopleFiltersToQuery({ q: "", wilaya: "" })).toBe("");
    expect(peopleFiltersToQuery({ q: "ali", wilaya: "16" })).toBe("q=ali&wilaya=16");
  });
});

describe("people rows", () => {
  it("maps rpc rows", () => {
    const p = mapPersonRow({ id: "u", first_name: "Ali", last_name: " ", phone_number: "+213", role: "merchant", display_id: "BK-MR-1", created_at: "2026-01-01T00:00:00Z" });
    expect(p).toMatchObject({ id: "u", displayId: "BK-MR-1", firstName: "Ali", lastName: null, role: "merchant" });
    expect(personName(p)).toBe("Ali");
    expect(personName({ firstName: null, lastName: null })).toBe("—");
  });
  it("maps the fallback with an embedded profile (object or array)", () => {
    expect(mapPersonFallback({ id: "u", customer_profiles: { customer_id: "BK-CU-9" } }).displayId).toBe("BK-CU-9");
    expect(mapPersonFallback({ id: "u", merchant_profiles: [{ merchant_id: "BK-MR-2" }] }).displayId).toBe("BK-MR-2");
    expect(mapPersonFallback({ id: "u" }).displayId).toBeNull();
  });
});

describe("people csv", () => {
  it("neutralises formulas and adds role columns for the users list", () => {
    const rows = [mapPersonRow({ id: "u", first_name: "=cmd()", phone_number: "+213", role: "rider", created_at: "2026-01-01" })];
    const customers = peopleCsv("customer", rows);
    expect(customers.name).toMatch(/^customers-/);
    expect(customers.body).toContain("'=cmd()");
    expect(customers.body).not.toContain("Staff role");
    expect(peopleCsv("all", rows).body).toContain("Staff role");
  });
});
