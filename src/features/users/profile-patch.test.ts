import { describe, expect, it } from "vitest";
import { profilePatch } from "./profile-patch";

describe("profilePatch", () => {
  it("keeps only the allowed fields", () => {
    expect(profilePatch({ first_name: " Amina ", staff_role: "super_admin", id: "x", pin_hash: "y" })).toEqual({ first_name: "Amina" });
  });
  it("is null when nothing allowed is left", () => {
    expect(profilePatch({ staff_role: "super_admin" })).toBeNull();
    expect(profilePatch(null)).toBeNull();
  });
  it("keeps wilaya_code in step with the wilaya name", () => {
    expect(profilePatch({ wilaya: "Alger" })).toEqual({ wilaya: "Alger", wilaya_code: "16" });
    expect(profilePatch({ wilaya: "Adrar (1)" })?.wilaya_code).toBe("1");
    expect(profilePatch({ wilaya: "nowhere" })?.wilaya_code).toBeNull();
    expect(profilePatch({ first_name: "A", wilaya_code: "9" })).toEqual({ first_name: "A" });
  });
  it("refuses non-string and oversized values", () => {
    expect(profilePatch({ email: { a: 1 } })).toBeNull();
    expect(profilePatch({ email: "a".repeat(201) })).toBeNull();
  });
  it("accepts an app role only when asked to", () => {
    expect(profilePatch({ role: "rider" })).toBeNull();
    expect(profilePatch({ role: "rider" }, { role: true })).toEqual({ role: "rider" });
    expect(profilePatch({ role: "super_admin" }, { role: true })).toBeNull();
  });
});
