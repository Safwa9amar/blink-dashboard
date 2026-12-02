"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, fInput } from "@/components/ui";
import { formatPages, parsePages, type PageRange } from "../pages";

/** "Go to page": 12 starts there, 10-15 shows only those pages, empty shows everything. */
export function PageJump({ value, pages, onChange }: { value: PageRange; pages: number; onChange: (r: PageRange) => void }) {
  const t = useTranslations("appPreferences.translations");
  const current = formatPages(value);
  const [text, setText] = useState(current);
  const [prev, setPrev] = useState(current);
  const [error, setError] = useState<string | null>(null);
  if (prev !== current) {
    setPrev(current);
    setText(current);
    setError(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = parsePages(text);
    if (!r) return setError(t("pages_invalid"));
    if (r.from > pages) return setError(t("pages_too_high", { pages }));
    setError(null);
    onChange({ from: r.from, to: r.to === null ? null : Math.min(r.to, pages) });
  }

  return (
    <form onSubmit={submit} noValidate className="flex items-center gap-2">
      <label htmlFor="ap-pages" className="text-[13px] text-subtext whitespace-nowrap">
        {t("pages_label")}
      </label>
      <input
        id="ap-pages"
        dir="ltr"
        inputMode="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="12, 10-15"
        aria-invalid={!!error}
        aria-describedby={error ? "ap-pages-error" : undefined}
        className={`${fInput} !w-28`}
      />
      <Button type="submit" size="sm" variant="secondary">
        {t("pages_go")}
      </Button>
      {error && (
        <span id="ap-pages-error" role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </form>
  );
}
