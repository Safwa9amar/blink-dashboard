"use client";

import { useTranslations } from "next-intl";
import { ORDER_TABS, type OrderCounts, type OrderTab } from "../list";

/** Active / needs attention / delivered / canceled / all, with live counts on the first two. */
export function OrderTabs({ value, onChange, counts }: { value: OrderTab; onChange: (tab: OrderTab) => void; counts: OrderCounts | null }) {
  const t = useTranslations("orders");
  const count = (tab: OrderTab) => (tab === "active" ? counts?.active : tab === "attention" ? counts?.attention : undefined);
  return (
    <div role="tablist" aria-label={t("list.tabs_label")} className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
      {ORDER_TABS.map((tab) => {
        const on = value === tab;
        const n = count(tab);
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(tab)}
            className={`-mb-px inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${on ? "border-primary text-primary" : "border-transparent text-subtext hover:text-text"}`}
          >
            {t(`list.tabs.${tab}`)}
            {n !== undefined && <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${tab === "attention" && n > 0 ? "bg-danger-light text-danger" : "bg-muted text-subtext"}`}>{n}</span>}
          </button>
        );
      })}
    </div>
  );
}
