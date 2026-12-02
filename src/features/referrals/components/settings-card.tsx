"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button, Card, Toggle, fInput } from "@/components/ui";
import { saveReferralSettings } from "@/app/d/referrals/action";
import {
  SETTINGS_MAX,
  settingsToForm,
  validateSettings,
  type ReferralSettings,
  type SettingsFormValues,
} from "../logic";

const resolver: Resolver<SettingsFormValues> = async (values) => {
  const errs = validateSettings(values);
  const keys = Object.keys(errs) as (keyof typeof errs)[];
  if (!keys.length) return { values, errors: {} };
  return { values: {}, errors: Object.fromEntries(keys.map((k) => [k, { type: "validate", message: errs[k] }])) as never };
};

const FIELDS = ["reward_amount", "discount_amount", "min_order"] as const;

export function SettingsCard({ settings, disabled }: { settings: ReferralSettings; disabled?: boolean }) {
  const t = useTranslations("referrals");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<SettingsFormValues>({
    defaultValues: settingsToForm(settings),
    resolver,
  });

  const onSubmit = handleSubmit((values) => {
    setMsg(null);
    start(async () => {
      const r = await saveReferralSettings(values);
      if (r.error === null) {
        setMsg({ kind: "ok", text: t("settings.saved") });
        router.refresh();
        return;
      }
      if ("fieldErrors" in r && r.fieldErrors) {
        for (const [k, m] of Object.entries(r.fieldErrors)) setError(k as (typeof FIELDS)[number], { message: m });
      }
      setMsg({ kind: "err", text: t(`errors.${r.error}` as never) });
    });
  });

  return (
    <Card title={t("settings.title")} description={t("settings.description")}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text">{t("settings.enabled")}</p>
            <p className="text-xs text-subtext">{t("settings.enabled_hint")}</p>
          </div>
          <Controller
            control={control}
            name="enabled"
            render={({ field }) => <Toggle on={field.value} onClick={() => field.onChange(!field.value)} label={t("settings.enabled")} disabled={disabled} />}
          />
        </div>

        {FIELDS.map((k) => (
          <div key={k}>
            <label htmlFor={`s-${k}`} className="block text-xs font-semibold text-text mb-1.5">
              {t(`settings.${k}` as never)}
              <span className="text-[11.5px] text-subtext font-normal ms-2">{tc("da")} · max {SETTINGS_MAX[k].toLocaleString()}</span>
            </label>
            <input id={`s-${k}`} className={fInput} inputMode="numeric" dir="ltr" disabled={disabled} {...register(k)} />
            {errors[k]?.message && <p className="text-danger text-xs mt-1">{t(`errors.${errors[k]?.message}` as never, { max: SETTINGS_MAX[k] } as never)}</p>}
          </div>
        ))}

        <p className="rounded-lg bg-info-light text-info text-xs px-3 py-2" role="note">
          {t("settings.new_only")}
        </p>
        {msg && (
          <p className={`text-sm ${msg.kind === "ok" ? "text-success" : "text-danger"}`} role={msg.kind === "ok" ? "status" : "alert"}>
            {msg.text}
          </p>
        )}
        <Button type="submit" loading={pending} disabled={disabled}>
          {t("settings.save")}
        </Button>
      </form>
    </Card>
  );
}
