"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button, Card, fInput } from "@/components/ui";
import { savePerk } from "@/app/d/challenges/action";
import {
  BENEFIT_CATEGORIES,
  DEFAULT_BENEFIT_FORM,
  DEFAULT_CHALLENGE_FORM,
  benefitToForm,
  challengeToForm,
  isFrozen,
  validateBenefitForm,
  validateChallengeForm,
  type Audience,
  type BenefitFormValues,
  type BenefitRow,
  type ChallengeFormValues,
  type ChallengeRow,
  type FieldErrors,
  type PerkKind,
  type TabSlug,
} from "../logic";
import { ImageField } from "./image-field";
import { ListField } from "./list-field";
import { PendingNotice } from "./notice";
import { BenefitPreview, ChallengePreview } from "./phone-preview";

type Props = {
  slug: TabSlug;
  audience: Audience;
  kind: PerkKind;
  challenge?: ChallengeRow;
  benefit?: BenefitRow;
  pending?: boolean;
};

export function PerkEditor(props: Props) {
  const t = useTranslations("challenges");
  if (props.pending) return <PendingNotice>{t("pending")}</PendingNotice>;
  return props.kind === "challenges" ? <ChallengeForm {...props} /> : <BenefitForm {...props} />;
}

// Disabled inputs are reported as `undefined` by react-hook-form, so fall back to the saved value.
function toResolver<T extends FieldValues>(validate: (v: T) => FieldErrors<T>, defaults: T): Resolver<T> {
  return async (raw) => {
    const values = { ...defaults, ...Object.fromEntries(Object.entries(raw).filter(([, x]) => x !== undefined)) } as T;
    const errs = validate(values);
    const keys = Object.keys(errs) as (keyof T)[];
    if (!keys.length) return { values, errors: {} };
    return {
      values: {},
      errors: Object.fromEntries(keys.map((k) => [k, { type: "validate", message: errs[k] }])) as never,
    };
  };
}

function Field({
  label,
  hint,
  error,
  htmlFor,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("challenges");
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-text mb-1.5">
        {label}
        {hint && <span className="text-[11.5px] text-subtext font-normal ms-2">{hint}</span>}
      </label>
      {children}
      {error && <p className="text-danger text-xs mt-1">{t(`errors.${error}` as never)}</p>}
    </div>
  );
}

const lockedCls = "opacity-60 cursor-not-allowed";

