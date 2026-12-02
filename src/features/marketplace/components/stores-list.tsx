"use client";

import {
  useCallback,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Badge,
  Button,
  DashIcon,
  DataTable,
  FilterPills,
  Modal,
  SearchBox,
  Skeleton,
  type Column,
} from "@/components/ui";
import {
  exportStores,
  getStoreDetail,
  searchStores,
  setStoreVisibility,
  type StoreDetail,
} from "@/app/d/marketplace/action";
import { canAccessPath, type StaffRole } from "@/lib/auth/access";
import {
  STORE_FILTERS,
  canChangeStoreVisibility,
  filtersToQuery,
  hasActiveFilters,
  type StoreFilter,
  type StoreFilters,
} from "../search";
import {
  NOTE_MAX,
  visibilityAction,
  type StoreRow,
  type StoreSummary,
} from "../rows";
import { downloadCsv } from "../csv";
import { formatCount, formatDa, formatRating, initials } from "../format";
import {
  useDebounced,
  usePagedList,
  type PagedResult,
} from "../use-paged-list";
import { MigrationNotice } from "./migration-notice";

type T = ReturnType<typeof useTranslations>;

const fetchStores = (
  f: StoreFilters,
  offset: number,
): Promise<PagedResult<StoreRow>> => searchStores({ ...f, offset });

function StoreStatus({
  s,
  t,
}: {
  s: Pick<StoreRow, "status" | "isOpen" | "visibility">;
  t: T;
}) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {s.status === "inactive" ? (
        <Badge variant="danger">{t("status.hidden")}</Badge>
      ) : s.status === "under_review" ? (
        <Badge variant="warning">{t("status.under_review")}</Badge>
      ) : (
        <Badge variant={s.isOpen ? "success" : "default"}>
          {s.isOpen ? t("status.open") : t("status.closed")}
        </Badge>
      )}
      {s.visibility === "private" && (
        <Badge variant="info">{t("status.private")}</Badge>
      )}
    </span>
  );
}

function Logo({
  row,
  size = 36,
}: {
  row: Pick<StoreRow, "name" | "logoUrl">;
  size?: number;
}) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg bg-soft-pink text-primary text-xs font-bold overflow-hidden shrink-0"
      style={{ width: size, height: size }}
    >
      {row.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.logoUrl} alt="" className="w-full h-full object-cover" />
      ) : (
        initials(row.name)
      )}
    </span>
  );
}

