// Server-side loaders for the analytics pages. Service-role RPC calls; never import from a
// client component. A missing function (migration not applied yet) is reported, not thrown.
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingFunction, type Loaded } from "@/features/analytics";

export async function callRpc<T>(
  fn: string,
  args: Record<string, unknown>,
  shape: (raw: unknown) => T
): Promise<Loaded<T>> {
  try {
    const supabase = await createAdminClient();
    const { data, error } = await supabase.rpc(fn, args);
    if (error) {
      return { data: null, migrationPending: isMissingFunction(error), error: isMissingFunction(error) ? undefined : error.message };
    }
    return { data: shape(data), migrationPending: false };
  } catch (e) {
    return { data: null, migrationPending: false, error: e instanceof Error ? e.message : "Unknown error" };
  }
}
