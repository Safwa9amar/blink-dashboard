"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { useTranslations } from "next-intl";
import { AIGenerateModal, Button, Card, FormRow, Segmented, Toggle, fInput, type AIStreamChunk } from "@/components/ui";
import { savePromotion } from "@/app/d/promotions/action";
import { parseDraftJSON } from "@/lib/ai/parse";
import { dashUrl, streamDraft } from "@/lib/ai/draft-client";
import { useAISettingsStore, activeBaseUrl } from "@/features/settings";
import {
  ACTIONS,
  CATEGORIES,
  DEFAULT_DEAL_CATEGORIES,
  DEFAULT_FORM,
  categoryForKind,
  DISCOUNT_TYPES,
  INFO_ICONS,
  validatePromotionForm,
  type PromotionFormValues,
} from "../form";
import { categoryLabel } from "../format";
import { normalizePromoDraft, type PromoDraft } from "../ai";
import type { StoreOption } from "../types";
import { CoverField } from "./cover-field";
import { PromoPreview } from "./promo-preview";

const resolver: Resolver<PromotionFormValues> = async (values) => {
  const errs = validatePromotionForm(values);
  const keys = Object.keys(errs) as (keyof PromotionFormValues)[];
  if (!keys.length) return { values, errors: {} };
  return {
    values: {},
    errors: Object.fromEntries(keys.map((k) => [k, { type: "validate", message: errs[k] }])) as never,
  };
};

