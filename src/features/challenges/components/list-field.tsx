"use client";

import { useTranslations } from "next-intl";
import { Button, fInput } from "@/components/ui";

/** Editable list of short texts (redeem steps, terms). Always keeps at least one input. */
export function ListField({
  value,
  onChange,
  placeholder,
  addLabel,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  addLabel: string;
}) {
  const t = useTranslations("challenges");
  const items = value.length ? value : [""];
  const set = (i: number, s: string) => onChange(items.map((x, j) => (j === i ? s : x)));
  return (
    <div className="space-y-2">
      {items.map((s, i) => (
        <div key={i} className="flex gap-2 items-center">
          <span className="text-xs text-subtext w-5 text-center tabular-nums shrink-0">{i + 1}</span>
          <input className={fInput} value={s} onChange={(e) => set(i, e.target.value)} placeholder={placeholder} dir="auto" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t("form.remove_item")}
            disabled={items.length === 1 && s === ""}
            onClick={() => onChange(items.length === 1 ? [""] : items.filter((_, j) => j !== i))}
          >
            ×
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" icon="plus" onClick={() => onChange([...items, ""])}>
        {addLabel}
      </Button>
    </div>
  );
}
