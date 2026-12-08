"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { setLocale as setLocaleAction } from "@/i18n/actions";
import { BlinkLogoSvg } from "./blink-logo";

export function ThemeToggle({ label = "Toggle theme" }: { label?: string }) {
  function toggle() {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch {}
  }

  // Both icons render; landing.css shows the one matching [data-theme] (no hydration flash).
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="lp-icon-btn">
      <svg className="lp-theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
      </svg>
      <svg className="lp-theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
      </svg>
    </button>
  );
}

const LOCALES = [
  { code: "en", label: "EN", name: "English" },
  { code: "fr", label: "FR", name: "Français" },
  { code: "ar", label: "AR", name: "العربية" },
] as const;

export function LangToggle({ label = "Language", className = "" }: { label?: string; className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function pick(code: (typeof LOCALES)[number]["code"]) {
    if (code === locale) return;
    startTransition(async () => {
      await setLocaleAction(code);
      router.refresh();
    });
  }

  return (
    <div role="group" aria-label={label} data-pending={isPending} className={`lp-seg ${className}`}>
      {LOCALES.map((l) => (
        <button key={l.code} type="button" lang={l.code} title={l.name} aria-pressed={l.code === locale} disabled={isPending} onClick={() => pick(l.code)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

export function MobileMenu({
  links,
  cta,
  menuLabel,
  langLabel,
}: {
  links: { label: string; href: string }[];
  cta: { label: string; href: string };
  menuLabel: string;
  langLabel: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button type="button" className="lp-icon-btn" aria-label={menuLabel} aria-expanded={open} aria-controls="lp-mobile-menu" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6 6 18"/> : <path d="M4 7h16M4 12h16M4 17h16"/>}
        </svg>
      </button>
      {open && (
        <div id="lp-mobile-menu" className="lp-menu-panel">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="lp-menu-link" onClick={() => setOpen(false)}>
              {l.label}
              <svg className="lp-flip w-4 h-4" style={{ color: "var(--ink-3)" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </a>
          ))}
          <div className="flex items-center justify-between gap-3 mt-5">
            <LangToggle label={langLabel} />
            <a href={cta.href} className="lp-btn lp-btn-sm btn-brand flex-1 max-w-[220px]" onClick={() => setOpen(false)}>{cta.label}</a>
          </div>
        </div>
      )}
    </div>
  );
}

export function QrGrid() {
  const [cells, setCells] = useState<boolean[]>([]);

  useEffect(() => {
    const N = 15;
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const result: boolean[] = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const inTL = r < 4 && c < 4;
        const inTR = r < 4 && c > N - 5;
        const inBL = r > N - 5 && c < 4;
        const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
        const on = !inTL && !inTR && !inBL && !inCenter && rnd() > 0.55;
        result.push(on);
      }
    }
    setCells(result);
  }, []);

  if (!cells.length) return <div className="w-[180px] h-[180px] mx-auto" />;

  return (
    <div className="qr-grid w-[180px] h-[180px] mx-auto">
      {cells.map((on, i) => <i key={i} className={on ? "" : "b"} />)}
      <span className="qr-corner qr-corner-tl" />
      <span className="qr-corner qr-corner-tr" />
      <span className="qr-corner qr-corner-bl" />
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white grid place-items-center rounded-[10px] z-[2] shadow-[0_0_0_4px_white]">
        <span className="brand-mark w-7 h-7 rounded-[7px]"><BlinkLogoSvg className="!w-3 !h-3.5" /></span>
      </span>
    </div>
  );
}
