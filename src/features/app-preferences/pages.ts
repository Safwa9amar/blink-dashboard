// Pure helpers for the Translations list: the URL, and "go to page 12" / "pages 10-15".
import { TRANSLATION_STATUSES, type TranslationQuery, type TranslationStatus } from "./types";

export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 50;

/** `to` null = keep loading to the end. */
export type PageRange = { from: number; to: number | null };
export const ALL_PAGES: PageRange = { from: 1, to: null };

const westernDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** "12" = from page 12 on, "10-15" = only those pages, "" = everything. null = not understood. */
export function parsePages(input: string): PageRange | null {
  const s = westernDigits(input).trim();
  if (!s) return ALL_PAGES;
  const m = /^(\d{1,6})(?:\s*(?:-|–|—|\.\.|:|to|à|إلى)\s*(\d{1,6}))?$/i.exec(s);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] === undefined ? null : Number(m[2]);
  if (a < 1 || b === 0) return null;
  if (b === null) return { from: a, to: null };
  return { from: Math.min(a, b), to: Math.max(a, b) };
}

export function formatPages(r: PageRange): string {
  if (r.to !== null) return r.to === r.from ? `${r.from}-${r.from}` : `${r.from}-${r.to}`;
  return r.from > 1 ? String(r.from) : "";
}

export const pageCount = (total: number, limit: number) => Math.max(1, Math.ceil(total / limit));

export type ListState = { search: string; section: string; status: TranslationStatus; limit: number; pages: PageRange };

type Params = Record<string, string | string[] | undefined>;

export function parseListState(p: Params): ListState {
  const one = (k: string) => {
    const v = p[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const limit = Number(one("per"));
  return {
    search: one("search").trim(),
    section: one("section"),
    status: TRANSLATION_STATUSES.find((s) => s === one("status")) ?? "all",
    limit: (PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_PAGE_SIZE,
    pages: parsePages(one("pages")) ?? ALL_PAGES,
  };
}

/** Query string without "?"; defaults are left out. */
export function listStateToQuery(s: ListState): string {
  const q = new URLSearchParams();
  if (s.search) q.set("search", s.search);
  if (s.section) q.set("section", s.section);
  if (s.status !== "all") q.set("status", s.status);
  if (s.limit !== DEFAULT_PAGE_SIZE) q.set("per", String(s.limit));
  const pages = formatPages(s.pages);
  if (pages) q.set("pages", pages);
  return q.toString();
}

export const toQuery = (s: ListState, page: number): TranslationQuery => ({
  search: s.search || undefined,
  section: s.section || undefined,
  status: s.status,
  page,
  limit: s.limit,
});
