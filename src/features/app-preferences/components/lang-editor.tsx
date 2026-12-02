"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Badge, Button, fInput } from "@/components/ui";
import { resetText, saveText } from "@/app/d/app-preferences/action";
import { comparePlaceholders, extractPlaceholders, hasNesting, MAX_TEXT_LENGTH } from "../placeholders";
import { warningsFor } from "../warnings";
import type { AppLang, TranslationRow } from "../types";
import { dirFor, useProblemText, useWhen } from "./use-format";
import { Flags } from "./status-badges";

type Values = { value: string };

/** One language of one text: its own form (react-hook-form), built-in text, placeholders, warnings, Save draft / Reset. */
export function LangEditor({ row, lang, onRow }: { row: TranslationRow; lang: AppLang; onRow: (row: TranslationRow) => void }) {
  const t = useTranslations("appPreferences");
  const problemText = useProblemText();
  const when = useWhen();
  const cell = row.langs[lang];
  const builtIn = cell.built_in;
  const draft = cell.draft;
  const dir = dirFor(lang);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ mode: "onChange", defaultValues: { value: draft?.value ?? builtIn ?? "" } });
  const value = useWatch({ control, name: "value" }) ?? "";

  const [busy, setBusy] = useState<"save" | "reset" | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<"saved" | "reset" | null>(null);
  const [conflict, setConflict] = useState<TranslationRow | null>(null);

  // Not editable: this language has no such key in the app.
  if (builtIn === null) {
    return (
      <section className="rounded-xl border border-border bg-card p-3">
        <LangHeader lang={lang} />
        <p className="text-[13px] text-subtext">{t("editor.not_editable")}</p>
      </section>
    );
  }

  const locked = row.removed;
  const wanted = extractPlaceholders(builtIn);
  const warnings = warningsFor(row, lang, value);
  const theirs = conflict ? (conflict.langs[lang].draft?.value ?? conflict.langs[lang].built_in ?? "") : "";

  function validate(v: string) {
    if (!v.trim()) return t("problems.blank");
    if (v.length > MAX_TEXT_LENGTH) return t("problems.too_long");
    if (hasNesting(v)) return t("problems.nesting");
    const { missing, extra } = comparePlaceholders(builtIn as string, v);
    if (missing.length || extra.length) return problemText({ code: "placeholders", missing, extra });
    return true;
  }

  async function save(v: string) {
    setServerError(null);
    setSaved(null);
    setBusy("save");
    const res = await saveText(row.key, lang, v, draft?.updated_at ?? null);
    setBusy(null);
    if (res.ok) {
      onRow(res.data);
      setConflict(null);
      reset({ value: res.data.langs[lang].draft?.value ?? res.data.langs[lang].built_in ?? v });
      setSaved("saved");
      return;
    }
    if (res.code === "stale" && res.row) {
      onRow(res.row);
      setConflict(res.row);
      return;
    }
    setServerError(res.problem ? problemText(res.problem) : res.error);
  }

  async function doReset() {
    if (!draft) return;
    setServerError(null);
    setSaved(null);
    setBusy("reset");
    const res = await resetText(row.key, lang, draft.updated_at);
    setBusy(null);
    if (res.ok) {
      onRow(res.data);
      setConflict(null);
      reset({ value: res.data.langs[lang].built_in ?? builtIn ?? "" });
      setSaved("reset");
      return;
    }
    if (res.code === "stale" && res.row) {
      onRow(res.row);
      setConflict(res.row);
      return;
    }
    setServerError(res.error);
  }

  const id = `ap-${lang}`;
  return (
    <section className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2.5">
      <LangHeader lang={lang} flags={{ unpublished: cell.unpublished, builtInChanged: cell.built_in_changed }} />

      <form onSubmit={handleSubmit((v) => save(v.value))} noValidate className="flex flex-col gap-2.5">
        <textarea
          id={id}
          dir={dir}
          rows={4}
          disabled={locked}
          aria-label={t(`lang.${lang}`)}
          aria-invalid={!!errors.value}
          className={`${fInput} resize-y min-h-[88px]`}
          {...register("value", { validate })}
        />
        {errors.value?.message && (
          <p role="alert" className="text-xs text-danger">
            {errors.value.message}
          </p>
        )}

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-subtext">{t("editor.built_in")}</p>
          <p dir={dir} className="text-[13px] text-text bg-muted rounded-lg px-2.5 py-1.5 mt-1 whitespace-pre-wrap break-words">
            {builtIn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-subtext">
          <span>{t("editor.placeholders")}</span>
          {wanted.length ? (
            wanted.map((p) => (
              <code dir="ltr" key={p} className="px-1.5 py-0.5 rounded bg-muted text-text">{`{{${p}}}`}</code>
            ))
          ) : (
            <span>{t("editor.no_placeholders")}</span>
          )}
        </div>

        {cell.unpublished && (
          <p className="text-[12px] text-subtext">
            {t("editor.live_now")}{" "}
            <span dir={dir} className="text-text">
              {cell.live ?? builtIn}
            </span>
          </p>
        )}
        {draft && (
          <p className="text-[12px] text-subtext">
            {draft.updated_by ? t("editor.last_edit_by", { when: when(draft.updated_at), who: draft.updated_by }) : t("editor.last_edit", { when: when(draft.updated_at) })}
          </p>
        )}

        {warnings.includes("too_long") && <Notice>{t("warnings.too_long")}</Notice>}
        {warnings.includes("others_edited") && <Notice>{t("warnings.others_edited")}</Notice>}
        {warnings.includes("built_in_changed") && draft && (
          <Notice>
            <p>{t("warnings.built_in_changed")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="xs" variant="secondary" disabled={!!busy || locked} onClick={() => save(draft.value)}>
                {t("warnings.keep_mine")}
              </Button>
              <Button type="button" size="xs" variant="secondary" disabled={!!busy} onClick={doReset}>
                {t("warnings.use_built_in")}
              </Button>
            </div>
          </Notice>
        )}

        {conflict && (
          <div role="alert" className="rounded-lg border border-danger/40 bg-danger-light px-3 py-2 text-[12.5px] text-text">
            <p className="font-semibold">{t("conflict.title")}</p>
            <p className="text-subtext mt-0.5">{t("conflict.body")}</p>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtext">
              {t("conflict.theirs")}
              {conflict.langs[lang].draft?.updated_by ? ` · ${conflict.langs[lang].draft?.updated_by}` : ""}
            </p>
            <p dir={dir} className="mt-1 rounded bg-card px-2 py-1 whitespace-pre-wrap break-words">
              {theirs}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => {
                  setValue("value", theirs, { shouldDirty: false, shouldValidate: true });
                  reset({ value: theirs });
                  setConflict(null);
                }}
              >
                {t("conflict.use_theirs")}
              </Button>
              <Button type="button" size="xs" disabled={!!busy} onClick={handleSubmit((v) => save(v.value))}>
                {t("conflict.keep_mine")}
              </Button>
            </div>
          </div>
        )}

        {serverError && (
          <p role="alert" className="text-xs text-danger">
            {serverError}
          </p>
        )}
        {saved && !isDirty && <p className="text-xs text-success">{saved === "saved" ? t("editor.saved") : t("editor.reset_done")}</p>}

        <div className="flex flex-wrap gap-2 pt-0.5">
          <Button type="submit" size="sm" loading={busy === "save" || isSubmitting} disabled={locked || !isDirty || !!busy}>
            {t("editor.save")}
          </Button>
          <Button type="button" size="sm" variant="secondary" loading={busy === "reset"} disabled={!draft || !!busy} onClick={doReset}>
            {t("editor.reset")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function LangHeader({ lang, flags }: { lang: AppLang; flags?: { unpublished: boolean; builtInChanged: boolean } }) {
  const t = useTranslations("appPreferences");
  return (
    <header className="flex flex-wrap items-center gap-1.5">
      <h4 className="text-[13px] font-semibold text-text">{t(`lang.${lang}`)}</h4>
      <Badge>{lang}</Badge>
      {flags && <Flags unpublished={flags.unpublished} builtInChanged={flags.builtInChanged} />}
    </header>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg bg-warning-light px-3 py-2 text-[12.5px] text-text">{children}</div>;
}
