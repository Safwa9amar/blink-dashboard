"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, DashIcon, FormRow, Modal, Segmented, fInput } from "@/components/ui";
import { addProductToLibrary, loadLibraryMatches } from "@/app/d/merchant-pricing/action";
import { LIBRARY_STATUS, pickLang } from "@/features/library/data";
import type { AdminLibraryProduct, AdminLibraryMatch, CatalogProduct, LibraryCategoryOption } from "../types";

interface FormValues {
  name_en: string;
  name_fr: string;
  name_ar: string;
  description_en: string;
  description_fr: string;
  description_ar: string;
  category: string;
}

const libraryName = (p: AdminLibraryProduct, locale: string) =>
  pickLang({ en: p.name_en, fr: p.name_fr, ar: p.name_ar }, locale) || p.barcode || "—";

/** One library item (photo, localized name, brand, barcode, category, status) with an optional action. */
function LibraryItemRow({
  item,
  badge,
  actionLabel,
  onAction,
  busy,
  disabled,
}: {
  item: AdminLibraryProduct;
  badge?: string;
  actionLabel: string;
  onAction: () => void;
  busy: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("merchant_pricing.library");
  const locale = useLocale();
  const cover = item.photos?.[0];
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-2.5">
      {cover ? (
        <img src={cover} alt="" loading="lazy" className="w-12 h-12 rounded-lg object-cover bg-muted shrink-0" />
      ) : (
        <span className="w-12 h-12 rounded-lg bg-muted text-subtext inline-flex items-center justify-center shrink-0">
          <DashIcon name="package" className="w-5 h-5" />
        </span>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-text truncate">{libraryName(item, locale)}</p>
        <p className="text-xs text-subtext truncate">
          {[item.brand, item.category].filter(Boolean).join(" · ") || "—"}
          {item.barcode && (
            <span dir="ltr" className="ms-1.5 font-mono">
              {item.barcode}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {badge && <Badge variant="info">{badge}</Badge>}
          <Badge variant={LIBRARY_STATUS[item.status] ?? "default"}>{t(`status.${item.status}`)}</Badge>
        </div>
      </div>
      <Button size="xs" variant="secondary" icon="link" loading={busy} disabled={disabled} onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}

/**
 * Staff-initiated "Add to Blink Library" for an approved manual product: link to a matching
 * library item, or create a new one from the product. Nothing is added automatically.
 */
export function AddToLibraryModal({
  product,
  onClose,
  onAdded,
}: {
  product: CatalogProduct | null;
  onClose: () => void;
  onAdded?: () => void;
}) {
  if (!product) return null;
  return <AddToLibraryBody key={product.id} product={product} onClose={onClose} onAdded={onAdded} />;
}

function AddToLibraryBody({
  product,
  onClose,
  onAdded,
}: {
  product: CatalogProduct;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const t = useTranslations("merchant_pricing.library");
  const locale = useLocale();
  const router = useRouter();
  const [matches, setMatches] = useState<AdminLibraryMatch[]>([]);
  const [categories, setCategories] = useState<LibraryCategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<AdminLibraryProduct | null>(null);
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [showDesc, setShowDesc] = useState(false);
  const [done, setDone] = useState<null | { linked: boolean }>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      name_en: product.title,
      name_fr: product.title,
      name_ar: "",
      description_en: "",
      description_fr: "",
      description_ar: "",
      category: "",
    },
  });

  useEffect(() => {
    let live = true;
    void loadLibraryMatches(product.id).then((res) => {
      if (!live) return;
      setMatches(res.matches);
      setCategories(res.categories);
      if (res.error) setError(res.error);
      // Preselect the product's own category when it matches a library one (case-insensitive).
      const wanted = product.category.trim().toLowerCase();
      const hit = res.categories.find((c) => c.nameEn.trim().toLowerCase() === wanted);
      if (hit) setValue("category", hit.nameEn);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [product.id, product.category, setValue]);

  function submit(input: Parameters<typeof addProductToLibrary>[1], key: string) {
    setError(null);
    setActing(key);
    startTransition(async () => {
      const res = await addProductToLibrary(product.id, input);
      setActing(null);
      if (res.error) {
        setError(res.error);
        setDuplicate(res.code === "library_duplicate" ? (res.existing ?? null) : null);
        // Already added / not approved: the row on screen is stale.
        if (res.code === "already_in_library" || res.code === "not_approved") router.refresh();
        return;
      }
      setDuplicate(null);
      setDone({ linked: !!res.linked });
      onAdded?.();
      router.refresh();
    });
  }

  const link = (id: string) => submit({ link_library_product_id: id }, `link:${id}`);

  const onCreate = handleSubmit((v) =>
    submit(
      {
        name_en: v.name_en,
        name_fr: v.name_fr,
        name_ar: v.name_ar,
        description_en: v.description_en,
        description_fr: v.description_fr,
        description_ar: v.description_ar,
        category: v.category,
        status,
      },
      "create"
    )
  );

  const catLabel = (c: LibraryCategoryOption) => pickLang({ en: c.nameEn, fr: c.nameFr, ar: c.nameAr }, locale);

  return (
    <Modal open onClose={onClose} title={t("title")} widthClassName="max-w-2xl">
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pe-1">
        {done ? (
          <div className="text-center py-6 space-y-3">
            <span className="inline-flex w-11 h-11 rounded-full bg-success-light text-success items-center justify-center">
              <DashIcon name="check" className="w-5 h-5" />
            </span>
            <p role="status" className="text-sm font-semibold text-text">
              {t(done.linked ? "success_linked" : "success_created")}
            </p>
            <Button onClick={onClose}>{t("close")}</Button>
          </div>
        ) : loading ? (
          <p className="text-sm text-subtext py-8 text-center">{t("loading")}</p>
        ) : (
          <>
            <p className="text-xs text-subtext">{t("intro", { name: product.title })}</p>

            {error && (
              <div role="alert" className="text-sm text-danger bg-danger-light rounded-xl p-3 space-y-2">
                <p>{error}</p>
                {duplicate && (
                  <LibraryItemRow
                    item={duplicate}
                    actionLabel={t("link_instead")}
                    onAction={() => link(duplicate.id)}
                    busy={isPending && acting === `link:${duplicate.id}`}
                    disabled={isPending}
                  />
                )}
              </div>
            )}

            {matches.length > 0 && (
              <section>
                <h4 className="text-[12.5px] font-bold text-text mb-1">{t("matches_title")}</h4>
                <p className="text-[11.5px] text-subtext mb-2">{t("matches_hint")}</p>
                <div className="space-y-2">
                  {matches.map((m) => (
                    <LibraryItemRow
                      key={m.id}
                      item={m}
                      badge={
                        m.match === "barcode"
                          ? t("match_barcode")
                          : t("match_name", { percent: Math.round(m.score <= 1 ? m.score * 100 : m.score) })
                      }
                      actionLabel={t("link")}
                      onAction={() => link(m.id)}
                      busy={isPending && acting === `link:${m.id}`}
                      disabled={isPending}
                    />
                  ))}
                </div>
              </section>
            )}

            <form onSubmit={onCreate} noValidate>
              <h4 className="text-[12.5px] font-bold text-text mb-2">
                {matches.length > 0 ? t("create_title_or") : t("create_title")}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                <FormRow label={t("name_en")} htmlFor="atl-name-en">
                  <input
                    id="atl-name-en"
                    className={fInput}
                    maxLength={200}
                    {...register("name_en", { validate: (v) => !!v.trim() || t("required") })}
                  />
                  {errors.name_en && <p className="text-danger text-xs mt-1">{errors.name_en.message}</p>}
                </FormRow>
                <FormRow label={t("name_fr")} htmlFor="atl-name-fr">
                  <input id="atl-name-fr" className={fInput} maxLength={200} {...register("name_fr")} />
                </FormRow>
              </div>
              <FormRow label={t("name_ar")} htmlFor="atl-name-ar">
                <input id="atl-name-ar" dir="rtl" className={fInput} maxLength={200} {...register("name_ar")} />
              </FormRow>

              <FormRow label={t("category")} htmlFor="atl-category">
                <select
                  id="atl-category"
                  className={fInput}
                  {...register("category", { validate: (v) => !!v || t("category_required") })}
                >
                  <option value="">{t("category_placeholder")}</option>
                  {categories.map((c) => (
                    <option key={c.nameEn} value={c.nameEn}>
                      {catLabel(c)}
                    </option>
                  ))}
                </select>
                {errors.category && <p className="text-danger text-xs mt-1">{errors.category.message}</p>}
              </FormRow>

              <FormRow label={t("status_label")} hint={t("status_hint")}>
                <Segmented
                  options={[
                    ["published", t("status.published")],
                    ["draft", t("status.draft")],
                  ]}
                  value={status}
                  onChange={setStatus}
                />
              </FormRow>

              <button
                type="button"
                onClick={() => setShowDesc((v) => !v)}
                aria-expanded={showDesc}
                className="text-xs font-semibold text-primary mb-3 inline-flex items-center gap-1 cursor-pointer"
              >
                {showDesc ? t("hide_descriptions") : t("show_descriptions")}
              </button>
              {showDesc && (
                <div className="space-y-3 mb-4">
                  <textarea
                    rows={2}
                    aria-label={t("desc_en")}
                    placeholder={t("desc_en")}
                    className={fInput}
                    {...register("description_en")}
                  />
                  <textarea
                    rows={2}
                    aria-label={t("desc_fr")}
                    placeholder={t("desc_fr")}
                    className={fInput}
                    {...register("description_fr")}
                  />
                  <textarea
                    rows={2}
                    dir="rtl"
                    aria-label={t("desc_ar")}
                    placeholder={t("desc_ar")}
                    className={fInput}
                    {...register("description_ar")}
                  />
                </div>
              )}

              <p className="text-[11.5px] text-subtext mb-3">{t("copy_hint")}</p>

              <div className="flex gap-3">
                <Button type="submit" className="flex-1" icon="plus" loading={isPending && acting === "create"} disabled={isPending}>
                  {t("create")}
                </Button>
                <Button type="button" variant="secondary" onClick={onClose} disabled={isPending}>
                  {t("cancel")}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </Modal>
  );
}
