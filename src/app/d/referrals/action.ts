"use server";

import { revalidatePath } from "next/cache";
import { getStaffActor } from "@/lib/auth/staff";
import { blinkApi, type BlinkApiResult } from "@/lib/blink-api";
import {
  settingsToBody,
  validateReason,
  validateSettings,
  type ReferralAction,
  type SettingsFormValues,
} from "@/features/referrals";
import { REFERRAL_ROLES } from "./data";

// Errors are keys under `referrals.errors.*`; the client translates them. The server owns the
// rules (only pending / held change, completed is final, amounts are bounded); this layer
// validates the shape and the required reason before calling it.

const PATH = "/referrals";
const ACTIONS: readonly ReferralAction[] = ["hold", "release", "cancel"];

type Result = { error: null } | { error: string; fieldErrors?: Record<string, string> };

function errorKey(res: Extract<BlinkApiResult<unknown>, { ok: false }>): string {
  if (res.code === "completed" || res.code === "cancelled") return "final";
  if (res.status === 503 || res.code === "migration_pending") return "pending";
  if (res.status === 404) return "not_found";
  if (res.status === 403 || res.status === 401) return "forbidden";
  if (res.status === 409) return "conflict";
  if (res.status === 400) return "invalid";
  if (res.status === 0) return "network";
  return "generic";
}

export async function changeReferral(id: string, action: ReferralAction, reason: string): Promise<Result> {
  if (typeof id !== "string" || !id || !ACTIONS.includes(action)) return { error: "invalid" };
  if (!(await getStaffActor(PATH))) return { error: "forbidden" };
  const bad = validateReason(typeof reason === "string" ? reason : "");
  if (bad) return { error: "validation", fieldErrors: { reason: bad } };

  const res = await blinkApi(`/referrals/admin/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    body: { reason: reason.trim().slice(0, 500) },
    roles: REFERRAL_ROLES,
  });
  if (!res.ok) return { error: errorKey(res) };
  revalidatePath("/d/referrals");
  return { error: null };
}

export async function saveReferralSettings(values: SettingsFormValues): Promise<Result> {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" };
  const v: SettingsFormValues = {
    reward_amount: String(values?.reward_amount ?? ""),
    discount_amount: String(values?.discount_amount ?? ""),
    min_order: String(values?.min_order ?? ""),
    enabled: values?.enabled === true,
  };
  const fe = validateSettings(v);
  if (Object.keys(fe).length) return { error: "validation", fieldErrors: fe };

  const res = await blinkApi("/referrals/admin/settings", { method: "PUT", body: settingsToBody(v), roles: REFERRAL_ROLES });
  if (!res.ok) return { error: errorKey(res) };
  revalidatePath("/d/referrals");
  return { error: null };
}
