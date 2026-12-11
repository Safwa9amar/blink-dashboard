"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, Card, DashIcon, DataTable, EmptyState, PageHeader, type Column } from "@/components/ui";
import { fInput } from "@/components/ui/primitives";
import { relativeTime } from "@/features/overview/components/format";
import { statusVariant } from "@/features/riders";
import { WILAYA_OPTIONS, wilayaLabel } from "@/features/pricing";
import {
  BulkCancelDialog,
  DEFAULT_ORDER_FILTERS,
  ORDERS_PAGE_SIZE,
  ORDER_RANGES,
  ORDER_TYPES,
  OfferDialog,
  OrderStats,
  OrderTabs,
  PAYMENT_METHODS,
  PaymentBadge,
  bulkCancelSelection,
  canStaffAct,
  downloadText,
  minutesSince,
  orderFiltersToQuery,
  ordersToCsv,
  rowAction,
  useDebounced,
  useInfiniteList,
  useUrlQuery,
  type OrderCounts,
  type OrderFilters,
  type OrderRow,
} from "@/features/orders";
import type { OrdersPage } from "./queries";
import { exportOrdersAction, orderCountsAction, searchOrdersAction, storePhoneAction } from "./action";

interface Props {
  role: string;
  initialFilters: OrderFilters;
  initialPage: OrdersPage;
  initialCounts: OrderCounts | null;
}

