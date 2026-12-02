import { cache } from "react";
import { requirePathAccess } from "@/lib/auth/staff";
import { blinkApi } from "@/lib/blink-api";
import { blinkApiErrorMessage } from "@/lib/blink-api-errors";
import { DEFAULT_PAGE_SIZE } from "@/features/app-preferences/pages";
import type { ChangesPayload, ReleasesPayload, TranslationQuery, TranslationsPayload } from "@/features/app-preferences";
import { APP_PREFERENCES_ROLES } from "./roles";

// Server loaders for the /app-preferences routes. Every loader gates on the section first
// (super_admin only: ROLE_ACCESS has no entry for it, so only "*" gets through).
const SECTION = "/app-preferences";
const NS = "appPreferences";

type Loaded<T> = { data: T; error?: string };

export const RELEASES_PAGE_SIZE = 20;

const EMPTY_PAGINATION = (limit: number) => ({ page: 1, limit, total: 0 });

export async function getTranslationRows(q: TranslationQuery): Promise<Loaded<TranslationsPayload>> {
  await requirePathAccess(SECTION);
  const limit = q.limit && q.limit > 0 ? Math.min(q.limit, 200) : DEFAULT_PAGE_SIZE;
  const qs = new URLSearchParams({ limit: String(limit), page: String(q.page && q.page > 0 ? q.page : 1) });
  if (q.search) qs.set("search", q.search);
  if (q.section) qs.set("section", q.section);
  if (q.status && q.status !== "all") qs.set("status", q.status);
  const res = await blinkApi<TranslationsPayload>(`/app-preferences/admin/translations?${qs}`, { roles: APP_PREFERENCES_ROLES });
  if (!res.ok) {
    return {
      data: { rows: [], sections: [], live_version: 0, unpublished_count: 0, pagination: EMPTY_PAGINATION(limit) },
      error: await blinkApiErrorMessage(NS, res),
    };
  }
  return { data: res.data };
}

/** Cached per request: the layout (tab count) and the Publish page share one call. */
export const getChanges = cache(async (): Promise<Loaded<ChangesPayload>> => {
  await requirePathAccess(SECTION);
  const res = await blinkApi<ChangesPayload>("/app-preferences/admin/changes", { roles: APP_PREFERENCES_ROLES });
  if (!res.ok) return { data: { live_version: 0, changes: [] }, error: await blinkApiErrorMessage(NS, res) };
  return { data: res.data };
});

export async function getReleases(page: number): Promise<Loaded<ReleasesPayload>> {
  await requirePathAccess(SECTION);
  const qs = new URLSearchParams({ limit: String(RELEASES_PAGE_SIZE), page: String(page > 0 ? page : 1) });
  const res = await blinkApi<ReleasesPayload>(`/app-preferences/admin/releases?${qs}`, { roles: APP_PREFERENCES_ROLES });
  if (!res.ok) {
    return {
      data: { releases: [], live_version: 0, pagination: EMPTY_PAGINATION(RELEASES_PAGE_SIZE) },
      error: await blinkApiErrorMessage(NS, res),
    };
  }
  return { data: res.data };
}
