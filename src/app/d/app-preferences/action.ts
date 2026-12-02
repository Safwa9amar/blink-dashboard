"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requirePathAccess } from "@/lib/auth/staff";
import { blinkApi, type BlinkApiResult } from "@/lib/blink-api";
import { blinkApiErrorMessage } from "@/lib/blink-api-errors";
import { APP_LANGS, type ActionResult, type AppLang, type Problem, type ProblemEntry, type Release, type TranslationQuery, type TranslationRow, type TranslationsPayload } from "@/features/app-preferences";
import { getTranslationRows } from "./data";
import { APP_PREFERENCES_ROLES } from "./roles";

// App text goes through blink-server (`/app-preferences/admin/*`), which validates placeholders, keeps the
// working set and the numbered releases. Every action re-checks super_admin (no pathname to gate on here).
const NS = "appPreferences";
const SECTION = "/app-preferences";

const isLang = (v: unknown): v is AppLang => typeof v === "string" && (APP_LANGS as readonly string[]).includes(v);
const KEY_RE = /^[\w.\-:]{1,200}$/;

type Body = { code?: unknown; row?: unknown; problem?: unknown; problems?: unknown } | null | undefined;

async function fail(res: Extract<BlinkApiResult<unknown>, { ok: false }>, staleKey: "stale" | "stale_publish" = "stale"): Promise<Extract<ActionResult, { ok: false }>> {
  const body = res.body as Body;
  const code = res.code ?? (typeof body?.code === "string" ? body.code : undefined);
  const t = await getTranslations(`${NS}.errors`);
  if (res.status === 409 && code === "stale") {
    const row = body?.row && typeof body.row === "object" ? (body.row as TranslationRow) : undefined;
    return { ok: false, status: 409, code: "stale", error: t(staleKey), ...(row ? { row } : {}) };
  }
  if (res.status === 422 && code === "invalid") {
    const problem = body?.problem && typeof body.problem === "object" ? (body.problem as Problem) : undefined;
    const problems = Array.isArray(body?.problems) ? (body.problems as ProblemEntry[]) : undefined;
    return { ok: false, status: 422, code: "invalid", error: t("rejected"), ...(problem ? { problem } : {}), ...(problems ? { problems } : {}) };
  }
  if (res.status === 400 && code === "nothing_to_publish") {
    return { ok: false, status: 400, code, error: t("nothing_to_publish") };
  }
  return { ok: false, status: res.status, ...(code ? { code } : {}), error: await blinkApiErrorMessage(NS, res) };
}

async function badInput(): Promise<Extract<ActionResult, { ok: false }>> {
  return { ok: false, status: 400, error: await blinkApiErrorMessage(NS, { status: 400, error: "Bad input" }) };
}

const done = () => revalidatePath("/d/app-preferences", "layout");

/** One page of the Translations list (the loader gates on the section). */
export async function loadTranslations(q: TranslationQuery): Promise<{ data: TranslationsPayload; error?: string }> {
  return getTranslationRows(q);
}

export async function saveText(key: string, lang: AppLang, value: string, expectedUpdatedAt: string | null): Promise<ActionResult<TranslationRow>> {
  await requirePathAccess(SECTION); // redirects when signed out or not super_admin
  if (!KEY_RE.test(key) || !isLang(lang) || typeof value !== "string") return badInput();
  const res = await blinkApi<{ row: TranslationRow }>("/app-preferences/admin/translations", {
    method: "PUT",
    body: { key, lang, value, expected_updated_at: expectedUpdatedAt },
    roles: APP_PREFERENCES_ROLES,
  });
  if (!res.ok) return fail(res);
  done();
  return { ok: true, data: res.data.row };
}

export async function resetText(key: string, lang: AppLang, expectedUpdatedAt: string): Promise<ActionResult<TranslationRow>> {
  await requirePathAccess(SECTION); // redirects when signed out or not super_admin
  if (!KEY_RE.test(key) || !isLang(lang) || !expectedUpdatedAt) return badInput();
  const res = await blinkApi<{ row: TranslationRow }>("/app-preferences/admin/translations", {
    method: "DELETE",
    body: { key, lang, expected_updated_at: expectedUpdatedAt },
    roles: APP_PREFERENCES_ROLES,
  });
  if (!res.ok) return fail(res);
  done();
  return { ok: true, data: res.data.row };
}

export async function publishChanges(expectedVersion: number, note: string | null): Promise<ActionResult<Release>> {
  await requirePathAccess(SECTION); // redirects when signed out or not super_admin
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) return badInput();
  const res = await blinkApi<{ release: Release }>("/app-preferences/admin/publish", {
    method: "POST",
    body: { expected_version: expectedVersion, note: note?.trim() ? note.trim() : null },
    roles: APP_PREFERENCES_ROLES,
  });
  if (!res.ok) {
    if (res.status === 409) done(); // refresh the lists behind the message
    return fail(res, "stale_publish");
  }
  done();
  return { ok: true, data: res.data.release };
}

export async function restoreRelease(version: number, expectedVersion: number): Promise<ActionResult<Release>> {
  await requirePathAccess(SECTION); // redirects when signed out or not super_admin
  if (!Number.isInteger(version) || version < 1 || !Number.isInteger(expectedVersion) || expectedVersion < 0) return badInput();
  const res = await blinkApi<{ release: Release }>(`/app-preferences/admin/releases/${version}/restore`, {
    method: "POST",
    body: { expected_version: expectedVersion },
    roles: APP_PREFERENCES_ROLES,
  });
  if (!res.ok) {
    if (res.status === 409) done();
    return fail(res, "stale_publish");
  }
  done();
  return { ok: true, data: res.data.release };
}
