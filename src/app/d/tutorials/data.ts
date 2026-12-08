// Server-side loader for /tutorials: everything goes through blink-server
// (/app-preferences/admin/tutorials); the dashboard never reads the table itself.
import { blinkApi } from "@/lib/blink-api";
import type { StaffRole } from "@/lib/auth/access";
import { pickVideos, toTutorialRow, type TutorialRow } from "@/features/tutorials";

export const TUTORIAL_STAFF: readonly StaffRole[] = ["super_admin", "ops_admin"];
export const TUTORIALS_PATH = "/app-preferences/admin/tutorials";

export type TutorialList = { rows: TutorialRow[]; pending: boolean; error?: string };

export async function loadTutorials(): Promise<TutorialList> {
  const res = await blinkApi<unknown>(TUTORIALS_PATH, { roles: TUTORIAL_STAFF });
  if (res.ok) return { rows: pickVideos(res.data).map(toTutorialRow), pending: false };
  const pending = res.status === 404 || res.status === 503 || res.code === "migration_pending";
  return { rows: [], pending, error: pending ? undefined : res.error };
}