function FormShell({
  title,
  back,
  form,
  preview,
  banner,
  formError,
  saving,
  onSubmit,
}: {
  title: string;
  back: string;
  form: ReactNode;
  preview: ReactNode;
  banner?: ReactNode;
  formError: string | null;
  saving: boolean;
  onSubmit: () => void;
}) {
  const t = useTranslations("challenges");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      noValidate
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4 min-w-0">
          <Card title={title}>
            {banner}
            {form}
          </Card>
          {formError && (
            <p className="rounded-lg bg-danger-light text-danger text-sm px-3 py-2" role="alert">
              {t(`errors.${formError}` as never)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving}>
              {t("form.save")}
            </Button>
            <Link href={back} className="inline-flex items-center h-[34px] px-3.5 rounded-lg text-[13px] font-semibold border border-border bg-card text-text hover:bg-card-hover">
              {t("cancel")}
            </Link>
          </div>
        </div>
        <div className="lg:sticky lg:top-4 self-start">{preview}</div>
      </div>
    </form>
  );
}

// ---- challenge ---------------------------------------------------------------------------
function ChallengeForm({ slug, audience, challenge }: Props) {
  const t = useTranslations("challenges");
  const router = useRouter();
  const [saving, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const joined = challenge?.joined ?? 0;
  const back = `/challenges/${slug}`;

  const defaults = useMemo(() => (challenge ? challengeToForm(challenge) : DEFAULT_CHALLENGE_FORM), [challenge]);
  const resolver = useMemo(
    () => toResolver<ChallengeFormValues>((v) => validateChallengeForm(v, { audience, original: challenge ?? null }), defaults),
    [audience, challenge, defaults]
  );
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<ChallengeFormValues>({
    defaultValues: defaults,
    resolver,
  });
  const v = useWatch({ control }) as ChallengeFormValues;
  const err = (k: keyof ChallengeFormValues) => errors[k]?.message as string | undefined;
  const frozen = (k: keyof ChallengeFormValues) => isFrozen(k, joined);
  const unit = audience === "agent" ? "operations" : "trips";

  const submit = handleSubmit((values) => {
    setFormError(null);
    start(async () => {
      const r = await savePerk(slug, challenge?.id ?? null, values);
      if (r.error === null) {
        router.push(back);
        router.refresh();
        return;
      }
      if ("fieldErrors" in r && r.fieldErrors) {
        for (const [k, m] of Object.entries(r.fieldErrors)) setError(k as keyof ChallengeFormValues, { message: m });
      }
      setFormError(r.error);
    });
  });

  return (
    <FormShell
      title={challenge ? t("edit_challenge") : t("new_challenge")}
      back={back}
      saving={saving}
      formError={formError}
      onSubmit={submit}
      preview={<ChallengePreview v={v} audience={audience} />}
      banner={
        joined > 0 ? (
          <p className="mb-4 rounded-lg bg-warning-light text-warning text-sm px-3 py-2" role="note">
            {t("frozen_note", { n: joined })}
          </p>
        ) : null
      }
      form={
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("form.title")} htmlFor="c-title" error={err("title")} className="sm:col-span-2">
            <input id="c-title" className={fInput} dir="auto" maxLength={80} {...register("title")} />
          </Field>
          <Field label={t("form.image")} htmlFor="c-image" className="sm:col-span-2">
            <Controller control={control} name="image_url" render={({ field }) => <ImageField value={field.value} onChange={field.onChange} />} />
          </Field>
          <Field label={t("form.reward")} htmlFor="c-reward" error={err("reward_amount")}>
            <input id="c-reward" className={`${fInput} ${frozen("reward_amount") ? lockedCls : ""}`} inputMode="numeric" dir="ltr" disabled={frozen("reward_amount")} {...register("reward_amount")} />
          </Field>
          <Field label={t(`form.target_${unit}` as never)} htmlFor="c-target" error={err("target")}>
            <input id="c-target" className={`${fInput} ${frozen("target") ? lockedCls : ""}`} inputMode="numeric" dir="ltr" disabled={frozen("target")} {...register("target")} />
          </Field>
          {audience === "agent" && (
            <Field label={t("form.operation_type")} htmlFor="c-op" error={err("operation_type")}>
              <select id="c-op" className={fInput} {...register("operation_type")}>
                <option value="">{t("form.op_both")}</option>
                <option value="deposit">{t("form.op_deposit")}</option>
                <option value="withdrawal">{t("form.op_withdrawal")}</option>
              </select>
            </Field>
          )}
          <Field label={t("form.max_cancellations")} hint={t("form.optional")} htmlFor="c-cancel" error={err("max_cancellations")}>
            <input id="c-cancel" className={`${fInput} ${frozen("max_cancellations") ? lockedCls : ""}`} inputMode="numeric" dir="ltr" disabled={frozen("max_cancellations")} {...register("max_cancellations")} />
          </Field>
          <Field label={t("form.hour_from")} hint={t("form.hours_hint")} htmlFor="c-h1" error={err("hour_from")}>
            <input id="c-h1" className={`${fInput} ${frozen("hour_from") ? lockedCls : ""}`} inputMode="numeric" dir="ltr" disabled={frozen("hour_from")} {...register("hour_from")} />
          </Field>
          <Field label={t("form.hour_to")} htmlFor="c-h2" error={err("hour_to")}>
            <input id="c-h2" className={`${fInput} ${frozen("hour_to") ? lockedCls : ""}`} inputMode="numeric" dir="ltr" disabled={frozen("hour_to")} {...register("hour_to")} />
          </Field>
          <Field label={t("form.starts")} hint={t("form.algiers")} htmlFor="c-start" error={err("starts_at")}>
            <input id="c-start" type="datetime-local" className={`${fInput} ${frozen("starts_at") ? lockedCls : ""}`} dir="ltr" disabled={frozen("starts_at")} {...register("starts_at")} />
          </Field>
          <Field label={t("form.ends")} hint={t("form.algiers")} htmlFor="c-end" error={err("ends_at")}>
            <input id="c-end" type="datetime-local" className={fInput} dir="ltr" {...register("ends_at")} />
          </Field>
          <Field label={t("form.rules")} htmlFor="c-rules" error={err("rules")} className="sm:col-span-2">
            <textarea id="c-rules" className={`${fInput} min-h-[90px]`} dir="auto" {...register("rules")} />
          </Field>
        </div>
      }
    />
  );
}

// ---- benefit -----------------------------------------------------------------------------
function BenefitForm({ slug, audience, benefit }: Props) {
  const t = useTranslations("challenges");
  const router = useRouter();
  const [saving, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const back = `/challenges/${slug}`;

  const defaults = useMemo(
    () => (benefit ? benefitToForm(benefit) : { ...DEFAULT_BENEFIT_FORM, category: BENEFIT_CATEGORIES[audience].at(-1) ?? "other" }),
    [benefit, audience]
  );
  const resolver = useMemo(() => toResolver<BenefitFormValues>((v) => validateBenefitForm(v, audience), defaults), [audience, defaults]);
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<BenefitFormValues>({ defaultValues: defaults, resolver });
  const v = useWatch({ control }) as BenefitFormValues;
  const err = (k: keyof BenefitFormValues) => errors[k]?.message as string | undefined;

  const submit = handleSubmit((values) => {
    setFormError(null);
    start(async () => {
      const r = await savePerk(slug, benefit?.id ?? null, values);
      if (r.error === null) {
        router.push(back);
        router.refresh();
        return;
      }
      if ("fieldErrors" in r && r.fieldErrors) {
        for (const [k, m] of Object.entries(r.fieldErrors)) setError(k as keyof BenefitFormValues, { message: m });
      }
      setFormError(r.error);
    });
  });

  return (
    <FormShell
      title={benefit ? t("edit_benefit") : t("new_benefit")}
      back={back}
      saving={saving}
      formError={formError}
      onSubmit={submit}
      preview={<BenefitPreview v={v} audience={audience} />}
      form={
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("form.partner")} htmlFor="b-partner" error={err("partner_name")}>
            <input id="b-partner" className={fInput} dir="auto" {...register("partner_name")} />
          </Field>
          <Field label={t("form.category")} htmlFor="b-cat" error={err("category")}>
            <select id="b-cat" className={fInput} {...register("category")}>
              {BENEFIT_CATEGORIES[audience].map((c) => (
                <option key={c} value={c}>
                  {t(`categories.${audience}.${c}` as never)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("form.offer")} hint={t("form.offer_hint")} htmlFor="b-offer" error={err("offer_text")} className="sm:col-span-2">
            <input id="b-offer" className={fInput} dir="auto" {...register("offer_text")} />
          </Field>
          <Field label={t("form.offer_title")} hint={t("form.optional")} htmlFor="b-title" className="sm:col-span-2">
            <input id="b-title" className={fInput} dir="auto" {...register("offer_title")} />
          </Field>
          <Field label={t("form.subtext")} hint={t("form.optional")} htmlFor="b-sub" className="sm:col-span-2">
            <input id="b-sub" className={fInput} dir="auto" {...register("subtext")} />
          </Field>
          <Field label={t("form.image")} htmlFor="b-image" className="sm:col-span-2">
            <Controller control={control} name="image_url" render={({ field }) => <ImageField value={field.value} onChange={field.onChange} />} />
          </Field>
          <Field label={t("form.about")} hint={t("form.optional")} htmlFor="b-about" className="sm:col-span-2">
            <textarea id="b-about" className={`${fInput} min-h-[80px]`} dir="auto" {...register("about_text")} />
          </Field>
          <Field label={t("form.steps")} htmlFor="b-steps" className="sm:col-span-2">
            <Controller
              control={control}
              name="redeem_steps"
              render={({ field }) => <ListField value={field.value} onChange={field.onChange} placeholder={t("form.step_ph")} addLabel={t("form.add_step")} />}
            />
          </Field>
          <Field label={t("form.terms")} htmlFor="b-terms" className="sm:col-span-2">
            <Controller
              control={control}
              name="terms"
              render={({ field }) => <ListField value={field.value} onChange={field.onChange} placeholder={t("form.term_ph")} addLabel={t("form.add_term")} />}
            />
          </Field>
          <Field label={t("form.phone")} hint={t("form.optional")} htmlFor="b-phone">
            <input id="b-phone" className={fInput} dir="ltr" inputMode="tel" {...register("phone")} />
          </Field>
          <Field label={t("form.location")} hint={t("form.optional")} htmlFor="b-loc">
            <input id="b-loc" className={fInput} dir="auto" {...register("location")} />
          </Field>
          <Field label={t("form.valid_until")} hint={t("form.algiers")} htmlFor="b-valid" error={err("valid_until")}>
            <input id="b-valid" type="datetime-local" className={fInput} dir="ltr" {...register("valid_until")} />
          </Field>
        </div>
      }
    />
  );
}
