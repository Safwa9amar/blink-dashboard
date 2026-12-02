"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Segmented } from "@/components/ui";
import { WILAYA_OPTIONS } from "@/features/pricing";
import { RANGE_KEYS } from "../lib/ranges";
import type { RangeKey } from "../types";

/** Range (and optionally wilaya) live in the URL, so a view can be shared and reloaded. */
export function RangeBar({
  range,
  wilaya,
  withWilaya = false,
  children,
}: {
  range: RangeKey;
  wilaya?: string;
  withWilaya?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("analytics");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const locale = useLocale();

  const go = (patch: Record<string, string>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 mb-5">
      <Segmented<RangeKey>
        options={RANGE_KEYS.map((k) => [k, t(`range.${k}`)] as [RangeKey, string])}
        value={range}
        onChange={(v) => go({ range: v })}
      />
      {withWilaya && (
        <select
          value={wilaya ?? ""}
          onChange={(e) => go({ wilaya: e.target.value })}
          aria-label={t("wilaya_label")}
          className="h-[34px] max-w-44 rounded-lg border border-border bg-card px-3 text-[13px] text-text"
        >
          <option value="">{t("all_wilayas")}</option>
          {WILAYA_OPTIONS.map((w) => (
            <option key={w.code} value={w.code}>
              {w.code} · {locale === "ar" ? w.name_ar : w.name}
            </option>
          ))}
        </select>
      )}
      <div className="ms-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
