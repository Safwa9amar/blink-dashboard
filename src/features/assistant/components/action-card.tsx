"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge, Button, DashIcon, Spinner } from "@/components/ui";
import { previewSections, type PreviewRow } from "../action-preview";
import type { AssistantAction } from "../types";

export type DecideFn = (actionId: string, decision: "confirm" | "cancel") => Promise<string | null>;

const KNOWN_ERRORS = new Set(["writes_disabled", "forbidden", "rate_limited", "not_found"]);

function Rows({ rows }: { rows: PreviewRow[] }) {
  return (
    <dl dir="ltr" className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-start text-[12px]">
      {rows.map((r) => (
        <div key={r.key} className="contents">
          <dt className="truncate font-mono text-subtext">{r.key}</dt>
          <dd className="break-words text-text">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ActionCard({ action, onDecide }: { action: AssistantAction; onDecide: DecideFn }) {
  const t = useTranslations("assistant.action");
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { current, would, effects, other } = previewSections(action.preview);

  const decide = async (decision: "confirm" | "cancel") => {
    setBusy(decision);
    setError(null);
    const code = await onDecide(action.id, decision);
    setBusy(null);
    if (code) setError(KNOWN_ERRORS.has(code) ? t(`errors.${code}` as "errors.forbidden") : t("errors.generic"));
  };

  const pending = action.status === "pending";
  return (
    <div
      className={`mt-2 rounded-xl border p-3 ${
        pending ? (action.destructive ? "border-danger/40 bg-danger-light/40" : "border-warning/40 bg-warning-light/40") : "border-border bg-muted/40"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-subtext">{t("proposed")}</div>
          <div dir="ltr" lang="en" className="text-start text-[13px] font-semibold text-text">
            {action.title}
          </div>
        </div>
        {action.destructive && <Badge variant="danger">{t("destructive")}</Badge>}
      </div>

      {action.reason && (
        <p className="mt-1.5 text-[12px] text-subtext">
          <span className="font-semibold text-text">{t("reason")}</span> <span dir="auto">{action.reason}</span>
        </p>
      )}

      {current.length > 0 && (
        <div className="mt-2">
          <div className="mb-0.5 text-[11px] font-semibold text-subtext">{t("now")}</div>
          <Rows rows={current} />
        </div>
      )}
      {would.length > 0 && (
        <div className="mt-2">
          <div className="mb-0.5 text-[11px] font-semibold text-subtext">{t("will_change")}</div>
          <Rows rows={would} />
        </div>
      )}
      {other.length > 0 && (
        <div className="mt-2">
          <Rows rows={other} />
        </div>
      )}
      {effects.length > 0 && (
        <div className="mt-2">
          <div className="mb-0.5 text-[11px] font-semibold text-subtext">{t("side_effects")}</div>
          <ul dir="ltr" lang="en" className="list-disc ps-4 text-start text-[12px] text-text">
            {effects.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3">
        {action.status === "pending" && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="xs"
              variant={action.destructive ? "danger" : "primary"}
              icon="check"
              loading={busy === "confirm"}
              disabled={busy !== null}
              onClick={() => void decide("confirm")}
            >
              {t("confirm")}
            </Button>
            <Button size="xs" variant="secondary" loading={busy === "cancel"} disabled={busy !== null} onClick={() => void decide("cancel")}>
              {t("cancel")}
            </Button>
            <span className="text-[11px] text-subtext">{t("nothing_yet")}</span>
          </div>
        )}
        {action.status === "applying" && (
          <span className="inline-flex items-center gap-1.5 text-xs text-subtext">
            <Spinner className="h-3.5 w-3.5" />
            {t("applying")}
          </span>
        )}
        {action.status === "applied" && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
            <DashIcon name="check" className="h-3.5 w-3.5" />
            {t("applied")}
          </span>
        )}
        {action.status === "failed" && (
          <p className="text-xs text-danger">
            <span className="font-semibold">{t("failed")}</span>{" "}
            {action.error && (
              <span dir="ltr" lang="en">
                {action.error}
              </span>
            )}
          </p>
        )}
        {action.status === "cancelled" && <span className="text-xs text-subtext">{t("cancelled")}</span>}
        {error && (
          <p role="alert" className="mt-1.5 text-xs text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** Cards for every action of one answer, plus "Confirm all" when several are pending. */
export function ActionList({ actions, onDecide }: { actions: AssistantAction[]; onDecide: DecideFn }) {
  const t = useTranslations("assistant.action");
  const [running, setRunning] = useState(false);
  if (actions.length === 0) return null;
  const pending = actions.filter((a) => a.status === "pending");

  const confirmAll = async () => {
    setRunning(true);
    // One at a time: each is applied and checked on its own.
    for (const a of pending) await onDecide(a.id, "confirm");
    setRunning(false);
  };

  return (
    <div>
      {actions.map((a) => (
        <ActionCard key={a.id} action={a} onDecide={onDecide} />
      ))}
      {pending.length > 1 && (
        <div className="mt-2">
          <Button size="xs" variant="outline" icon="check" loading={running} disabled={running} onClick={() => void confirmAll()}>
            {t("confirm_all", { count: pending.length })}
          </Button>
        </div>
      )}
    </div>
  );
}
