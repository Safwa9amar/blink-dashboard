// Mirrors the blink-server contract (/app-preferences/admin/*). Do not add fields the server doesn't send.
export const APP_LANGS = ["en", "ar", "fr", "ch"] as const;
export type AppLang = (typeof APP_LANGS)[number];

export type Draft = { value: string; base_value: string; updated_at: string; updated_by: string | null };

export type LangCell = {
  /** null = this language has no such key (not editable). */
  built_in: string | null;
  draft: Draft | null;
  /** Value in the live release; null = the built-in text is live. */
  live: string | null;
  unpublished: boolean;
  built_in_changed: boolean;
};

export type TranslationRow = { key: string; removed: boolean; langs: Record<AppLang, LangCell> };

export type ProblemCode = "unknown_key" | "removed_key" | "no_built_in" | "blank" | "too_long" | "nesting" | "placeholders";
export type Problem = { code: ProblemCode; missing?: string[]; extra?: string[] };

export type Change = {
  key: string;
  lang: AppLang;
  before: string;
  after: string;
  reset: boolean;
  built_in: string;
  problem: Problem | null;
};

export type Release = {
  version: number;
  note: string | null;
  restored_from: number | null;
  published_at: string;
  published_by: string | null;
  entry_count: number;
};

export type Pagination = { page: number; limit: number; total: number };

export const TRANSLATION_STATUSES = ["all", "changed", "unpublished", "built_in_changed", "missing"] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

export type TranslationsPayload = {
  rows: TranslationRow[];
  sections: string[];
  live_version: number;
  unpublished_count: number;
  /** No exact match: these are the closest texts. Absent on servers before v1.0.60. */
  fuzzy?: boolean;
  pagination: Pagination;
};
export type ChangesPayload = { live_version: number; changes: Change[] };
export type ReleasesPayload = { releases: Release[]; live_version: number; pagination: Pagination };

export type TranslationQuery = { search?: string; section?: string; status?: TranslationStatus; page?: number; limit?: number };

export type ProblemEntry = { key: string; lang: AppLang; problem: Problem };

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | {
      ok: false;
      error: string;
      status?: number;
      code?: string;
      /** 409 stale on a text: the newer row from the server. */
      row?: TranslationRow;
      /** 422 on a text save. */
      problem?: Problem;
      /** 422 on publish. */
      problems?: ProblemEntry[];
    };

export type TFn = (key: string, values?: Record<string, string | number>) => string;
