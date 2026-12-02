// Server-side loader for Blink POS. Service-role RPC; a missing function (migration not
// applied yet) is reported as migrationPending, not thrown.
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingFunction } from "@/features/analytics";
import { toPosOverview, type PosOverview } from "@/features/pos";

export async function loadPos(days = 7): Promise<{ data: PosOverview | null; migrationPending: boolean; error?: string }> {
  try {
    const supabase = await createAdminClient();
    const { data, error } = await supabase.rpc("pos_overview", { p_days: days });
    if (error) {
      const missing = isMissingFunction(error);
      return { data: null, migrationPending: missing, error: missing ? undefined : error.message };
    }
    return { data: toPosOverview(data), migrationPending: false };
  } catch (e) {
    return { data: null, migrationPending: false, error: e instanceof Error ? e.message : "Unknown error" };
  }
}
