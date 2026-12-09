// Server-side loader for POS usage: blink-server GET /admin/pos-usage, signed with the operator's token.
import { rolesWithAccess } from "@/lib/auth/access";
import { blinkApi } from "@/lib/blink-api";
import type { PosUsageReport, UsageLoad, UsageQuery } from "@/features/pos-usage";

const fetchReport = (q: { from: string; to: string; storeId?: string }) => {
  const p = new URLSearchParams({ from: q.from, to: q.to });
  if (q.storeId) p.set("store_id", q.storeId);
  return blinkApi<PosUsageReport>(`/admin/pos-usage?${p}`, { roles: rolesWithAccess("/pos-usage") });
};

export async function loadPosUsage(q: UsageQuery): Promise<UsageLoad> {
  const [main, all] = await Promise.all([fetchReport(q), q.storeId ? fetchReport({ from: q.from, to: q.to }) : null]);
  if (!main.ok) return { report: null, storeOptions: [], error: main.error };
  const source = all && all.ok ? all.data : main.data;
  const storeOptions = source.stores.map((s) => ({ id: s.store_id, name: s.name }));
  return { report: main.data, storeOptions };
}