export function PromoForm({
  id,
  initial,
  stores,
  dealCategories,
}: {
  id?: string;
  initial?: PromotionFormValues;
  stores: StoreOption[];
  /** Distinct categories of existing deals, offered as suggestions for a deal. */
  dealCategories?: string[];
}) {
  const t = useTranslations("promotions");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<PromotionFormValues>({ defaultValues: initial ?? DEFAULT_FORM, resolver });

  const v = useWatch({ control }) as PromotionFormValues;
  const storeName = useMemo(() => stores.find((s) => s.id === v.store_id)?.name, [stores, v.store_id]);
  const isDeal = v.kind === "deal";
  const suggestions = dealCategories?.length ? dealCategories : DEFAULT_DEAL_CATEGORIES;

  const err = (k: keyof PromotionFormValues) => {
    const m = errors[k]?.message;
    return m ? <p className="text-danger text-xs mt-1">{t(`form.errors.${m}` as never)}</p> : null;
  };

  // Streams a promotion draft from the AI route and returns it parsed (the modal
  // previews it; applyDraft commits it). Throws so the modal surfaces the message.
  async function aiGenerate(topic: string, report: (chunk: AIStreamChunk) => void, signal: AbortSignal): Promise<PromoDraft> {
    const ai = useAISettingsStore.getState();
    const streamed = await streamDraft({
      url: dashUrl("promotions/ai-draft"),
      body: {
        topic,
        // Editing: the kind is already decided. New: the model picks it from the brief.
        kind: id ? v.kind : undefined,
        dealCategories: suggestions,
        baseUrl: activeBaseUrl(ai),
        model: ai.model,
        temperature: ai.temperature,
        maxTokens: ai.maxTokens,
        ttl: ai.ttl,
      },
      report,
      signal,
    });
    return normalizePromoDraft(parseDraftJSON(streamed));
  }

  // Commits a reviewed draft into the form. Empty draft fields keep the current
  // value; cover, store, schedule and caps are never touched.
  function applyDraft(d: PromoDraft) {
    const put = <K extends keyof PromotionFormValues>(k: K, val: PromotionFormValues[K]) =>
      setValue(k, val as never, { shouldDirty: true, shouldValidate: true });
    const kind = d.kind || v.kind;
    if (d.kind) put("kind", d.kind);
    put("category", categoryForKind(kind, d.category || v.category, suggestions));
    put("title", d.title);
    if (d.subtitle) put("subtitle", d.subtitle);
    if (d.code) put("code", d.code);
    if (d.action) put("action", d.action);
    if (d.discount_type) put("discount_type", d.discount_type);
    if (d.discount_value) put("discount_value", d.discount_value);
    if (d.min_order) put("min_order", d.min_order);
    if (d.discount_type) put("max_discount", d.max_discount);
    if (d.valid_days) put("valid_days", d.valid_days);
    if (kind === "deal") {
      if (d.badge_text) put("badge_text", d.badge_text);
      if (d.value_text) put("value_text", d.value_text);
      if (d.info_text) put("info_text", d.info_text);
      if (d.info_icon) put("info_icon", d.info_icon);
    }
    setSaved(false);
  }

  // Review preview shown in the AI modal: the proposed values, labelled like the form.
  function renderDraftPreview(d: PromoDraft) {
    const kind = d.kind || v.kind;
    const type = d.discount_type || v.discount_type;
    const rows: [string, string][] = [
      [t("form.kind"), t(`kinds.${kind}` as never)],
      [t("form.category"), d.category ? categoryLabel(d.category, t) : ""],
      [t("form.subtitle"), d.subtitle],
      [t("form.discount_type"), d.discount_type ? t(`discount_types.${d.discount_type}` as never) : ""],
      [type === "percent" ? t("form.percent_off") : t("form.amount"), d.discount_value],
      [t("form.min_order"), d.min_order],
      [t("form.max_discount"), d.max_discount],
      [t("form.valid_days"), d.valid_days],
      [t("form.action_type"), d.action ? t(`action_types.${d.action}` as never) : ""],
      [t("form.code"), d.code],
      [t("form.badge_text"), d.badge_text],
      [t("form.value_text"), d.value_text],
      [t("form.info_text"), d.info_text],
    ];
    return (
      <div>
        <div className="text-sm font-semibold text-text" dir="auto">
          {d.title}
        </div>
        <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
          {rows
            .filter(([, val]) => val)
            .map(([label, val]) => (
              <div key={label} className="contents">
                <dt className="text-subtext">{label}</dt>
                <dd className="font-medium text-text" dir="auto">
                  {val}
                </dd>
              </div>
            ))}
        </dl>
      </div>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setSaved(false);
    const payload: PromotionFormValues = {
      ...values,
      starts_at: values.starts_at ? new Date(values.starts_at).toISOString() : "",
      ends_at: values.ends_at ? new Date(values.ends_at).toISOString() : "",
    };
    start(async () => {
      const res = await savePromotion(id ?? null, payload);
      if ("fieldErrors" in res) {
        for (const [k, m] of Object.entries(res.fieldErrors)) setError(k as keyof PromotionFormValues, { message: m });
        return;
      }
      if (res.error !== null) {
        setFormError(t.has(`errors.${res.error}` as never) ? t(`errors.${res.error}` as never) : res.error);
        return;
      }
      if (id) {
        setSaved(true);
        router.refresh();
      } else {
        router.push(`/promotions/${res.id}`);
      }
    });
  });

  const num = (k: keyof PromotionFormValues, label: string, hint?: string, step = "any") => (
    <FormRow label={label} hint={hint} className="flex-1">
      <input type="number" step={step} min="0" className={fInput} {...register(k as never)} dir="ltr" />
      {err(k)}
    </FormRow>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-[13px] text-subtext">{t("ai.desc")}</p>
        <Button type="button" icon="sparkles" onClick={() => setAiOpen(true)}>
          {t("ai.title")}
        </Button>
      </div>

      <form onSubmit={onSubmit} className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Card title={t("form.basics")} description={t("form.basics_desc")}>
            <div className="flex gap-3.5 flex-wrap">
              <FormRow label={t("form.kind")} className="flex-1">
                <Controller
                  control={control}
                  name="kind"
                  render={({ field }) => (
                    <Segmented
                      options={[
                        ["promo", t("kinds.promo")],
                        ["deal", t("kinds.deal")],
                      ]}
                      value={field.value}
                      onChange={(k) => {
                        field.onChange(k);
                        const next = categoryForKind(k, v.category, suggestions);
                        if (next !== v.category) setValue("category", next, { shouldDirty: true });
                      }}
                    />
                  )}
                />
              </FormRow>
              <FormRow label={t("form.category")} className="flex-1">
                {isDeal ? (
                  <>
                    <input className={fInput} list="deal-categories" dir="auto" placeholder={t("form.category_ph")} {...register("category")} />
                    <datalist id="deal-categories">
                      {suggestions.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </>
                ) : (
                  <select className={fInput} {...register("category")}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c, t)}
                      </option>
                    ))}
                  </select>
                )}
                {err("category")}
              </FormRow>
            </div>
            <FormRow label={t("form.title")}>
              <input className={fInput} placeholder={t("form.title_ph")} {...register("title")} />
              {err("title")}
            </FormRow>
            <FormRow label={t("form.subtitle")}>
              <input className={fInput} placeholder={t("form.subtitle_ph")} {...register("subtitle")} />
            </FormRow>
            <FormRow label={t("form.cover")} className="!mb-0">
              <Controller control={control} name="image_url" render={({ field }) => <CoverField value={field.value} onChange={field.onChange} />} />
            </FormRow>
          </Card>

          <Card title={t("form.redeem")} description={t("form.redeem_desc")}>
            <FormRow label={t("form.action_type")} hint={t("form.action_hint")}>
              <Controller
                control={control}
                name="action"
                render={({ field }) => (
                  <Segmented options={ACTIONS.map((a) => [a, t(`action_types.${a}` as never)] as [typeof a, string])} value={field.value} onChange={field.onChange} />
                )}
              />
            </FormRow>
            <FormRow label={t("form.code")} hint={t("form.code_hint")}>
              <input className={`${fInput} max-w-56 uppercase`} placeholder={t("form.code_ph")} dir="ltr" {...register("code")} />
              {err("code")}
            </FormRow>
            <FormRow label={t("form.discount_type")}>
              <Controller
                control={control}
                name="discount_type"
                render={({ field }) => (
                  <Segmented options={DISCOUNT_TYPES.map((d) => [d, t(`discount_types.${d}` as never)] as [typeof d, string])} value={field.value} onChange={field.onChange} />
                )}
              />
            </FormRow>
            <div className="flex gap-3.5 flex-wrap">
              {v.discount_type !== "free_delivery" &&
                num("discount_value", v.discount_type === "percent" ? t("form.percent_off") : t("form.amount"))}
              {num("min_order", t("form.min_order"))}
              {v.discount_type === "percent" && num("max_discount", t("form.max_discount"), t("form.optional"))}
            </div>
            {num("valid_days", t("form.valid_days"), t("form.valid_days_hint"), "1")}
          </Card>

          {isDeal && (
            <Card title={t("form.deal")} description={t("form.deal_desc")}>
              <div className="flex gap-3.5 flex-wrap">
                <FormRow label={t("form.badge_text")} className="flex-1">
                  <input className={fInput} {...register("badge_text")} />
                </FormRow>
                <FormRow label={t("form.badge_color")} className="flex-1">
                  <div className="flex gap-2 items-center">
                    <input type="color" className="h-9 w-12 rounded border border-border bg-background" value={/^#[0-9a-fA-F]{6}$/.test(v.badge_color) ? v.badge_color : "#EE335F"} onChange={(e) => setValue("badge_color", e.target.value, { shouldDirty: true })} />
                    <input className={fInput} dir="ltr" placeholder="#EE335F" {...register("badge_color")} />
                  </div>
                  {err("badge_color")}
                </FormRow>
              </div>
              <div className="flex gap-3.5 flex-wrap">
                <FormRow label={t("form.value_text")} className="flex-1">
                  <input className={fInput} placeholder={t("form.value_text_ph")} {...register("value_text")} />
                </FormRow>
                <FormRow label={t("form.info_icon")} className="flex-1">
                  <select className={fInput} {...register("info_icon")}>
                    <option value="">—</option>
                    {INFO_ICONS.map((i) => (
                      <option key={i} value={i}>
                        {t(`info_icons.${i}` as never)}
                      </option>
                    ))}
                  </select>
                </FormRow>
              </div>
              <FormRow label={t("form.info_text")}>
                <input className={fInput} {...register("info_text")} />
              </FormRow>
              <FormRow label={t("form.store")} hint={t("form.store_hint")} className="!mb-0">
                <select className={fInput} {...register("store_id")}>
                  <option value="">{t("form.no_store")}</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </FormRow>
            </Card>
          )}

          <Card title={t("form.limits")} description={t("form.limits_desc")}>
            <div className="flex gap-3.5 flex-wrap">
              <FormRow label={t("form.starts_at")} className="flex-1">
                <input type="datetime-local" className={fInput} {...register("starts_at")} dir="ltr" />
                {err("starts_at")}
              </FormRow>
              <FormRow label={t("form.ends_at")} className="flex-1">
                <input type="datetime-local" className={fInput} {...register("ends_at")} dir="ltr" />
                {err("ends_at")}
              </FormRow>
            </div>
            <div className="flex gap-3.5 flex-wrap">
              {num("max_coupons", t("form.max_coupons"), t("form.unlimited_hint"), "1")}
              {num("discount_budget", t("form.discount_budget"), t("form.unlimited_hint"))}
              {num("sort_order", t("form.sort_order"), undefined, "1")}
            </div>
          </Card>
        </div>

        <div className="space-y-5 xl:sticky xl:top-4">
          <Card title={t("form.publish")}>
            <div className="flex items-center justify-between p-3.5 bg-background border border-border rounded-xl">
              <div>
                <b className="block text-[13.5px] font-bold text-text">{t("form.active")}</b>
                <span className="block text-[11.5px] text-subtext mt-0.5">{t("form.active_desc")}</span>
              </div>
              <Controller control={control} name="is_active" render={({ field }) => <Toggle on={field.value} onClick={() => field.onChange(!field.value)} />} />
            </div>
            {formError && <p className="text-danger text-sm mt-3">{formError}</p>}
            {saved && !formError && <p className="text-success text-sm mt-3">{t("form.saved")}</p>}
            <div className="flex gap-2.5 mt-4">
              <Button type="button" variant="secondary" className="flex-1" onClick={() => router.push("/promotions")}>
                {t("form.cancel")}
              </Button>
              <Button type="submit" className="flex-1" loading={pending}>
                {id ? t("form.save") : t("form.create_btn")}
              </Button>
            </div>
          </Card>
          <Card title={t("form.preview")}>
            <PromoPreview v={v} storeName={storeName} />
          </Card>
        </div>
      </form>

      {/* Outside the <form>: the modal's buttons must not submit it. */}
      <AIGenerateModal<PromoDraft>
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title={t("ai.title")}
        description={t("ai.hint")}
        placeholder={t("ai.placeholder")}
        buttonLabel={t("ai.button")}
        applyLabel={t("ai.apply")}
        regenerateLabel={t("ai.regenerate")}
        stopLabel={t("ai.stop")}
        reasoningLabel={t("ai.thinking")}
        draftingLabel={t("ai.drafting")}
        onGenerate={aiGenerate}
        onApply={applyDraft}
        renderResult={renderDraftPreview}
      />
    </div>
  );
}
