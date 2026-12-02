"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Button, EmptyState, Modal } from "@/components/ui";
import { deletePerk, setPerkActive } from "@/app/d/challenges/action";
import type { PerkList } from "@/app/d/challenges/data";
import {
  STATUS_VARIANT,
  benefitStatus,
  challengeStatus,
  formatAlgiers,
  type Audience,
  type BenefitRow,
  type ChallengeRow,
  type TabSlug,
} from "../logic";
import { LoadError, PendingNotice } from "./notice";

type Target = { id: string; title: string; joined: number };

export function PerkListView({
  slug,
  audience,
  data,
}: {
  slug: TabSlug;
  audience: Audience;
  data: PerkList;
}) {
  const nowMs = data.nowMs;
  const t = useTranslations("challenges");
  const locale = useLocale();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Target | null>(null);

  const isChallenges = data.kind === "challenges";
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

  const newHref = `/challenges/${slug}/new`;
  const rowCount = data.rows.length;

  return (
    <div>
      {data.pending && <PendingNotice>{t("pending")}</PendingNotice>}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm text-subtext">{t(isChallenges ? "list_hint_challenges" : "list_hint_benefits", { audience: t(`audience.${audience}` as never) })}</p>
        {!data.pending && (
          <Link href={newHref} className="inline-flex items-center gap-2 h-[34px] px-3.5 rounded-lg text-[13px] font-semibold bg-primary hover:bg-primary-hover text-white">
            {t(isChallenges ? "new_challenge" : "new_benefit")}
          </Link>
        )}
      </div>
      {error && (
        <p className="mb-3 rounded-lg bg-danger-light text-danger text-sm px-3 py-2" role="alert">
          {t(`errors.${error}` as never)}
        </p>
      )}

      {data.error ? (
        <LoadError title={t("load_error")} detail={t("load_error_desc")} raw={data.error} />
      ) : rowCount === 0 ? (
        data.pending ? null : <EmptyState icon={<span>★</span>} title={t(isChallenges ? "empty_challenges" : "empty_benefits")} />
      ) : (
        <ul className="space-y-3">
          {data.kind === "challenges"
            ? data.rows.map((c) => (
                <ChallengeItem
                  key={c.id}
                  c={c}
                  slug={slug}
                  locale={locale}
                  nowMs={nowMs}
                  busy={busy}
                  onToggle={() => run(() => setPerkActive(slug, c.id, !c.is_active))}
                  onDelete={() => setToDelete({ id: c.id, title: c.title, joined: c.joined })}
                />
              ))
            : data.rows.map((b) => (
                <BenefitItem
                  key={b.id}
                  b={b}
                  slug={slug}
                  audience={audience}
                  locale={locale}
                  nowMs={nowMs}
                  busy={busy}
                  onToggle={() => run(() => setPerkActive(slug, b.id, !b.is_active))}
                  onDelete={() => setToDelete({ id: b.id, title: b.partner_name, joined: 0 })}
                />
              ))}
        </ul>
      )}

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title={t("delete_title")}>
        {toDelete && (
          <div className="space-y-4">
            <p className="text-sm text-text">{t("delete_confirm", { name: toDelete.title })}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setToDelete(null)}>
                {t("cancel")}
              </Button>
              <Button variant="danger" loading={busy} onClick={() => run(() => deletePerk(slug, toDelete.id), () => setToDelete(null))}>
                {t("actions.delete")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Actions({
  editHref,
  active,
  canDelete,
  busy,
  onToggle,
  onDelete,
  deleteHint,
}: {
  editHref: string;
  active: boolean;
  canDelete: boolean;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
  deleteHint: string;
}) {
  const t = useTranslations("challenges");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={editHref} className="inline-flex items-center h-8 px-3 rounded-lg text-[13px] font-semibold border border-border bg-card text-text hover:bg-card-hover">
        {t("actions.edit")}
      </Link>
      <Button size="sm" variant="secondary" disabled={busy} onClick={onToggle}>
        {t(active ? "actions.deactivate" : "actions.reactivate")}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy || !canDelete} onClick={onDelete} title={canDelete ? undefined : deleteHint}>
        {t("actions.delete")}
      </Button>
    </div>
  );
}

function Thumb({ url }: { url: string | null }) {
  return (
    <div
      className="w-14 h-14 rounded-lg border border-border bg-muted bg-cover bg-center shrink-0"
      style={url ? { backgroundImage: `url(${url})` } : undefined}
      aria-hidden
    />
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-[72px]">
      <p className="text-[11px] text-subtext">{label}</p>
      <p className="text-sm font-bold text-text tabular-nums">{value}</p>
    </div>
  );
}

function ChallengeItem({
  c,
  slug,
  locale,
  nowMs,
  busy,
  onToggle,
  onDelete,
}: {
  c: ChallengeRow;
  slug: TabSlug;
  locale: string;
  nowMs: number;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("challenges");
  const tc = useTranslations("common");
  const status = challengeStatus(c, nowMs);
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <Thumb url={c.image_url} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-text break-words" dir="auto">{c.title}</p>
            <Badge variant={STATUS_VARIANT[status]}>{t(`status.${status}` as never)}</Badge>
          </div>
          <p className="text-xs text-subtext mt-1">
            {formatAlgiers(c.starts_at, locale)} → {formatAlgiers(c.ends_at, locale)}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3">
            <Stat label={t("cols.reward")} value={`${c.reward_amount.toLocaleString(locale)} ${tc("da")}`} />
            <Stat label={t("cols.joined")} value={c.joined.toLocaleString(locale)} />
            <Stat label={t("cols.won")} value={c.won.toLocaleString(locale)} />
            <Stat label={t("cols.paid_out")} value={`${c.paid_out.toLocaleString(locale)} ${tc("da")}`} />
          </div>
        </div>
      </div>
      <div className="mt-3">
        <Actions
          editHref={`/challenges/${slug}/${c.id}`}
          active={c.is_active}
          canDelete={c.joined === 0}
          busy={busy}
          onToggle={onToggle}
          onDelete={onDelete}
          deleteHint={t("delete_blocked")}
        />
      </div>
    </li>
  );
}

function BenefitItem({
  b,
  slug,
  audience,
  locale,
  nowMs,
  busy,
  onToggle,
  onDelete,
}: {
  b: BenefitRow;
  slug: TabSlug;
  audience: Audience;
  locale: string;
  nowMs: number;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("challenges");
  const status = benefitStatus(b, nowMs);
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <Thumb url={b.image_url} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-text break-words" dir="auto">{b.partner_name}</p>
            <Badge variant={STATUS_VARIANT[status]}>{t(`status.${status}` as never)}</Badge>
            <Badge>{t(`categories.${audience}.${b.category}` as never)}</Badge>
          </div>
          <p className="text-sm text-text mt-1" dir="auto">{b.offer_text}</p>
          <p className="text-xs text-subtext mt-1">
            {b.valid_until ? t("valid_until_on", { date: formatAlgiers(b.valid_until, locale) }) : t("no_end")}
          </p>
        </div>
      </div>
      <div className="mt-3">
        <Actions
          editHref={`/challenges/${slug}/${b.id}`}
          active={b.is_active}
          canDelete
          busy={busy}
          onToggle={onToggle}
          onDelete={onDelete}
          deleteHint=""
        />
      </div>
    </li>
  );
}
