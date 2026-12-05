// Pure, client-safe helpers + types for the staff MCP access-token tab.

export const MCP_ENDPOINT = "https://blink-server-q4ey.onrender.com/mcp";
export const MCP_ENDPOINT_SPARE = "https://blink-server-spare.onrender.com/mcp";
export const TOKEN_PREFIX = "blk_mcp_";
export const PREFIX_DISPLAY_LEN = 12;
export const MAX_ACTIVE_TOKENS = 10;
export const NAME_MAX = 60;
export const EXPIRY_OPTIONS = [30, 90, 365, null] as const;
export type ExpiryDays = (typeof EXPIRY_OPTIONS)[number];

export type McpTokenStatus = "active" | "expired" | "revoked";

export interface McpTokenRow {
  id: string;
  user_id: string;
  name: string;
  token_prefix: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  owner_name: string | null;
  owner_email: string | null;
}

export interface McpAuditRow {
  id: number;
  tool: string;
  ok: boolean;
  error: string | null;
  row_count: number | null;
  duration_ms: number | null;
  created_at: string;
  token_name: string | null;
  owner_name: string | null;
  /** The call's `reason` argument (write tools). */
  reason: string | null;
  /** `confirm: true` was passed — an applied write (when it also succeeded). */
  confirmed: boolean;
}

export interface McpListResult<T> {
  data: T | null;
  error: string | null;
  /** True when the staff_mcp_* tables don't exist yet (migration pending). */
  migrationPending?: boolean;
}

export function isExpiryDays(v: unknown): v is ExpiryDays {
  return v === null || v === 30 || v === 90 || v === 365;
}

/** ISO expiry timestamp `days` after `now`, or null for "never". */
export function computeExpiry(days: ExpiryDays, now: Date = new Date()): string | null {
  if (days === null) return null;
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}

export function deriveStatus(
  t: { revoked_at: string | null; expires_at: string | null },
  now: Date = new Date()
): McpTokenStatus {
  if (t.revoked_at) return "revoked";
  if (t.expires_at && new Date(t.expires_at).getTime() <= now.getTime()) return "expired";
  return "active";
}

/** Postgres undefined_table / PostgREST schema-cache miss → migration not applied. */
export function isMissingTable(err: { code?: string } | null | undefined): boolean {
  return err?.code === "42P01" || err?.code === "PGRST205";
}

// ── Tool catalog (GET /assistant/mcp-tools on blink-server) ─────────────────

export const MCP_TOOL_GROUPS = [
  "core",
  "field_ops",
  "finance",
  "commerce",
  "platform",
  "pos",
  "finance_actions",
  "catalog_actions",
  "people_actions",
  "pricing",
  "platform_admin",
] as const;
export type McpToolGroup = (typeof MCP_TOOL_GROUPS)[number];

export interface McpToolParam {
  name: string;
  required: boolean;
  type: string;
  description: string | null;
  enum?: (string | number)[];
}

export interface McpTool {
  name: string;
  title: string;
  description: string;
  group: string;
  /** null = every staff role (super_admin can always use every tool). */
  roles: string[] | null;
  write: { destructive: boolean; idempotent: boolean } | null;
  params: McpToolParam[];
  /** Whether the signed-in staff member's role may call it. */
  allowed: boolean;
}

export interface McpCatalog {
  groups: string[];
  writes_enabled: boolean;
  tools: McpTool[];
}

export type McpToolKind = "all" | "read" | "write";

/** Search (name, title, description, param names) + read/write + "only mine" filter. */
export function filterTools(
  tools: McpTool[],
  { query, kind, mineOnly }: { query: string; kind: McpToolKind; mineOnly: boolean }
): McpTool[] {
  const q = query.trim().toLowerCase();
  return tools.filter((t) => {
    if (mineOnly && !t.allowed) return false;
    if (kind === "read" && t.write) return false;
    if (kind === "write" && !t.write) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.params.some((p) => p.name.toLowerCase().includes(q))
    );
  });
}

/** Tools bucketed by group, in the server's group order; unknown groups go last; empty groups dropped. */
export function groupTools(tools: McpTool[], order: readonly string[]): { group: string; tools: McpTool[] }[] {
  const buckets = new Map<string, McpTool[]>();
  for (const t of tools) buckets.set(t.group, [...(buckets.get(t.group) ?? []), t]);
  const keys = [...order.filter((g) => buckets.has(g)), ...[...buckets.keys()].filter((g) => !order.includes(g))];
  return keys.map((group) => ({ group, tools: buckets.get(group)! }));
}

export type McpCallMode = "read" | "dry_run" | "applied";

/** How an audited call should be labelled: a read, a write dry run, or an applied write. */
export function callMode(row: Pick<McpAuditRow, "tool" | "reason" | "confirmed" | "ok">, writeTools: ReadonlySet<string>): McpCallMode {
  const isWrite = writeTools.has(row.tool) || row.reason !== null || row.confirmed;
  if (!isWrite) return "read";
  return row.confirmed && row.ok ? "applied" : "dry_run";
}

/** Pull reason/confirm out of an audit row's (truncated) args JSON. */
export function auditArgsMeta(args: unknown): { reason: string | null; confirmed: boolean } {
  const a = args && typeof args === "object" && !Array.isArray(args) ? (args as Record<string, unknown>) : {};
  return {
    reason: typeof a.reason === "string" && a.reason.trim() ? a.reason : null,
    confirmed: a.confirm === true,
  };
}