/** The side panel body; shared by the desktop column and the small-screen dialog. */
function StorePanel({
  row,
  detail,
  loading,
  role,
  t,
  onHide,
  notice,
}: {
  row: StoreRow;
  detail: StoreDetail | null;
  loading: boolean;
  role: string | null;
  t: T;
  onHide: () => void;
  notice: string | null;
}) {
  const locale = useLocale();
  const s: StoreSummary | null = detail?.summary ?? null;
  const base = s ?? row;
  const state = detail?.state ?? null;
  const action = state ? visibilityAction(state) : null;
  const canAct = canChangeStoreVisibility(role);
  const canReview = canAccessPath(role as StaffRole | null, "/merchants");
  const merchantHref = `/merchants?q=${encodeURIComponent(row.ownerPhone ?? row.ownerName ?? row.name)}`;
  const dash = "—";
  const kv = (label: string, value: ReactNode) => (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-border last:border-0 text-[13px]">
      <span className="text-subtext">{label}</span>
      <span className="font-semibold text-text tabular-nums text-end">
        {value}
      </span>
    </div>
  );

  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <Logo row={row} size={44} />
        <div className="min-w-0">
          <div className="font-semibold text-text truncate">{row.name}</div>
          <div className="text-xs text-subtext truncate">
            {[row.category, row.city].filter(Boolean).join(", ") || dash}
          </div>
        </div>
      </div>

      {state?.status === "inactive" && state.reviewNote && (
        <div className="rounded-lg bg-danger-light text-danger text-[13px] px-3 py-2 mb-3">
          <b>{t("panel.hidden_reason")}</b> {state.reviewNote}
        </div>
      )}
      {state?.status === "inactive" && !state.reviewNote && (
        <div className="rounded-lg bg-muted text-subtext text-[13px] px-3 py-2 mb-3">
          {t("panel.offline_other")}
        </div>
      )}
      {notice && (
        <div
          role="alert"
          className="rounded-lg bg-danger-light text-danger text-[13px] px-3 py-2 mb-3"
        >
          {notice}
        </div>
      )}

      {kv(
        t("panel.visible"),
        <StoreStatus
          s={{ ...row, status: state?.status ?? row.status }}
          t={t}
        />,
      )}
      {kv(t("col.owner"), row.ownerName ?? dash)}
      {kv(t("col.phone"), <span dir="ltr">{row.ownerPhone ?? dash}</span>)}
      {loading && !s ? (
        <Skeleton className="h-24 mt-2" />
      ) : (
        <>
          {kv(t("col.products"), formatCount(base.products, locale))}
          {kv(
            t("panel.out_of_stock"),
            <span className={(base.outOfStock ?? 0) > 0 ? "text-warning" : ""}>
              {formatCount(base.outOfStock, locale)}
            </span>,
          )}
          {kv(t("panel.sales_30d"), formatDa(base.sales30d, locale))}
          {kv(t("panel.commission_owed"), formatDa(s?.commissionOwed, locale))}
          {kv(
            t("panel.median_prep"),
            s?.medianPrepMin == null
              ? dash
              : t("panel.minutes", { n: Math.round(s.medianPrepMin) }),
          )}
        </>
      )}

      <div className="flex flex-wrap gap-2 mt-4">
        <Link
          href={merchantHref}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-3.5 h-[34px] text-[13px] font-semibold border border-primary bg-primary text-white hover:bg-primary-hover"
        >
          <DashIcon name="store" className="w-4 h-4" />
          {t("panel.open_store")}
        </Link>
        {canAct && action === "hide" && (
          <Button variant="secondary" icon="eye" onClick={onHide}>
            {t("panel.hide")}
          </Button>
        )}
        {action === "show" && canReview && (
          <Link
            href="/merchants/verification"
            className="inline-flex items-center justify-center gap-2 rounded-lg px-3.5 h-[34px] text-[13px] font-semibold border border-border bg-card text-text hover:bg-card-hover"
          >
            <DashIcon name="shield" className="w-4 h-4" />
            {t("panel.review_show")}
          </Link>
        )}
      </div>
      {!canAct && action !== "show" && (
        <p className="text-xs text-subtext mt-3">
          {t("panel.visibility_roles")}
        </p>
      )}
    </div>
  );
}

