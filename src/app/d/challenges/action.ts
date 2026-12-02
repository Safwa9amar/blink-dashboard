"use server";

import { revalidatePath } from "next/cache";
import { getStaffActor } from "@/lib/auth/staff";
import { blinkApi, type BlinkApiResult } from "@/lib/blink-api";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  coerceBenefitForm,
  coerceChallengeForm,
  benefitToBody,
  challengeToBody,
  pickList,
  tabFor,
  toChallengeRow,
  validateBenefitForm,
  validateChallengeForm,
  type BenefitFormValues,
  type ChallengeFormValues,
  type FieldErrors,
} from "@/features/challenges";
import { PERK_ROLES, perkPath } from "./data";

// Staff writes go through blink-server (ops_admin, super_admin implied). Errors are keys under
// `challenges.errors.*`; the client translates them. Amounts and frozen fields are enforced by
// the server; this layer only validates the shape and never sends frozen fields once joined.

const PATH = "/challenges";

type Result<T = object> = ({ error: null } & T) | { error: string; fieldErrors?: Record<string, string> };

/** blink-server failure -> an i18n error key. */
function errorKey(res: Extract<BlinkApiResult<unknown>, { ok: false }>): string {
  if (res.code === "has_participants") return "has_participants";
  if (res.status === 503 || res.code === "migration_pending") return "pending";
  if (res.status === 404) return "not_found";
  if (res.status === 403 || res.status === 401) return "forbidden";
  if (res.status === 409) return "conflict";
  if (res.status === 400) return "invalid";
  if (res.status === 0) return "network";
  return "generic";
}

function refresh() {
  revalidatePath("/d/challenges", "layout");
}

async function authorised(): Promise<boolean> {
  return !!(await getStaffActor(PATH));
}

export async function savePerk(
  slug: string,
  id: string | null,
  values: ChallengeFormValues | BenefitFormValues
): Promise<Result<{ id: string | null }>> {
  const tab = tabFor(slug);
  if (!tab) return { error: "invalid" };
  if (!(await authorised())) return { error: "forbidden" };

  let body: Record<string, unknown>;
  if (tab.kind === "challenges") {
    const v = coerceChallengeForm(values);
    let original = null;
    let joined = 0;
    if (id) {
      const list = await blinkApi<unknown>(perkPath(tab), { roles: PERK_ROLES });
      if (!list.ok) return { error: errorKey(list) };
      original = pickList(list.data, "challenges").map(toChallengeRow).find((r) => r.id === id) ?? null;
      if (!original) return { error: "not_found" };
      joined = original.joined;
    }
    const fe = validateChallengeForm(v, { audience: tab.audience, original });
    if (Object.keys(fe).length) return { error: "validation", fieldErrors: fe as FieldErrors<ChallengeFormValues> as Record<string, string> };
    body = challengeToBody(v, tab.audience, joined);
  } else {
    const v = coerceBenefitForm(values);
    const fe = validateBenefitForm(v, tab.audience);
    if (Object.keys(fe).length) return { error: "validation", fieldErrors: fe as Record<string, string> };
    body = benefitToBody(v);
  }

  const res = await blinkApi<unknown>(perkPath(tab, id ?? undefined), {
    method: id ? "PATCH" : "POST",
    body,
    roles: PERK_ROLES,
  });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  const created = (res.data as Record<string, Record<string, unknown>> | null)?.[tab.kind === "challenges" ? "challenge" : "benefit"];
  return { error: null, id: id ?? (created?.id ? String(created.id) : null) };
}

export async function setPerkActive(slug: string, id: string, active: boolean): Promise<Result> {
  const tab = tabFor(slug);
  if (!tab || !id) return { error: "invalid" };
  if (!(await authorised())) return { error: "forbidden" };
  const res = await blinkApi(perkPath(tab, id), { method: "PATCH", body: { is_active: !!active }, roles: PERK_ROLES });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  return { error: null };
}

export async function deletePerk(slug: string, id: string): Promise<Result> {
  const tab = tabFor(slug);
  if (!tab || !id) return { error: "invalid" };
  if (!(await authorised())) return { error: "forbidden" };
  const res = await blinkApi(perkPath(tab, id), { method: "DELETE", roles: PERK_ROLES });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  return { error: null };
}

// One-time signed upload URL for the public `news` bucket (same approach as promotion covers);
// the browser uploads straight to Storage so the bytes never pass through this action.
export async function createPerkUploadUrl(
  ext: string
): Promise<{ path: string | null; token: string | null; error: string | null }> {
  if (!(await authorised())) return { path: null, token: null, error: "forbidden" };
  const safeExt = (ext || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const path = `perks/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
  const supabase = await createAdminClient();
  const { data, error } = await supabase.storage.from("news").createSignedUploadUrl(path);
  if (error || !data) return { path: null, token: null, error: "upload_failed" };
  return { path: data.path, token: data.token, error: null };
}
