"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, DashIcon, EmptyState, FilterPills, SearchBox, Skeleton, fInput } from "@/components/ui";
import { loadTranslations } from "@/app/d/app-preferences/action";
import { TRANSLATION_STATUSES, type TranslationRow, type TranslationsPayload, type TranslationStatus } from "../types";
import { ALL_PAGES, PAGE_SIZES, listStateToQuery, pageCount, toQuery, type ListState } from "../pages";
import { PageJump } from "./page-jump";
import { RowEditor } from "./row-editor";
import { TranslationCard, TranslationCardSkeletons } from "./translation-card";

const DEBOUNCE_MS = 300;

type Loading = "first" | "more" | "before" | null;

/** Search, filters and an endless list. Filters live here and in the URL (replaceState), so typing never
 *  waits for a page render; rows come from a server action, one page at a time (same pattern as /library). */
export function TranslationsView({ initial, data, error: initialError }: { initial: ListState; data: TranslationsPayload; error?: string }) {
  const t = useTranslations("appPreferences");
  const [state, setState] = useState(initial);
  const [text, setText] = useState(initial.search);
  const [rows, setRows] = useState(data.rows);
  const [info, setInfo] = useState(data);
  // Loaded pages are always consecutive: first..last.
  const [first, setFirst] = useState(initial.pages.from);
  const [last, setLast] = useState(initial.pages.from);
  const [loading, setLoading] = useState<Loading>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [openRow, setOpenRow] = useState<TranslationRow | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sentinel = useRef<HTMLDivElement>(null);
  // Bumped for every new query so answers to an outdated one are ignored.
  const reqId = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(false);

  const query = listStateToQuery(state);
  const typing = text.trim() !== state.search;

  const patch = (p: Partial<ListState>) => setState((s) => ({ ...s, pages: ALL_PAGES, ...p }));

  useEffect(() => {
    if (!typing) return;
    const h = setTimeout(() => setState((s) => ({ ...s, search: text.trim(), pages: ALL_PAGES })), DEBOUNCE_MS);
    return () => clearTimeout(h);
  }, [text, typing]);

  // A new query: sync the URL and start again. The first render already has its page from the server.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
    const id = ++reqId.current;
    const from = state.pages.from;
    busy.current = true;
    setLoading("first");
    setError(null);
    loadTranslations(toQuery(state, from))
      .then((res) => {
        if (id !== reqId.current) return;
        busy.current = false;
        setLoading(null);
        setFirst(from);
        setLast(from);
        setInfo(res.data);
        setRows(res.data.rows);
        setError(res.error ?? null);
      })
      .catch(() => {
        if (id !== reqId.current) return;
        busy.current = false;
        setLoading(null);
        setRows([]);
        setError(t("errors.network"));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, attempt]);

  const total = info.pagination.total;
  const pages = pageCount(total, state.limit);
  const end = Math.min(state.pages.to ?? pages, pages);
  const hasMore = !error && rows.length > 0 && last < end;
  const hasBefore = !error && rows.length > 0 && first > 1 && state.pages.to === null;

  const loadPage = useCallback(
    (page: number, where: "more" | "before") => {
      if (busy.current) return;
      busy.current = true;
      const id = reqId.current;
      setLoading(where);
      setError(null);
      const finish = (message: string | null) => {
        busy.current = false;
        setLoading(null);
        setError(message);
      };
      loadTranslations(toQuery(state, page))
        .then((res) => {
          if (id !== reqId.current) return;
          if (res.error) return finish(res.error);
          finish(null);
          setInfo(res.data);
          // De-dupe by key in case an edit moved a row between pages.
          setRows((old) => {
            const seen = new Set(old.map((r) => r.key));
            const fresh = res.data.rows.filter((r) => !seen.has(r.key));
            return where === "more" ? [...old, ...fresh] : [...fresh, ...old];
          });
          if (where === "more") setLast(page);
          else setFirst(page);
        })
        .catch(() => {
          if (id === reqId.current) finish(t("errors.network"));
        });
    },
    [state, t],
  );

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadPage(last + 1, "more"), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, last, loadPage]);

  const onRow = (r: TranslationRow) => {
    setRows((old) => old.map((x) => (x.key === r.key ? r : x)));
    setOpenRow(r);
  };
  const clear = () => {
    setText("");
    patch({ search: "", section: "", status: "all" });
  };

  const statusOptions: [TranslationStatus, string][] = TRANSLATION_STATUSES.map((s) => [s, t(`status.${s}`)]);
  const filtered = !!(state.search || state.section || state.status !== "all");
  const fresh = loading === "first" || typing;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchBox placeholder={t("translations.search_placeholder")} value={text} onChange={setText} />
        <select
          aria-label={t("translations.section")}
          className={`${fInput} !w-auto min-w-[180px]`}
          value={state.section}
          onChange={(e) => patch({ section: e.target.value })}
        >
          <option value="">{t("translations.all_sections")}</option>
          {info.sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label={t("translations.per_page")}
          className={`${fInput} !w-auto`}
          value={state.limit}
          onChange={(e) => patch({ limit: Number(e.target.value) })}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {t("translations.per_page_option", { count: n })}
            </option>
          ))}
        </select>
        <PageJump value={state.pages} pages={pages} onChange={(r) => setState((s) => ({ ...s, pages: r }))} />
      </div>
      <FilterPills options={statusOptions} value={state.status} onChange={(v) => patch({ status: v })} />

      <div className="mb-3 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-subtext tabular-nums" aria-live="polite">
        {fresh ? (
          <>
            <Skeleton className="h-4 w-40" />
            <span className="sr-only">{t("translations.loading")}</span>
          </>
        ) : !error && total > 0 ? (
          <>
            <span>{t("translations.count", { count: total })}</span>
            {pages > 1 && <span>{first === last ? t("common.page_of", { page: first, pages }) : t("translations.pages_shown", { from: first, to: last, pages })}</span>}
            {(state.pages.from > 1 || state.pages.to !== null) && (
              <button type="button" className="text-primary hover:underline cursor-pointer" onClick={() => patch({})}>
                {t("translations.show_all_pages")}
              </button>
            )}
          </>
        ) : null}
      </div>
      {!fresh && info.fuzzy && rows.length > 0 && (
        <p className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-text">{t("translations.fuzzy", { query: state.search })}</p>
      )}

      {fresh ? (
        <TranslationCardSkeletons count={8} />
      ) : rows.length === 0 && error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            {t("translations.retry")}
          </Button>
        </div>
      ) : rows.length === 0 && total > 0 ? (
        // A page past the end (an old link, or fewer results than before).
        <EmptyState
          icon={<DashIcon name="doc" className="w-10 h-10" />}
          title={t("translations.pages_too_high", { pages })}
          actionLabel={t("translations.show_all_pages")}
          onAction={() => patch({})}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<DashIcon name="doc" className="w-10 h-10" />}
          title={filtered ? t("translations.empty_filtered_title") : t("translations.empty_title")}
          description={filtered ? t("translations.empty_filtered_body") : t("translations.empty_body")}
          actionLabel={filtered ? t("translations.clear_filters") : undefined}
          onAction={filtered ? clear : undefined}
        />
      ) : (
        <>
          {loading === "before" ? (
            <div className="mb-2">
              <TranslationCardSkeletons count={2} />
            </div>
          ) : (
            hasBefore && (
              <div className="mb-2 flex justify-center">
                <Button size="sm" variant="secondary" disabled={!!loading} onClick={() => loadPage(first - 1, "before")}>
                  {t("translations.load_before", { page: first - 1 })}
                </Button>
              </div>
            )
          )}
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.key}>
                <TranslationCard row={row} onOpen={() => setOpenRow(row)} />
              </li>
            ))}
          </ul>
          {loading === "more" && (
            <div className="mt-2">
              <TranslationCardSkeletons count={3} />
            </div>
          )}
          {error && (
            <div role="alert" className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[13px] text-danger">
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={() => setError(null)}>
                {t("translations.retry")}
              </Button>
            </div>
          )}
          {hasMore && <div ref={sentinel} className="h-8" aria-hidden />}
          {!hasMore && !error && !loading && <p className="mt-4 text-center text-[13px] text-subtext">{t("translations.end")}</p>}
        </>
      )}

      {openRow && <RowEditor row={openRow} onRow={onRow} onClose={() => setOpenRow(null)} />}
    </div>
  );
}
