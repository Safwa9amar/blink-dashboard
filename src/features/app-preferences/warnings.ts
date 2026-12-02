import { APP_LANGS, type AppLang, type TranslationRow } from "./types";
import { isTooLong } from "./placeholders";

export type TextWarning = "too_long" | "others_edited" | "built_in_changed";

/**
 * Non-blocking warnings for one language of a row. `value` is what is in the field right now.
 * `others_edited`: another language has a draft while this one has none (and is still the built-in text).
 */
export function warningsFor(row: TranslationRow, lang: AppLang, value: string): TextWarning[] {
  const cell = row.langs[lang];
  if (cell.built_in === null) return [];
  const out: TextWarning[] = [];
  if (isTooLong(cell.built_in, value)) out.push("too_long");
  const othersEdited = APP_LANGS.some((l) => l !== lang && row.langs[l].draft !== null);
  if (othersEdited && cell.draft === null && value === cell.built_in) out.push("others_edited");
  if (cell.built_in_changed) out.push("built_in_changed");
  return out;
}

/** Row-level flags for the list badges. */
export function rowFlags(row: TranslationRow) {
  const cells = APP_LANGS.map((l) => row.langs[l]);
  return {
    unpublished: cells.some((c) => c.unpublished),
    builtInChanged: cells.some((c) => c.built_in_changed),
    removed: row.removed,
  };
}
