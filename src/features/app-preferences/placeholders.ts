// Pure helpers for {{placeholder}} handling and the length warning. The server validates the same
// rules on save and on publish; these only give the person an early, readable answer.

const PLACEHOLDER_RE = /\{\{\s*-?\s*([^,}\s]+)[^}]*\}\}/g;

/** Unique placeholder names in a text, in order of first use: "Hi {{ name }}, {{count}}" -> ["name", "count"]. */
export function extractPlaceholders(text: string): string[] {
  const seen: string[] = [];
  for (const m of text.matchAll(PLACEHOLDER_RE)) if (!seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

/** Placeholders the built-in text has and the new text lacks (`missing`), and the other way round (`extra`). */
export function comparePlaceholders(builtIn: string, value: string): { missing: string[]; extra: string[] } {
  const want = extractPlaceholders(builtIn);
  const have = extractPlaceholders(value);
  return { missing: want.filter((p) => !have.includes(p)), extra: have.filter((p) => !want.includes(p)) };
}

/** i18next nesting (`$t(`) is refused by the server. */
export const hasNesting = (value: string) => value.includes("$t(");

export const MAX_TEXT_LENGTH = 2000;

/** More than 130% of the built-in length (and over 12 characters): may not fit a button or a line. */
export function isTooLong(builtIn: string | null, value: string): boolean {
  if (builtIn === null) return false;
  return value.length > 12 && value.length > builtIn.length * 1.3;
}
