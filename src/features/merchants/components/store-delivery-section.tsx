"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button, FormRow } from "@/components/ui";
import { listMerchantStores, updateStoreDelivery, type MerchantStoreRow } from "@/app/d/merchants/action";

const INPUT =
  "w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/50";

// Lists the merchant's stores (any status) with a staff-only delivery editor each.
export function StoreDeliverySection({ merchantId }: { merchantId: string }) {
  const t = useTranslations("merchants");
  const [stores, setStores] = useState<MerchantStoreRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listMerchantStores(merchantId).then((r) => {
      if (!live) return;
      setStores(r.stores);
      if (r.error) setError(r.error === "Not authorized" ? t("delivery.not_authorized") : r.error);
    });
    return () => {
      live = false;
    };
  }, [merchantId, t]);

  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-text">{t("delivery.title")}</h3>
      <p className="text-xs text-subtext mt-1 mb-3">{t("delivery.help")}</p>
      {stores === null && <p className="text-sm text-subtext">{t("delivery.loading")}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {stores?.length === 0 && !error && <p className="text-sm text-subtext">{t("delivery.no_stores")}</p>}
      <div className="space-y-3">
        {stores?.map((s) => (
          <StoreDeliveryForm key={s.id} store={s} />
        ))}
      </div>
    </section>
  );
}

function StoreDeliveryForm({ store }: { store: MerchantStoreRow }) {
  const t = useTranslations("merchants");
  const [fee, setFee] = useState(String(store.delivery_fee));
  const [min, setMin] = useState(String(store.min_order));
  const [time, setTime] = useState(store.delivery_time ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const r = await updateStoreDelivery(store.id, { delivery_fee: fee, min_order: min, delivery_time: time });
      if (!r.error) return setMsg({ ok: true, text: t("delivery.saved") });
      if (r.error === "invalid") {
        const key = r.field === "delivery_fee" ? "err_fee" : r.field === "min_order" ? "err_min" : "err_time";
        return setMsg({ ok: false, text: t(`delivery.${key}`) });
      }
      setMsg({ ok: false, text: r.error === "Not authorized" ? t("delivery.not_authorized") : r.error });
    });
  }

  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-medium text-text mb-3">
        {store.name}
        {store.status && <span className="text-xs text-subtext ms-2">{store.status}</span>}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormRow label={t("delivery.fee")} hint={t("delivery.fee_hint")} htmlFor={`fee-${store.id}`} className="mb-0">
          <input id={`fee-${store.id}`} inputMode="decimal" dir="ltr" className={INPUT} value={fee} onChange={(e) => setFee(e.target.value)} />
        </FormRow>
        <FormRow label={t("delivery.min_order")} hint={t("delivery.min_order_hint")} htmlFor={`min-${store.id}`} className="mb-0">
          <input id={`min-${store.id}`} inputMode="decimal" dir="ltr" className={INPUT} value={min} onChange={(e) => setMin(e.target.value)} />
        </FormRow>
        <FormRow label={t("delivery.time")} hint={t("delivery.time_hint")} htmlFor={`time-${store.id}`} className="mb-0">
          <input id={`time-${store.id}`} dir="ltr" maxLength={20} placeholder="15-25" className={INPUT} value={time} onChange={(e) => setTime(e.target.value)} />
        </FormRow>
      </div>
      <p className="text-[11.5px] text-subtext mt-2">{t("delivery.fee_note")}</p>
      <div className="flex items-center justify-end gap-3 mt-2">
        {msg && <span className={`text-xs ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
        <Button variant="primary" size="sm" loading={pending} onClick={save}>
          {t("delivery.save")}
        </Button>
      </div>
    </div>
  );
}
