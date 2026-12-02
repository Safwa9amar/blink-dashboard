// Server-side loaders for /referrals. Everything goes through blink-server
// (/referrals/admin*, commerce_admin). Server components only.
import { blinkApi } from "@/lib/blink-api";
import type { StaffRole } from "@/lib/auth/access";
import {
  DEFAULT_SETTINGS,
  EMPTY_SUMMARY,
  PAGE_SIZE,
  isReferralsPending,
  serverQuery,
  toReferralRow,
  toSettings,
  toSummary,
  type ReferralFilters,
  type ReferralRow,
  type ReferralSettings,
  type ReferralSummary,
} from "@/features/referrals";

export const REFERRAL_ROLES: readonly StaffRole[] = ["super_admin", "commerce_admin"];

export interface ReferralsData {
  rows: ReferralRow[];
  summary: ReferralSummary;
  total: number;
  settings: ReferralSettings | null;
  pending: boolean;
  error?: string;
  settingsError?: string;
}

export async function loadReferrals(f: ReferralFilters): Promise<ReferralsData> {
  const [list, settings] = await Promise.all([
    blinkApi<Record<string, unknown>>(`/referrals/admin?${serverQuery(f)}`, { roles: REFERRAL_ROLES }),
    blinkApi<Record<string, unknown>>("/referrals/admin/settings", { roles: REFERRAL_ROLES }),
  ]);

  const pending =
    (!list.ok && isReferralsPending(list.status, list.error)) || (!settings.ok && isReferralsPending(settings.status, settings.error));

  const rows = list.ok && Array.isArray(list.data?.referrals) ? (list.data.referrals as Record<string, unknown>[]).map(toReferralRow) : [];
  const summary = list.ok ? toSummary(list.data?.summary) : EMPTY_SUMMARY;
  const pg = (list.ok ? list.data?.pagination : null) as Record<string, unknown> | null;
  const total = Number(pg?.total ?? pg?.total_count ?? summary.total) || 0;

  return {
    rows,
    summary,
    total,
    settings: settings.ok ? toSettings(settings.data?.settings ?? settings.data) : pending ? DEFAULT_SETTINGS : null,
    pending,
    error: !list.ok && !pending ? list.error : undefined,
    settingsError: !settings.ok && !pending ? settings.error : undefined,
  };
}

export { PAGE_SIZE };
