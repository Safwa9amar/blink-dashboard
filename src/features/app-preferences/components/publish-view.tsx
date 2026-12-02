"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Badge, Button, Card, DashIcon, EmptyState, fInput } from "@/components/ui";
import { publishChanges } from "@/app/d/app-preferences/action";
import type { Change, ChangesPayload, ProblemEntry } from "../types";
import { dirFor, useProblemText } from "./use-format";
import { ConfirmDialog } from "./confirm-dialog";

const NOTE_MAX = 280;

type Outcome = { kind: "ok"; version: number } | { kind: "error"; message: string; problems?: ProblemEntry[] };

export function PublishView({ data, error }: { data: ChangesPayload; error?: string }) {
  const t = useTranslations("appPreferences");
  const problemText = useProblemText();
  const [confirm, setConfirm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm<{ note: string }>({ defaultValues: { note: "" } });

  const { changes } = data;
  const groups = useMemo(() => {
    const map = new Map<string, Change[]>();
    for (const c of changes) map.set(c.key, [...(map.get(c.key) ?? []), c]);
    return [...map.entries()];
  }, [changes]);
  const problemCount = changes.filter((c) => c.problem).length;
  const blocked = changes.length === 0 || problemCount > 0;

  async function run() {
    setPublishing(true);
    setConfirmError(null);
    const res = await publishChanges(data.live_version, getValues("note"));
    setPublishing(false);
    if (res.ok) {
      setConfirm(false);
      setOutcome({ kind: "ok", version: res.data.version });
      reset({ note: "" });
      return;
    }
    setConfirm(false);
    setOutcome({ kind: "error", message: res.error, problems: res.problems });
  }

  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-subtext">
        {data.live_version > 0 ? t("publish.live_version", { version: data.live_version }) : t("publish.no_release_yet")}
      </p>

      {outcome?.kind === "ok" && (
        <div role="status" className="rounded-lg bg-success-light px-3 py-2 text-[13px] text-success">
          {t("publish.published", { version: outcome.version })}
        </div>
      )}
      {outcome?.kind === "error" && (
        <div role="alert" className="rounded-lg bg-danger-light px-3 py-2 text-[13px] text-text">
          <p className="font-semibold text-danger">{outcome.message}</p>
          {outcome.problems?.length ? (
            <ul className="mt-1.5 list-disc ps-5 space-y-0.5">
              {outcome.problems.map((p, i) => (
                <li key={`${p.key}-${p.lang}-${i}`}>
                  <code dir="ltr">{p.key}</code> ({p.lang}): {problemText(p.problem)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}

      {changes.length === 0 ? (
        <EmptyState icon={<DashIcon name="check" className="w-10 h-10" />} title={t("publish.empty_title")} description={t("publish.empty_body")} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-text">{t("publish.count", { count: changes.length })}</h2>
            {problemCount > 0 && <Badge variant="danger">{t("publish.problem_count", { count: problemCount })}</Badge>}
          </div>
          {problemCount > 0 && <p className="text-[13px] text-danger">{t("publish.fix_first")}</p>}

          <div className="space-y-3">
            {groups.map(([key, list]) => (
              <Card key={key} padding={false} className="p-4">
                <code dir="ltr" className="text-[12.5px] font-semibold text-text break-all">
                  {key}
                </code>
                <ul className="mt-2 divide-y divide-border">
                  {list.map((c) => (
                    <li key={c.lang} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="mb-1.5 flex items-center gap-2">
                        <Badge variant="primary">{c.lang}</Badge>
                        {c.reset && <Badge variant="info">{t("publish.back_to_built_in")}</Badge>}
                      </div>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-subtext">{t("publish.before")}</p>
                          <p dir={dirFor(c.lang)} className="mt-0.5 rounded-lg bg-muted px-2.5 py-1.5 text-[13px] text-text whitespace-pre-wrap break-words">
                            {c.before}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-subtext">{t("publish.after")}</p>
                          <p dir={dirFor(c.lang)} className="mt-0.5 rounded-lg bg-success-light px-2.5 py-1.5 text-[13px] text-text whitespace-pre-wrap break-words">
                            {c.after}
                          </p>
                        </div>
                      </div>
                      {c.problem && (
                        <p role="alert" className="mt-1.5 text-xs text-danger">
                          {problemText(c.problem)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          <form onSubmit={handleSubmit(() => setConfirm(true))} noValidate className="max-w-xl">
            <label htmlFor="ap-note" className="block text-xs font-semibold text-text mb-2">
              {t("publish.note_label")}
              <span className="text-[11.5px] text-subtext font-normal ms-2">{t("publish.note_hint")}</span>
            </label>
            <input
              id="ap-note"
              className={fInput}
              placeholder={t("publish.note_placeholder")}
              aria-invalid={!!errors.note}
              {...register("note", { maxLength: { value: NOTE_MAX, message: t("publish.note_too_long", { max: NOTE_MAX }) } })}
            />
            {errors.note?.message && <p className="text-xs text-danger mt-1">{errors.note.message}</p>}
            <div className="mt-4">
              <Button type="submit" icon="send" disabled={blocked}>
                {t("publish.button")}
              </Button>
            </div>
          </form>
        </>
      )}

      <ConfirmDialog
        open={confirm}
        title={t("publish.confirm_title", { count: changes.length })}
        confirmLabel={t("publish.confirm")}
        loading={publishing}
        error={confirmError}
        onConfirm={run}
        onClose={() => setConfirm(false)}
      >
        <p>{t("publish.confirm_body", { count: changes.length })}</p>
        <p>{t("publish.confirm_hint")}</p>
      </ConfirmDialog>
    </div>
  );
}
