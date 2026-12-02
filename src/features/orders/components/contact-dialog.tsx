"use client";

import { useTranslations } from "next-intl";
import { Button, DashIcon, Modal } from "@/components/ui";

export interface ContactEntry {
  key: string;
  label: string;
  name: string;
  phone: string;
}

/** Call links for everyone on the order. */
export function ContactDialog({ entries, onClose }: { entries: ContactEntry[]; onClose: () => void }) {
  const t = useTranslations("orders");
  return (
    <Modal open onClose={onClose} title={t("staff.contact.title")}>
      {entries.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-subtext">{t("staff.contact.none")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {entries.map((e) => (
            <li key={e.key} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-subtext">{e.label}</p>
                <p className="truncate text-[13px] font-semibold text-text">{e.name || "—"}</p>
                <p dir="ltr" className="text-start text-xs text-subtext">
                  {e.phone}
                </p>
              </div>
              <a
                href={`tel:${e.phone}`}
                aria-label={t("staff.contact.call_aria", { name: e.name || e.label })}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold text-text hover:bg-card-hover"
              >
                <DashIcon name="phone" className="h-4 w-4" />
                {t("staff.contact.call")}
              </a>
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
