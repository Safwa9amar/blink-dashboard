"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge, Button, Modal } from "@/components/ui";
import { offerAction, ridersAction } from "@/app/d/orders/action";
import type { OfferRider, StaffErrorCode } from "../staff";
import { ErrorLine, useErrorText } from "./dialog-parts";

const POLL_MS = 10_000;
const AVAILABILITY = { available: "success", busy: "warning", offline: "default" } as const;

/** The live rider list (nearest first) and a one-click request. The rider accepts in the app. */
export function OfferDialog({ orderId, status, onClose, onDone }: { orderId: string; status: string; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("orders");
  const errorText = useErrorText();
  const [riders, setRiders] = useState<OfferRider[] | null>(null);
  const [failure, setFailure] = useState<{ code: StaffErrorCode; error?: string } | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const error = failure ? errorText(failure.code, failure.error) : null;

  useEffect(() => {
    let alive = true;
    const run = () =>
      void ridersAction(orderId).then((res) => {
        if (!alive) return;
        if (res.ok) {
          setRiders(res.data);
          setFailure(null);
        } else setFailure({ code: res.code, error: res.error });
      });
    run();
    const id = setInterval(run, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [orderId]);

  const send = async (riderId: string) => {
    setSending(riderId);
    setFailure(null);
    const res = await offerAction(orderId, { riderId, expectedStatus: status });
    setSending(null);
    if (res.ok) return onDone();
    setFailure({ code: res.code, error: res.error });
  };

  return (
    <Modal open onClose={onClose} title={t("staff.offer.title")} widthClassName="max-w-lg">
      <p className="mb-3 text-[13px] text-subtext">{t("staff.offer.body")}</p>
      <ErrorLine message={error} />
      {riders === null && !error ? (
        <p className="py-8 text-center text-[13px] text-subtext" role="status">
          {t("staff.offer.loading")}
        </p>
      ) : riders && riders.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-subtext">{t("staff.offer.none")}</p>
      ) : (
        <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {(riders ?? []).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-[13px] font-semibold text-text">{r.name || t("detail.unnamed")}</p>
                <p className="text-xs text-subtext tabular-nums">
                  {[
                    r.rating !== null ? `★ ${r.rating.toFixed(1)}` : null,
                    r.distanceKm !== null ? t("detail.km", { n: r.distanceKm }) : null,
                    r.etaMin !== null ? t("detail.minutes", { n: r.etaMin }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={AVAILABILITY[r.availability]}>{t(`staff.offer.availability.${r.availability}`)}</Badge>
                {r.requested && <Badge variant="info">{t("staff.offer.requested")}</Badge>}
                {r.declined && <Badge variant="danger">{t("staff.offer.declined")}</Badge>}
              </div>
              <Button
                size="sm"
                loading={sending === r.id}
                disabled={sending !== null || r.availability !== "available" || r.requested}
                onClick={() => void send(r.id)}
                aria-label={t("staff.offer.send_aria", { name: r.name })}
              >
                {t("staff.offer.send")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          {t("staff.close")}
        </Button>
      </div>
    </Modal>
  );
}
