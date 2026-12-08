"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Badge, Button, EmptyState, Modal, fInput } from "@/components/ui";
import { deleteTutorial, saveTutorial, setTutorialActive } from "@/app/d/tutorials/action";
import type { TutorialList } from "@/app/d/tutorials/data";
import {
  DEFAULT_TUTORIAL_FORM,
  TUTORIAL_ROLES,
  formatDuration,
  thumbnailUrl,
  tutorialToForm,
  validateTutorialForm,
  type TutorialFormValues,
  type TutorialRow,
} from "../logic";

type Editing = { id: string | null; values: TutorialFormValues } | null;

export function TutorialsView({ data }: { data: TutorialList }) {
  const t = useTranslations("tutorials");
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [toDelete, setToDelete] = useState<TutorialRow | null>(null);

  const byRole = useMemo(
    () => TUTORIAL_ROLES.map((role) => ({ role, rows: data.rows.filter((r) => r.role === role) })),
    [data.rows]
  );

  const run = (fn: () => Promise<{ error: string | null }>, after?: () => void) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else {
        after?.();
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      {data.pending && (
        <p className="rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning" role="status">
          {t("pending")}
        </p>
      )}
      {data.error && (
        <p className="rounded-lg bg-danger-light text-danger text-sm px-3 py-2" role="alert">
          {t("load_error")}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-danger-light text-danger text-sm px-3 py-2" role="alert">
          {t(`errors.${error}` as never)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-subtext">{t("hint")}</p>
        {!data.pending && (
          <Button onClick={() => setEditing({ id: null, values: DEFAULT_TUTORIAL_FORM })}>{t("new")}</Button>
        )}
      </div>

      {byRole.map(({ role, rows }) => (
        <section key={role} aria-labelledby={`tut-${role}`}>
          <h2 id={`tut-${role}`} className="text-sm font-bold text-text mb-2">
            {t(`roles.${role}` as never)}
          </h2>
          {rows.length === 0 ? (
            <EmptyState title={t("empty")} description={t("empty_hint")} />
          ) : (
            <ul className="space-y-2">
              {rows.map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbnailUrl(v.youtube_id)} alt="" className="w-24 h-14 rounded-lg object-cover bg-card-hover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text truncate" dir="auto">
                      {v.sort_order}. {v.title.en}
                    </p>
                    <p className="text-xs text-subtext" dir="ltr">
                      {v.youtube_id}
                      {v.duration_seconds ? ` · ${formatDuration(v.duration_seconds)}` : ""}
                    </p>
                  </div>
                  <Badge variant={v.is_active ? "success" : "warning"}>{t(v.is_active ? "active" : "hidden")}</Badge>
                  <div className="flex gap-1.5 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ id: v.id, values: tutorialToForm(v) })}>
                      {t("edit")}
                    </Button>
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => setTutorialActive(v.id, !v.is_active))}>
                      {t(v.is_active ? "hide" : "show")}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setToDelete(v)}>
                      {t("delete")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t("edit_title") : t("new")} widthClassName="max-w-2xl">
        {editing && (
          <TutorialForm
            key={editing.id ?? "new"}
            defaults={editing.values}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSubmit={(values, onFieldErrors) =>
              start(async () => {
                setError(null);
                const r = await saveTutorial(editing.id, values);
                if (r.error === null) {
                  setEditing(null);
                  router.refresh();
                } else if ("fieldErrors" in r && r.fieldErrors) onFieldErrors(r.fieldErrors);
                else setError(r.error);
              })
            }
          />
        )}
      </Modal>

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title={t("delete_title")}>
        {toDelete && (
          <div className="space-y-4">
            <p className="text-sm text-text">{t("delete_confirm", { name: toDelete.title.en })}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setToDelete(null)}>
                {t("cancel")}
              </Button>
              <Button variant="danger" loading={busy} onClick={() => run(() => deleteTutorial(toDelete.id), () => setToDelete(null))}>
                {t("delete")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function TutorialForm({
  defaults,
  busy,
  onCancel,
  onSubmit,
}: {
  defaults: TutorialFormValues;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (v: TutorialFormValues, fieldErrors: (e: Record<string, string>) => void) => void;
}) {
  const t = useTranslations("tutorials");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TutorialFormValues>({
    defaultValues: defaults,
    resolver: async (values) => {
      const errs = validateTutorialForm(values);
      const keys = Object.keys(errs) as (keyof TutorialFormValues)[];
      if (!keys.length) return { values, errors: {} };
      return { values: {}, errors: Object.fromEntries(keys.map((k) => [k, { type: "validate", message: errs[k] }])) as never };
    },
  });
  const err = (k: keyof TutorialFormValues) => errors[k]?.message as string | undefined;
  const field = (k: keyof TutorialFormValues, label: string, opts: { dir?: "ltr" | "auto"; hint?: string; wide?: boolean } = {}) => (
    <div className={opts.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`tf-${k}`} className="block text-xs font-semibold text-text mb-1.5">
        {label}
        {opts.hint && <span className="text-[11.5px] text-subtext font-normal ms-2">{opts.hint}</span>}
      </label>
      <input id={`tf-${k}`} className={fInput} dir={opts.dir ?? "auto"} {...register(k)} />
      {err(k) && <p className="text-danger text-xs mt-1">{t(`errors.${err(k)}` as never)}</p>}
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={handleSubmit((v) =>
        onSubmit(v, (fe) => {
          for (const [k, m] of Object.entries(fe)) setError(k as keyof TutorialFormValues, { message: m });
        })
      )}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tf-role" className="block text-xs font-semibold text-text mb-1.5">
            {t("form.role")}
          </label>
          <select id="tf-role" className={fInput} {...register("role")}>
            {TUTORIAL_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}` as never)}
              </option>
            ))}
          </select>
        </div>
        {field("sort_order", t("form.order"), { dir: "ltr" })}
        {field("youtube", t("form.youtube"), { dir: "ltr", hint: t("form.youtube_hint"), wide: true })}
        {field("title_en", t("form.title_en"))}
        {field("title_fr", t("form.title_fr"))}
        {field("title_ar", t("form.title_ar"))}
        {field("duration", t("form.duration"), { dir: "ltr", hint: t("form.duration_hint") })}
        {field("description_en", t("form.description_en"), { wide: true })}
        {field("description_fr", t("form.description_fr"), { wide: true })}
        {field("description_ar", t("form.description_ar"), { wide: true })}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={busy}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
