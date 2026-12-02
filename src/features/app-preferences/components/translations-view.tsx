"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Badge, DashIcon, EmptyState, FilterPills, SearchBox, fInput } from "@/components/ui";
import { APP_LANGS, TRANSLATION_STATUSES, type TranslationRow, type TranslationStatus, type TranslationsPayload } from "../types";
import { dirFor } from "./use-format";
import { RowBadges } from "./status-badges";
import { RowEditor } from "./row-editor";
import { Pager } from "./pager";

const DEBOUNCE_MS = 350;

export function TranslationsView({ data, error }: { data: TranslationsPayload; error?: string }) {
  const t = useTranslations("appPreferences");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const urlSearch = params.get("search") ?? "";
  const section = params.get("section") ?? "";
  const status = (TRANSLATION_STATUSES.find((s) => s === params.get("status")) ?? "all") as TranslationStatus;

  const setParams = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v && !(k === "status" && v === "all") && !(k === "page" && v === "1")) next.set(k, v);
        else next.delete(k);
      }
      if (!("page" in patch)) next.delete("page"); // a new filter starts on page 1
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
    },
    [params, pathname, router],
  );

  // Debounced search that follows the URL (back/forward included).
  const [text, setText] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  if (prevUrlSearch !== urlSearch) {
    setPrevUrlSearch(urlSearch);
    setText(urlSearch);
  }
  useEffect(() => {
    if (text.trim() === urlSearch) return;
    const id = setTimeout(() => setParams({ search: text.trim() }), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text, urlSearch, setParams]);

  // Rows saved in the editor, layered over the loaded page until the page reloads.
  const [edited, setEdited] = useState<Record<string, TranslationRow>>({});
  const [prevData, setPrevData] = useState(data);
  if (prevData !== data) {
    setPrevData(data);
    setEdited({});
  }
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rows = useMemo(() => data.rows.map((r) => edited[r.key] ?? r), [data.rows, edited]);
  const open = openKey ? (rows.find((r) => r.key === openKey) ?? edited[openKey] ?? null) : null;

  const statusOptions: [TranslationStatus, string][] = TRANSLATION_STATUSES.map((s) => [s, t(`status.${s}`)]);
  const filtered = !!(urlSearch || section || status !== "all");

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchBox placeholder={t("translations.search_placeholder")} value={text} onChange={setText} />
        <select
          aria-label={t("translations.section")}
          className={`${fInput} !w-auto min-w-[180px]`}
          value={section}
          onChange={(e) => setParams({ section: e.target.value })}
        >
          <option value="">{t("translations.all_sections")}</option>
          {data.sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {!error && <span className="text-[13px] text-subtext">{t("translations.count", { count: data.pagination.total })}</span>}
      </div>
      <FilterPills options={statusOptions} value={status} onChange={(v) => setParams({ status: v })} />

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<DashIcon name="doc" className="w-10 h-10" />}
          title={filtered ? t("translations.empty_filtered_title") : t("translations.empty_title")}
          description={filtered ? t("translations.empty_filtered_body") : t("translations.empty_body")}
          actionLabel={filtered ? t("translations.clear_filters") : undefined}
          onAction={filtered ? () => router.replace(pathname) : undefined}
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.key}>
              <button
                type="button"
                onClick={() => setOpenKey(row.key)}
                className="w-full text-start rounded-xl border border-border bg-card px-4 py-3 hover:bg-card-hover transition-colors cursor-pointer"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <code dir="ltr" className="text-[12.5px] font-semibold text-text break-all">
                    {row.key}
                  </code>
                  <RowBadges row={row} />
                </div>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 md:grid-cols-2">
                  {APP_LANGS.map((lang) => {
                    const cell = row.langs[lang];
                    const shown = cell.draft?.value ?? cell.built_in;
                    return (
                      <div key={lang} className="flex items-baseline gap-2 min-w-0">
                        <dt className="shrink-0">
                          <Badge variant={cell.draft ? "primary" : "default"}>{lang}</Badge>
                        </dt>
                        <dd dir={dirFor(lang)} className={`text-[13px] line-clamp-2 break-words min-w-0 ${shown === null ? "text-subtext italic" : "text-text"}`}>
                          {shown ?? t("translations.no_text")}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!error && <Pager pagination={data.pagination} onPage={(p) => setParams({ page: String(p) })} />}

      {open && (
        <RowEditor
          row={open}
          onRow={(r) => setEdited((e) => ({ ...e, [r.key]: r }))}
          onClose={() => setOpenKey(null)}
        />
      )}
    </div>
  );
}
