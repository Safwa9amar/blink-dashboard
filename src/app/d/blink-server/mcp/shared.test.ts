import { describe, expect, it } from "vitest";
import { auditArgsMeta, callMode, filterTools, groupTools, type McpTool } from "./shared";

const tool = (over: Partial<McpTool>): McpTool => ({
  name: "x",
  title: "X",
  description: "",
  group: "core",
  roles: null,
  write: null,
  params: [],
  allowed: true,
  ...over,
});

const TOOLS: McpTool[] = [
  tool({ name: "find_users", title: "Find users", params: [{ name: "phone", required: false, type: "string", description: null }] }),
  tool({ name: "approve_cash_review", title: "Approve", group: "finance_actions", write: { destructive: false, idempotent: false }, allowed: false }),
  tool({ name: "list_pricing_zones", title: "Zones", group: "pricing", description: "Ride fare zones" }),
];

describe("filterTools", () => {
  it("filters by kind", () => {
    expect(filterTools(TOOLS, { query: "", kind: "write", mineOnly: false }).map((t) => t.name)).toEqual(["approve_cash_review"]);
    expect(filterTools(TOOLS, { query: "", kind: "read", mineOnly: false })).toHaveLength(2);
  });
  it("hides tools the role cannot use when mineOnly", () => {
    expect(filterTools(TOOLS, { query: "", kind: "all", mineOnly: true }).map((t) => t.name)).not.toContain("approve_cash_review");
  });
  it("searches name, title, description and param names, case-insensitively", () => {
    expect(filterTools(TOOLS, { query: "FARE", kind: "all", mineOnly: false }).map((t) => t.name)).toEqual(["list_pricing_zones"]);
    expect(filterTools(TOOLS, { query: "phone", kind: "all", mineOnly: false }).map((t) => t.name)).toEqual(["find_users"]);
    expect(filterTools(TOOLS, { query: "  ", kind: "all", mineOnly: false })).toHaveLength(3);
  });
});

describe("groupTools", () => {
  it("follows the server order, drops empty groups, puts unknown groups last", () => {
    const g = groupTools([...TOOLS, tool({ name: "new_one", group: "brand_new" })], ["pricing", "core", "pos", "finance_actions"]);
    expect(g.map((x) => x.group)).toEqual(["pricing", "core", "finance_actions", "brand_new"]);
  });
});

describe("audit call mode", () => {
  const writes = new Set(["approve_cash_review"]);
  it("labels reads, dry runs and applied writes", () => {
    expect(callMode({ tool: "find_users", reason: null, confirmed: false, ok: true }, writes)).toBe("read");
    expect(callMode({ tool: "approve_cash_review", reason: "ok", confirmed: false, ok: true }, writes)).toBe("dry_run");
    expect(callMode({ tool: "approve_cash_review", reason: "ok", confirmed: true, ok: true }, writes)).toBe("applied");
  });
  it("a failed confirm is not 'applied'", () => {
    expect(callMode({ tool: "approve_cash_review", reason: "ok", confirmed: true, ok: false }, writes)).toBe("dry_run");
  });
  it("falls back to the args when the catalog is unavailable", () => {
    expect(callMode({ tool: "some_write", reason: "why", confirmed: true, ok: true }, new Set())).toBe("applied");
  });
  it("reads reason/confirm out of the args JSON", () => {
    expect(auditArgsMeta({ reason: "fix", confirm: true })).toEqual({ reason: "fix", confirmed: true });
    expect(auditArgsMeta({ reason: "  ", confirm: "true" })).toEqual({ reason: null, confirmed: false });
    expect(auditArgsMeta(null)).toEqual({ reason: null, confirmed: false });
    expect(auditArgsMeta(["x"])).toEqual({ reason: null, confirmed: false });
  });
});
