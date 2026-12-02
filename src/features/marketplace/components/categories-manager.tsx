"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Badge, Button, Card, DashIcon, Modal, Toggle, fInput } from "@/components/ui";
import { createCategory, deleteCategory, updateCategory, type CategoryResult } from "@/app/d/marketplace/action";
import { CATEGORY_ICON_HINTS, canDeleteCategory, labelKeyFor, type CategoryRow } from "../categories";

interface Draft {
  slug: string;
  icon: string;
  bgColor: string;
  iconColor: string;
  sortOrder: string;
  isActive: boolean;
}

const blank = (next: number): Draft => ({
  slug: "",
  icon: "square.grid.2x2",
  bgColor: "#F2F2F7",
  iconColor: "#8E8E93",
  sortOrder: String(next),
  isActive: true,
});

const fromRow = (c: CategoryRow): Draft => ({
  slug: c.slug,
  icon: c.icon,
  bgColor: c.bgColor,
  iconColor: c.iconColor,
  sortOrder: String(c.sortOrder),
  isActive: c.isActive,
});

/** `#RRGGBBAA` is valid in the table; the colour input only takes 6 digits. */
const sixDigits = (hex: string) => (/^#[0-9a-f]{6}/i.test(hex) ? hex.slice(0, 7) : "#000000");

export function CategoriesManager({ categories, canManage }: { categories: CategoryRow[]; canManage: boolean }) {
  const t = useTranslations("marketplace");
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(blank(0));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const openNew = () => {
    const next = categories.reduce((m, c) => Math.max(m, c.sortOrder + 1), 0);
    setDraft(blank(next));
    setError(null);
    setEditing("new");
  };
  const openEdit = (c: CategoryRow) => {
    setDraft(fromRow(c));
    setError(null);
    setEditing(c);
  };

  const finish = (res: CategoryResult) => {
    if (res.error) {
      setError(t(`category_errors.${res.error}` as never));
      return;
    }
    setEditing(null);
  };

  const save = () => {
    if (!editing) return;
    const payload = { ...draft, sortOrder: draft.sortOrder.trim() === "" ? NaN : Number(draft.sortOrder) };
    startTransition(async () => finish(editing === "new" ? await createCategory(payload) : await updateCategory(editing.id, payload)));
  };

  const remove = (c: CategoryRow) => {
    if (!confirm(t("confirm.delete_category", { name: c.slug }))) return;
    startTransition(async () => {
      const res = await deleteCategory(c.id);
      if (res.error) alert(t(`category_errors.${res.error}` as never));
    });
  };

  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const field = (label: string, node: React.ReactNode) => (
    <label className="block mb-3">
      <span className="block text-xs font-semibold text-subtext mb-1">{label}</span>
      {node}
    </label>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <p className="text-[13px] text-subtext flex-1 min-w-[220px]">{t("categories_hint")}</p>
        {canManage && (
          <Button icon="plus" onClick={openNew}>
            {t("new_category")}
          </Button>
        )}
      </div>
      {!canManage && <p className="text-xs text-subtext mb-3">{t("categories_roles")}</p>}

      {categories.length === 0 ? (
        <Card>
          <div className="py-8 text-center text-subtext text-sm">{t("empty.categories")}</div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((c) => (
            <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-[10px] font-mono font-bold shrink-0"
                  style={{ background: c.bgColor, color: c.iconColor }}
                  aria-hidden
                >
                  {c.sortOrder}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-text truncate" dir="ltr">
                    {c.slug}
                  </div>
                  <div className="text-xs text-subtext truncate" dir="ltr">
                    {c.icon}
                  </div>
                </div>
                <Badge variant={c.isActive ? "success" : "default"}>{c.isActive ? t("category_status.active") : t("category_status.inactive")}</Badge>
              </div>
              <div className="text-xs text-subtext">{t("category_stores", { count: c.storeCount })}</div>
              {canManage && (
                <div className="flex items-center gap-1.5 mt-auto">
                  <Button variant="secondary" size="sm" icon="pencil" onClick={() => openEdit(c)}>
                    {t("edit")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => remove(c)}
                    disabled={pending || !canDeleteCategory(c)}
                    title={canDeleteCategory(c) ? t("delete") : t("category_errors.in_use")}
                    aria-label={t("delete")}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-subtext hover:text-danger hover:bg-danger-light transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <DashIcon name="trash" className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? t("form.new_category") : t("form.edit_category")}>
        {field(
          t("form.slug"),
          <input
            className={fInput}
            dir="ltr"
            value={draft.slug}
            disabled={editing !== "new"}
            maxLength={40}
            placeholder={t("ph.slug")}
            onChange={(e) => patch({ slug: e.target.value })}
          />
        )}
        <div className="rounded-lg bg-muted px-3 py-2 mb-3 text-xs text-subtext">
          <div className="mb-1">
            {t("form.name_key")}: <code dir="ltr">{labelKeyFor(draft.slug.trim().toLowerCase() || "…")}</code>
          </div>
          {t("form.name_hint")}{" "}
          <Link href="/app-preferences/translations" className="text-primary hover:underline">
            {t("form.name_link")}
          </Link>
        </div>
        {field(
          t("form.icon"),
          <>
            <input className={fInput} dir="ltr" list="category-icons" value={draft.icon} maxLength={48} onChange={(e) => patch({ icon: e.target.value })} />
            <datalist id="category-icons">
              {CATEGORY_ICON_HINTS.map((i) => (
                <option key={i} value={i} />
              ))}
            </datalist>
          </>
        )}
        <div className="grid grid-cols-2 gap-3">
          {field(
            t("form.bg_color"),
            <span className="flex items-center gap-2">
              <input type="color" value={sixDigits(draft.bgColor)} onChange={(e) => patch({ bgColor: e.target.value })} className="w-9 h-9 rounded cursor-pointer bg-transparent" aria-label={t("form.bg_color")} />
              <input className={fInput} dir="ltr" value={draft.bgColor} maxLength={9} onChange={(e) => patch({ bgColor: e.target.value })} />
            </span>
          )}
          {field(
            t("form.icon_color"),
            <span className="flex items-center gap-2">
              <input type="color" value={sixDigits(draft.iconColor)} onChange={(e) => patch({ iconColor: e.target.value })} className="w-9 h-9 rounded cursor-pointer bg-transparent" aria-label={t("form.icon_color")} />
              <input className={fInput} dir="ltr" value={draft.iconColor} maxLength={9} onChange={(e) => patch({ iconColor: e.target.value })} />
            </span>
          )}
        </div>
        {field(t("form.sort_order"), <input className={fInput} type="number" min={0} max={999} value={draft.sortOrder} onChange={(e) => patch({ sortOrder: e.target.value })} />)}
        <div className="flex items-center justify-between mb-4 text-[13px]">
          <span className="text-text font-medium">{t("form.active")}</span>
          <Toggle on={draft.isActive} onClick={() => patch({ isActive: !draft.isActive })} label={t("form.active")} />
        </div>
        {error && (
          <p role="alert" className="text-[13px] text-danger mb-3">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setEditing(null)}>
            {t("cancel")}
          </Button>
          <Button onClick={save} loading={pending}>
            {editing === "new" ? t("form.create") : t("form.save")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