export default function OrdersClient({ role, initialFilters, initialPage, initialCounts }: Props) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const locale = useLocale();
  const canAct = canStaffAct(role);

  const [filters, setFilters] = useState(initialFilters);
  const [counts, setCounts] = useState(initialCounts);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [offerFor, setOfferFor] = useState<OrderRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // The search runs on the debounced text; tabs and selects apply at once.
  const q = useDebounced(filters.q);
  const wilaya = useDebounced(filters.wilaya);
  const applied = useMemo<OrderFilters>(() => ({ ...filters, q, wilaya }), [filters, q, wilaya]);
  const key = orderFiltersToQuery(applied);
  useUrlQuery(key);

  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const list = useInfiniteList<OrderRow>({
    sentinel,
    initial: initialPage,
    filtersKey: key,
    pageSize: ORDERS_PAGE_SIZE,
    fetchPage: (offset) => searchOrdersAction(applied, offset, ORDERS_PAGE_SIZE),
  });
  const { rows, total, reload } = list;

  // A new filter set starts with an empty selection (adjusted during render, not in an effect).
  const [selectionKey, setSelectionKey] = useState(key);
  if (selectionKey !== key) {
    setSelectionKey(key);
    setSelected(new Set());
  }
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const patch = (p: Partial<OrderFilters>) => setFilters((f) => ({ ...f, ...p }));
  const refreshAll = () => {
    reload();
    void orderCountsAction().then((c) => c && setCounts(c));
  };

  const typeLabel = (v: string) => (t.has(`types.${v}` as never) ? t(`types.${v}` as never) : v);
  const statusLabel = (v: string) => (t.has(`statuses.${v}` as never) ? t(`statuses.${v}` as never) : v.replace(/_/g, " "));
  const da = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 2 })} ${tc("da")}`;
  const csvLabels = {
    headers: {
      ref: t("list.csv.ref"), type: t("type"), status: t("status"), customer: t("list.columns.customer"), phone: t("list.csv.phone"),
      store: t("store"), rider: t("list.columns.rider"), total: t("total"), created: tc("created"), wilaya: t("list.csv.wilaya"), payment: t("list.csv.payment"),
    },
    type: typeLabel,
    status: statusLabel,
    payment: (v: (typeof PAYMENT_METHODS)[number]) => t(`payment.${v}`),
  };
  const stamp = () => new Date().toISOString().slice(0, 10);

  const exportAll = async () => {
    setExporting(true);
    setNotice(null);
    const res = await exportOrdersAction(applied);
    setExporting(false);
    if (res.error) return setNotice(t("list.export_failed", { error: res.error }));
    downloadText(`orders-${stamp()}.csv`, ordersToCsv(res.rows, csvLabels));
    if (res.truncated) setNotice(t("list.export_truncated", { n: res.rows.length }));
  };
  const exportSelected = () => downloadText(`orders-selected-${stamp()}.csv`, ordersToCsv(rows.filter((r) => selected.has(r.id)), csvLabels));

  const callStore = async (row: OrderRow) => {
    setNotice(null);
    const { phone } = await storePhoneAction(row.id);
    if (phone) window.location.href = `tel:${phone}`;
    else setNotice(t("list.no_store_phone"));
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const bulk = bulkCancelSelection(rows, selected);

  const columns: Column<OrderRow>[] = [
    {
      key: "select",
      label: "",
      sortable: false,
      className: "w-10",
      header: (
        <input type="checkbox" aria-label={t("list.select_all")} className="h-4 w-4 accent-[var(--primary)]" checked={allOn} onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))} />
      ),
      render: (r) => <input type="checkbox" aria-label={t("list.select_row", { ref: r.ref })} className="h-4 w-4 accent-[var(--primary)]" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />,
    },
    {
      key: "ref",
      label: t("list.columns.order"),
      sortable: false,
      render: (r) => (
        <div className="min-w-0">
          <p className="font-mono text-[13px] font-semibold text-primary">#{r.ref}</p>
          <p className="text-xs text-subtext">
            {typeLabel(r.type)} · {r.createdAt ? relativeTime(r.createdAt, locale) : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "customerName",
      label: t("list.columns.customer"),
      sortable: false,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-text">{r.customerName || t("detail.unnamed")}</p>
          {r.customerPhone && (
            <p dir="ltr" className="text-start text-xs text-subtext">
              {r.customerPhone}
            </p>
          )}
        </div>
      ),
    },
    { key: "storeName", label: t("store"), sortable: false, render: (r) => <span className="text-[13px]">{r.storeName || "—"}</span> },
    {
      key: "riderName",
      label: t("list.columns.rider"),
      sortable: false,
      render: (r) => (r.riderName ? <span className="text-[13px]">{r.riderName}</span> : <span className="text-xs text-subtext">{t("list.no_rider")}</span>),
    },
    {
      key: "status",
      label: t("status"),
      sortable: false,
      render: (r) => <Badge variant={statusVariant(r.status)}>{statusLabel(r.status)}</Badge>,
    },
    {
      key: "waitFrom",
      label: t("list.columns.waiting"),
      sortable: false,
      render: (r) => {
        const min = minutesSince(r.waitFrom ?? (r.status === "delivered" || r.status === "canceled" || r.status === "merchant_rejected" ? null : r.createdAt), new Date(now));
        if (min === null) return <span className="text-subtext">—</span>;
        return (
          <span className={`inline-flex items-center gap-1 text-[13px] tabular-nums ${r.attention ? "font-semibold text-danger" : "text-text"}`}>
            {r.attention && <DashIcon name="warn" className="h-3.5 w-3.5" />}
            {t("detail.minutes", { n: min })}
          </span>
        );
      },
    },
    {
      key: "payment",
      label: t("list.columns.payment"),
      sortable: false,
      render: (r) => <PaymentBadge method={r.paymentMethod} status={r.paymentStatus} />,
    },
    { key: "total", label: t("total"), sortable: false, render: (r) => <span className="font-mono text-[13px] font-medium tabular-nums">{da(r.total)}</span> },
    {
      key: "action",
      label: "",
      sortable: false,
      render: (r) => {
        const a = rowAction(r, canAct);
        if (a === "offer") {
          return (
            <Button size="sm" icon="bike" onClick={() => setOfferFor(r)}>
              {t("list.actions.offer")}
            </Button>
          );
        }
        if (a === "call_store") {
          return (
            <Button size="sm" variant="secondary" icon="phone" onClick={() => void callStore(r)}>
              {t("list.actions.call_store")}
            </Button>
          );
        }
        return (
          <Link href={`/orders/${r.id}`} className="inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-semibold text-subtext hover:bg-muted hover:text-text">
            {t("list.actions.open")}
          </Link>
        );
      },
    },
  ];

  const filtered = orderFiltersToQuery({ ...applied, tab: DEFAULT_ORDER_FILTERS.tab }) !== "";

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button variant="secondary" icon="download" loading={exporting} onClick={() => void exportAll()}>
            {t("list.export")}
          </Button>
        }
      />
      {list.migrationPending && (
        <div role="status" className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning">
          {t("list.migration")}
        </div>
      )}
      {counts && <OrderStats counts={counts} />}
      <OrderTabs value={filters.tab} onChange={(tab) => patch({ tab })} counts={counts} />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="flex h-[34px] min-w-0 flex-1 basis-60 items-center gap-2.5 rounded-lg border border-border bg-card px-3 sm:max-w-sm">
          <DashIcon name="search" className="h-4 w-4 shrink-0 text-subtext" />
          <input
            type="search"
            aria-label={t("list.search_label")}
            placeholder={t("list.search_placeholder")}
            value={filters.q}
            onChange={(e) => patch({ q: e.target.value })}
            className="w-full border-none bg-transparent text-[13px] text-text outline-none placeholder:text-subtext"
          />
        </div>
        <select aria-label={t("list.range_label")} className={`${fInput} !w-auto`} value={filters.range} onChange={(e) => patch({ range: e.target.value as OrderFilters["range"] })}>
          {ORDER_RANGES.map((r) => (
            <option key={r} value={r}>
              {t(`list.range.${r}`)}
            </option>
          ))}
        </select>
        <select aria-label={t("list.type_label")} className={`${fInput} !w-auto`} value={filters.type} onChange={(e) => patch({ type: e.target.value })}>
          <option value="">{t("list.all_services")}</option>
          {ORDER_TYPES.map((v) => (
            <option key={v} value={v}>
              {typeLabel(v)}
            </option>
          ))}
        </select>
        <select aria-label={t("list.wilaya_label")} className={`${fInput} !w-auto`} value={filters.wilaya} onChange={(e) => patch({ wilaya: e.target.value })}>
          <option value="">{t("list.all_wilayas")}</option>
          {WILAYA_OPTIONS.map((w) => (
            <option key={w.code} value={w.code}>
              {wilayaLabel(w.code, locale)}
            </option>
          ))}
        </select>
        <select aria-label={t("list.payment_label")} className={`${fInput} !w-auto`} value={filters.payment} onChange={(e) => patch({ payment: e.target.value as OrderFilters["payment"] })}>
          <option value="">{t("list.all_payments")}</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`payment.${m}`)}
            </option>
          ))}
        </select>
      </div>
      {filters.payment && (applied.q || applied.wilaya || applied.tab === "attention") && (
        <p role="status" className="mb-3 text-xs text-subtext">
          {t("list.payment_filter_note")}
        </p>
      )}

      {selected.size > 0 && (
        <div role="region" aria-label={t("list.bulk_label")} className="mb-3 flex flex-wrap items-center gap-2.5 rounded-xl border border-primary/30 bg-soft-pink px-4 py-2.5">
          <span className="text-[13px] font-semibold text-text">{t("list.selected", { n: selected.size })}</span>
          <button type="button" className="cursor-pointer text-xs text-subtext underline hover:text-text" onClick={() => setSelected(new Set())}>
            {t("list.clear")}
          </button>
          <span className="ms-auto flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon="download" onClick={exportSelected}>
              {t("list.export_selected")}
            </Button>
            {canAct && (
              <Button size="sm" variant="danger" icon="x" disabled={bulk.ids.length === 0} onClick={() => setBulkOpen(true)}>
                {t("list.cancel_selected")}
              </Button>
            )}
          </span>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-warning">
          {notice}
        </p>
      )}

      {list.loading === "first" && rows.length === 0 ? (
        <Card>
          <p role="status" className="py-10 text-center text-sm text-subtext">
            {t("list.loading")}
          </p>
        </Card>
      ) : list.error && rows.length === 0 ? (
        <Card>
          <p role="alert" className="py-6 text-center text-sm text-danger">
            {t("list.load_error", { error: list.error })}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={<DashIcon name="package" className="h-10 w-10" />} title={t("empty")} description={filtered ? t("list.empty_filtered") : undefined} />
      ) : (
        <>
          <div className={list.loading === "first" ? "opacity-60" : undefined} aria-busy={list.loading === "first"}>
            <DataTable
              columns={columns}
              data={rows}
              enablePagination={false}
              enableSorting={false}
              rowHref={(r) => `/orders/${r.id}`}
              rowClassName={(r) => (selected.has(r.id) ? "bg-soft-pink" : undefined)}
              emptyMessage={t("empty")}
            />
          </div>
          <div ref={setSentinel} className="py-4 text-center text-xs text-subtext" role="status">
            {list.error ? (
              <span className="text-danger">{t("list.load_error", { error: list.error })}</span>
            ) : list.loading === "more" ? (
              t("list.loading_more")
            ) : (
              t("list.showing", { shown: rows.length, total })
            )}
          </div>
        </>
      )}

      {offerFor && (
        <OfferDialog
          orderId={offerFor.id}
          status={offerFor.status}
          onClose={() => setOfferFor(null)}
          onDone={() => {
            setOfferFor(null);
            refreshAll();
          }}
        />
      )}
      {bulkOpen && (
        <BulkCancelDialog
          rows={rows.filter((r) => bulk.ids.includes(r.id))}
          skippedFinal={bulk.skippedFinal}
          overLimit={bulk.overLimit}
          onClose={() => setBulkOpen(false)}
          onDone={() => {
            setSelected(new Set());
            refreshAll();
          }}
        />
      )}
    </div>
  );
}

