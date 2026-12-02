"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Badge, Button, DashIcon, EmptyState } from "@/components/ui";
import { restoreRelease } from "@/app/d/app-preferences/action";
import type { Release, ReleasesPayload } from "../types";
import { useWhen } from "./use-format";
import { ConfirmDialog } from "./confirm-dialog";
import { Pager } from "./pager";

export function HistoryView({ data, error }: { data: ReleasesPayload; error?: string }) {
  const t = useTranslations("appPreferences");
  const when = useWhen();
  const router = useRouter();
  const pathname = usePathname();
  const [target, setTarget] = useState<Release | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    if (!target) return;
    setBusy(true);
    setDialogError(null);
    const res = await restoreRelease(target.version, data.live_version);
    setBusy(false);
    if (res.ok) {
      setTarget(null);
      setNotice({ ok: true, text: t("history.restored", { from: target.version, version: res.data.version }) });
      return;
    }
    setTarget(null);
    setNotice({ ok: false, text: res.error });
  }

  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }
  if (data.releases.length === 0) {
    return <EmptyState icon={<DashIcon name="clock" className="w-10 h-10" />} title={t("history.empty_title")} description={t("history.empty_body")} />;
  }

  return (
    <div>
      {notice && (
        <div role={notice.ok ? "status" : "alert"} className={`mb-4 rounded-lg px-3 py-2 text-[13px] ${notice.ok ? "bg-success-light text-success" : "bg-danger-light text-danger"}`}>
          {notice.text}
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-start text-[11px] uppercase tracking-wide text-subtext">
              <th className="px-4 py-2.5 text-start font-semibold">{t("history.version")}</th>
              <th className="px-4 py-2.5 text-start font-semibold">{t("history.when")}</th>
              <th className="px-4 py-2.5 text-start font-semibold">{t("history.who")}</th>
              <th className="px-4 py-2.5 text-start font-semibold">{t("history.note")}</th>
              <th className="px-4 py-2.5 text-start font-semibold">{t("history.texts")}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {data.releases.map((r) => {
              const live = r.version === data.live_version;
              return (
                <tr key={r.version} className="border-t border-border align-top">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-semibold text-text">v{r.version}</span>{" "}
                    {live && <Badge variant="success">{t("history.live")}</Badge>}
                    {r.restored_from !== null && <p className="mt-0.5 text-[12px] text-subtext">{t("history.restored_from", { version: r.restored_from })}</p>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-text">{when(r.published_at)}</td>
                  <td className="px-4 py-3 text-text">{r.published_by ?? t("history.unknown")}</td>
                  <td className="px-4 py-3 text-text max-w-sm break-words">{r.note ?? <span className="text-subtext">—</span>}</td>
                  <td className="px-4 py-3 text-text">{r.entry_count}</td>
                  <td className="px-4 py-3 text-end">
                    <Button size="xs" variant="secondary" disabled={live} onClick={() => { setDialogError(null); setTarget(r); }}>
                      {t("history.restore")}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager
        pagination={data.pagination}
        onPage={(p) => router.replace(p > 1 ? `${pathname}?page=${p}` : pathname)}
      />

      <ConfirmDialog
        open={!!target}
        title={t("history.restore_title", { version: target?.version ?? 0 })}
        confirmLabel={t("history.restore_confirm")}
        loading={busy}
        error={dialogError}
        onConfirm={run}
        onClose={() => setTarget(null)}
      >
        <p>{t("history.restore_body", { version: target?.version ?? 0 })}</p>
        <p className="font-semibold text-text">{t("history.restore_discards")}</p>
        <p>{t("history.restore_hint")}</p>
      </ConfirmDialog>
    </div>
  );
}
