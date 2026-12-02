"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ListPage<R> {
  rows: R[];
  total: number;
  migrationPending?: boolean;
  error: string | null;
}

/**
 * Server-searched list with infinite scroll. `filtersKey` identifies the filters: when it
 * changes the first page is fetched again (the page's own first load is `initial`). A stale
 * response (filters changed meanwhile) is dropped.
 */
export function useInfiniteList<R extends { id: string }>({
  initial,
  filtersKey,
  pageSize,
  fetchPage,
  sentinel,
}: {
  initial: ListPage<R>;
  filtersKey: string;
  pageSize: number;
  fetchPage: (offset: number) => Promise<ListPage<R>>;
  /** The element under the list (set with a callback ref); the next page loads when it nears the viewport. */
  sentinel: HTMLDivElement | null;
}) {
  const [rows, setRows] = useState(initial.rows);
  const [total, setTotal] = useState(initial.total);
  const [pending, setPending] = useState(!!initial.migrationPending);
  const [error, setError] = useState<string | null>(initial.error);
  const [loading, setLoading] = useState<"first" | "more" | null>(null);
  const req = useRef(0);
  const busy = useRef(false);
  const fetchRef = useRef(fetchPage);
  const firstKey = useRef<string | null>(filtersKey);
  const rowsLen = useRef(rows.length);
  useEffect(() => {
    fetchRef.current = fetchPage;
    rowsLen.current = rows.length;
  });

  const loadFirst = useCallback(() => {
    const id = ++req.current;
    busy.current = true;
    setLoading("first");
    setError(null);
    void fetchRef.current(0).then((res) => {
      if (id !== req.current) return;
      busy.current = false;
      setLoading(null);
      setRows(res.rows);
      setTotal(res.total);
      setPending(!!res.migrationPending);
      setError(res.error);
    });
  }, []);

  useEffect(() => {
    if (firstKey.current === filtersKey) return; // the server already rendered this page
    firstKey.current = null;
    loadFirst();
  }, [filtersKey, loadFirst]);

  const loadMore = useCallback(() => {
    if (busy.current) return;
    const id = req.current;
    busy.current = true;
    setLoading("more");
    void fetchRef.current(rowsLen.current).then((res) => {
      if (id !== req.current) return;
      busy.current = false;
      setLoading(null);
      if (res.error) return setError(res.error);
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.rows.filter((r) => !seen.has(r.id))];
      });
      setTotal(res.total);
    });
  }, []);

  const done = rows.length >= total || rows.length < pageSize;
  useEffect(() => {
    const el = sentinel;
    if (!el || error || done || loading === "first") return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMore(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [sentinel, loadMore, error, done, loading, rows.length]);

  return { rows, setRows, total, setTotal, migrationPending: pending, error, loading, done, reload: loadFirst };
}

/** The value after `ms` of quiet (search boxes). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Mirrors the filters into the address bar without a navigation (shareable, survives reload). */
export function useUrlQuery(query: string) {
  useEffect(() => {
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url);
  }, [query]);
}

/** Saves text as a file in the browser. */
export function downloadText(filename: string, text: string, mime = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
