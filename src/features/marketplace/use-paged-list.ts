"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Server-paginated list with infinite scroll, shared by the Marketplace, customers,
// merchants and users lists. The first page comes from the server component; a
// filter change restarts from page 1, and a sentinel near the viewport loads the
// next one. Responses for an outdated query are ignored.

export interface PagedResult<T> {
  rows: T[];
  total: number;
  migrationPending: boolean;
  error: string | null;
}

export function useDebounced<V>(value: V, ms = 300): V {
  const [v, setV] = useState(value);
  useEffect(() => {
    const h = setTimeout(() => setV(value), ms);
    return () => clearTimeout(h);
  }, [value, ms]);
  return v;
}

export function usePagedList<F, T extends { id: string }>({
  initial,
  filters,
  fetchPage,
}: {
  initial: PagedResult<T>;
  filters: F;
  fetchPage: (filters: F, offset: number) => Promise<PagedResult<T>>;
}) {
  const [rows, setRows] = useState<T[]>(initial.rows);
  const [total, setTotal] = useState(initial.total);
  const [pending, setPending] = useState(initial.migrationPending);
  const [error, setError] = useState<string | null>(initial.error);
  const [loading, setLoading] = useState<"first" | "more" | null>(null);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const reqId = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(false);
  const key = JSON.stringify(filters);

  const reload = useCallback(() => {
    const id = ++reqId.current;
    busy.current = false;
    setLoading("first");
    setError(null);
    setRows([]);
    void fetchPage(filters, 0).then((res) => {
      if (id !== reqId.current) return;
      setLoading(null);
      setPending(res.migrationPending);
      setError(res.error);
      setRows(res.rows);
      setTotal(res.total);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fetchPage]);

  // A server refresh (a mutation revalidated the page) delivers a fresh first page.
  const seenInitial = useRef(initial);
  useEffect(() => {
    if (seenInitial.current === initial) return;
    seenInitial.current = initial;
    reqId.current++;
    busy.current = false;
    setLoading(null);
    setRows(initial.rows);
    setTotal(initial.total);
    setPending(initial.migrationPending);
    setError(initial.error);
  }, [initial]);

  // The first render already carries page 1 from the server.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    reload();
  }, [reload]);

  const loadMore = useCallback(() => {
    if (busy.current || loading || rows.length >= total) return;
    busy.current = true;
    const id = reqId.current;
    setLoading("more");
    void fetchPage(filters, rows.length).then((res) => {
      if (id !== reqId.current) return;
      busy.current = false;
      setLoading(null);
      if (res.error) {
        setError(res.error);
        return;
      }
      // De-dupe in case a concurrent change shifted the window.
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.rows.filter((r) => !seen.has(r.id))];
      });
      setTotal(res.total);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fetchPage, rows.length, total, loading]);

  useEffect(() => {
    const el = sentinel;
    if (!el || error || rows.length >= total) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && loadMore(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [sentinel, loadMore, rows.length, total, error]);

  return { rows, total, loading, error, migrationPending: pending, observe: setSentinel, setRows };
}
