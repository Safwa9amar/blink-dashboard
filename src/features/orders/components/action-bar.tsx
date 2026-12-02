"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Badge, Button } from "@/components/ui";
import { withdrawOfferAction } from "@/app/d/orders/action";
import {
  availableActions,
  formatCountdown,
  offerSecondsLeft,
  offerStatus,
  type CompensationOrder,
  type OrderContext,
} from "../staff";
import { CancelDialog } from "./cancel-dialog";
import { CompensateDialog, type CompensationItem } from "./compensate-dialog";
import { ContactDialog, type ContactEntry } from "./contact-dialog";
import { ErrorLine, useErrorText } from "./dialog-parts";
import { NoteDialog } from "./note-dialog";
import { OfferDialog } from "./offer-dialog";
import { StatusDialog } from "./status-dialog";

export type OrderDialog = "contact" | "status" | "compensate" | "cancel" | "offer" | "note";

/** Ticks once a second while a request is live (the countdown), else idle. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** The request line under the buttons: who was asked, the countdown and what happened. */
export function OfferLine({ ctx, riderName }: { ctx: OrderContext; riderName: string }) {
  const t = useTranslations("orders");
  const live = !!ctx.offer && !ctx.offer.declinedAt;
  const now = useNow(live);
  if (!ctx.offer || ctx.riderId) return null;
  const state = { riderId: ctx.offer.riderId, riderName, offeredAt: ctx.offer.offeredAt, declinedAt: ctx.offer.declinedAt };
  const status = offerStatus(state, now);
  if (!status) return null;
  const name = riderName || t("detail.unnamed");
  return (
    <p className="flex flex-wrap items-center gap-2 text-[13px] text-subtext" role="status">
      <Badge variant={status === "pending" ? "info" : status === "declined" ? "danger" : "warning"}>{t(`staff.offer.status.${status}`)}</Badge>
      {status === "pending"
        ? t("staff.offer.line_pending", { name, time: formatCountdown(offerSecondsLeft(state, now)) })
        : t(`staff.offer.line_${status}`, { name })}
    </p>
  );
}

/**
 * Contact / change status / compensation / cancel / offer / notes. A role without the right
 * (or an action that does not fit the order's state) gets no button at all.
 */
export function OrderActionBar({
  orderId,
  ctx,
  role,
  riderName,
  contacts,
  compensation,
  items,
  dialog,
  onDialog,
}: {
  orderId: string;
  ctx: OrderContext;
  role: string | null;
  riderName: string;
  contacts: ContactEntry[];
  compensation: CompensationOrder;
  items: CompensationItem[];
  dialog: OrderDialog | null;
  onDialog: (d: OrderDialog | null) => void;
}) {
  const t = useTranslations("orders");
  const router = useRouter();
  const errorText = useErrorText();
  const can = availableActions(ctx, role);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => onDialog(null);
  const done = () => {
    onDialog(null);
    router.refresh();
  };
  const withdraw = async () => {
    setWithdrawing(true);
    setError(null);
    const res = await withdrawOfferAction(orderId);
    setWithdrawing(false);
    if (res.ok) router.refresh();
    else setError(errorText(res.code, res.error));
  };

  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2.5" role="toolbar" aria-label={t("staff.actions")}>
        {can.contact && (
          <Button variant="secondary" icon="chat" onClick={() => onDialog("contact")}>
            {t("staff.contact.button")}
          </Button>
        )}
        {can.offer && (
          <Button variant="secondary" icon="bike" onClick={() => onDialog("offer")}>
            {t("staff.offer.button")}
          </Button>
        )}
        {can.withdraw && (
          <Button variant="secondary" icon="x" loading={withdrawing} onClick={() => void withdraw()}>
            {t("staff.offer.withdraw")}
          </Button>
        )}
        {can.changeStatus && (
          <Button variant="secondary" icon="activity" onClick={() => onDialog("status")}>
            {t("staff.status.button")}
          </Button>
        )}
        {can.compensate && (
          <Button variant="secondary" icon="gift" onClick={() => onDialog("compensate")}>
            {t("staff.compensate.button")}
          </Button>
        )}
        {can.note && (
          <Button variant="secondary" icon="pencil" onClick={() => onDialog("note")}>
            {t("staff.note.button")}
          </Button>
        )}
        {can.cancel && (
          <Button variant="danger" icon="x" onClick={() => onDialog("cancel")}>
            {t("staff.cancel.button")}
          </Button>
        )}
      </div>
      {can.contact && ctx.status === "searching" && (
        <div className="mt-2.5">
          <OfferLine ctx={ctx} riderName={riderName} />
        </div>
      )}
      <ErrorLine message={error} />

      {dialog === "contact" && <ContactDialog entries={contacts} onClose={close} />}
      {dialog === "offer" && can.offer && <OfferDialog orderId={orderId} status={ctx.status} onClose={close} onDone={done} />}
      {dialog === "status" && can.changeStatus && <StatusDialog orderId={orderId} ctx={ctx} onClose={close} onDone={done} />}
      {dialog === "cancel" && can.cancel && <CancelDialog orderId={orderId} status={ctx.status} checkout={ctx.checkoutId !== null} onClose={close} onDone={done} />}
      {dialog === "compensate" && can.compensate && (
        <CompensateDialog orderId={orderId} order={compensation} items={items} role={role} onClose={close} onDone={done} />
      )}
      {dialog === "note" && can.note && <NoteDialog orderId={orderId} onClose={close} onDone={done} />}
    </div>
  );
}
