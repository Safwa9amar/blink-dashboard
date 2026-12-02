// Server-side loaders for /challenges. Everything goes through blink-server
// (/perks/admin/{audience}/{kind}); the dashboard never reads these tables itself.
// Server components only (blinkApi reads the session cookie).
import { blinkApi } from "@/lib/blink-api";
import type { StaffRole } from "@/lib/auth/access";
import {
  isPerksPending,
  pickList,
  toBenefitRow,
  toChallengeRow,
  type BenefitRow,
  type ChallengeRow,
  type Tab,
} from "@/features/challenges";

export const PERK_ROLES: readonly StaffRole[] = ["super_admin", "ops_admin"];

export const perkPath = (tab: Tab, id?: string) =>
  `/perks/admin/${tab.audience}/${tab.kind}${id ? `/${encodeURIComponent(id)}` : ""}`;

export type PerkList =
  | { kind: "challenges"; rows: ChallengeRow[]; pending: boolean; error?: string; nowMs: number }
  | { kind: "benefits"; rows: BenefitRow[]; pending: boolean; error?: string; nowMs: number };

export async function loadPerks(tab: Tab): Promise<PerkList> {
  const nowMs = Date.now();
  const res = await blinkApi<unknown>(perkPath(tab), { roles: PERK_ROLES });
  const failure = res.ok ? null : { pending: isPerksPending(res.status, res.error), error: res.error };
  if (tab.kind === "challenges") {
    return {
      kind: "challenges",
      rows: res.ok ? pickList(res.data, "challenges").map(toChallengeRow) : [],
      pending: failure?.pending ?? false,
      error: failure && !failure.pending ? failure.error : undefined,
      nowMs,
    };
  }
  return {
    kind: "benefits",
    rows: res.ok ? pickList(res.data, "benefits").map(toBenefitRow) : [],
    pending: failure?.pending ?? false,
    error: failure && !failure.pending ? failure.error : undefined,
    nowMs,
  };
}