export function StoresList({
  initial,
  initialFilters,
  role,
}: {
  initial: PagedResult<StoreRow>;
  initialFilters: StoreFilters;
  role: string | null;
}) {
  const t = useTranslations("marketplace");
  const locale = useLocale();
  const [qInput, setQInput] = useState(initialFilters.q);
  const [filter, setFilter] = useState<StoreFilter>(initialFilters.filter);
  const q = useDebounced(qInput.trim());
  const filters: StoreFilters = { q, filter };

  const list = usePagedList<StoreFilters, StoreRow>({
    initial,
    filters,
    fetchPage: fetchStores,
  });
  const { observe } = list;
  const [selected, setSelected] = useState<StoreRow | null>(null);
  const [detail, setDetail] = useState<StoreDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"hide" | null>(null);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);

  // Keep the URL shareable without a server round-trip.
  useEffect(() => {
    const qs = filtersToQuery(filters);
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (qs ? `?${qs}` : ""),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filter]);

  const loadDetail = useCallback((row: StoreRow) => {
    setDetailLoading(true);
    void getStoreDetail(row.id, row).then((res) => {
      setDetailLoading(false);
      setDetail("error" in res ? null : res);
    });
  }, []);

  const open = (row: StoreRow) => {
    setSelected(row);
    setDetail(null);
    setNotice(null);
    loadDetail(row);
  };

  const errorText = (code: string) => t(`errors.${code}` as never);

  const confirmVisibility = () => {
    if (!selected || !dialog) return;
    if (!note.trim()) {
      setNotice(errorText("note_required"));
      return;
    }
    startTransition(async () => {
      const res = await setStoreVisibility(selected.id, "hide", note);
      setDialog(null);
      setNote("");
      if (!res.ok) {
        setNotice(errorText(res.code));
        loadDetail(selected);
        return;
      }
      setNotice(null);
      // Reflect the new status in the list row and the panel.
      const status = "inactive" as const;
      list.setRows((rows) =>
        rows.map((r) => (r.id === selected.id ? { ...r, status } : r)),
      );
      setSelected((s) => (s ? { ...s, status } : s));
      loadDetail(selected);
    });
  };

  const doExport = () => {
    setExporting(true);
    void exportStores(filters).then((res) => {
      setExporting(false);
      if ("file" in res && res.file) downloadCsv(res.file);
      else setNotice(t("errors.export"));
    });
  };

  const columns: Column<StoreRow>[] = [
    {
      key: "name",
      label: t("col.store"),
      sortable: false,
      render: (r) => (
        <button
          type="button"
          onClick={() => open(r)}
          className="flex items-center gap-3 text-start cursor-pointer min-w-[180px]"
        >
          <Logo row={r} />
          <span className="min-w-0">
            <span className="block font-semibold text-text truncate">
              {r.name}
            </span>
            <span className="block text-xs text-subtext truncate">
              {r.ownerName ?? "—"}
            </span>
          </span>
        </button>
      ),
    },
    {
      key: "category",
      label: t("col.category"),
      sortable: false,
      render: (r) => r.category ?? "—",
    },
    {
      key: "products",
      label: t("col.products"),
      sortable: false,
      render: (r) => formatCount(r.products, locale),
    },
    {
      key: "orders30d",
      label: t("col.orders_30d"),
      sortable: false,
      render: (r) => formatCount(r.orders30d, locale),
    },
    {
      key: "rating",
      label: t("col.rating"),
      sortable: false,
      render: (r) => formatRating(r.rating),
    },
    {
      key: "status",
      label: t("col.status"),
      sortable: false,
      render: (r) => <StoreStatus s={r} t={t} />,
    },
  ];

  const pills = STORE_FILTERS.map(
    (f) => [f, t(`store_filter.${f}` as never)] as [StoreFilter, string],
  );
  const panel = selected && (
    <StorePanel
      row={selected}
      detail={detail}
      loading={detailLoading}
      role={role}
      t={t}
      onHide={() => {
        setNote("");
        setDialog("hide");
      }}
      notice={notice}
    />
  );

  return (
    <>
      {list.migrationPending && <MigrationNotice />}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <SearchBox
          placeholder={t("search_stores")}
          value={qInput}
          onChange={setQInput}
        />
        <Button
          variant="secondary"
          size="sm"
          icon="download"
          className="ms-auto"
          onClick={doExport}
          disabled={exporting || list.total === 0}
        >
          {t("export_csv")}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills options={pills} value={filter} onChange={setFilter} />
        <span
          className="text-[13px] text-subtext tabular-nums mb-4"
          aria-live="polite"
        >
          {list.loading === "first" ? (
            <Skeleton className="h-4 w-24" />
          ) : (
            t("results_count", { count: list.total.toLocaleString(locale) })
          )}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="min-w-0">
          {list.loading === "first" ? (
            <div className="bg-card border border-border rounded-xl p-3 space-y-2">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={list.rows}
              error={
                list.error ? t("errors.load", { detail: list.error }) : null
              }
              emptyMessage={
                hasActiveFilters(filters)
                  ? t("empty.stores_filtered")
                  : t("empty.stores")
              }
              enablePagination={false}
              enableSorting={false}
              rowClassName={(r) =>
                selected?.id === r.id ? "bg-soft-pink" : undefined
              }
            />
          )}
          <div
            ref={observe}
            className="h-8 flex items-center justify-center text-xs text-subtext"
          >
            {list.loading === "more" && t("loading_more")}
          </div>
        </div>

        {selected && (
          <aside className="hidden lg:block lg:sticky lg:top-4 bg-card border border-border rounded-xl p-4">
            <div className="flex justify-end -mt-1 -me-1 mb-1">
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => setSelected(null)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-subtext hover:text-text hover:bg-card-hover cursor-pointer"
              >
                <DashIcon name="x" className="w-4 h-4" />
              </button>
            </div>
            {panel}
          </aside>
        )}
      </div>

      {/* Below lg the panel opens as a dialog (display:none on desktop hides the fixed overlay). */}
      <div className="lg:hidden">
        <Modal
          open={!!selected && !dialog}
          onClose={() => setSelected(null)}
          title={selected?.name ?? ""}
        >
          {panel}
        </Modal>
      </div>

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={t("hide_dialog.title")}
      >
        <p className="text-[13px] text-subtext mb-3">{t("hide_dialog.body")}</p>
        <label className="block mb-3">
          <span className="block text-xs font-semibold text-subtext mb-1">
            {t("hide_dialog.note")}
          </span>
          <textarea
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-text text-[13px] outline-none focus:border-primary"
          />
        </label>
        {notice && dialog && (
          <p className="text-[13px] text-danger mb-2">{notice}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDialog(null)}>
            {t("cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={confirmVisibility}
            loading={pending}
          >
            {t("panel.hide")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
