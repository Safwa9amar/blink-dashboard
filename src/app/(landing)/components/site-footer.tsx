import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BlinkLogoSvg } from "../blink-logo";
import { SOCIAL } from "./icons";

export async function SiteFooter() {
  const nav = await getTranslations("landing.nav");
  const svc = await getTranslations("landing.services");
  const ft = await getTranslations("landing.footer");

  const cols = [
    { title: ft("product"), links: [
      { label: nav("rides"), href: "/rides" },
      { label: nav("marketplace"), href: "/marketplace" },
      { label: svc("courier_title").replace(/[.。]$/, ""), href: "/courier" },
      { label: ft("blink_pay"), href: "/blink-pay" },
    ]},
    { title: ft("drivers_col"), links: [
      { label: ft("drive_with"), href: "/drive" },
      { label: ft("earnings_calc"), href: "/earnings-calculator" },
      { label: ft("driver_app"), href: "/driver-app" },
      { label: ft("driver_hub"), href: "/driver-hub" },
    ]},
    { title: ft("company"), links: [
      { label: ft("about"), href: "/about" },
      { label: ft("careers"), href: "/careers" },
      { label: nav("for_business"), href: "/for-business" },
      { label: ft("press"), href: "/press" },
    ]},
    { title: ft("help"), links: [
      { label: ft("support_center"), href: "/support" },
      { label: ft("safety"), href: "/safety" },
      { label: ft("terms"), href: "/terms" },
      { label: ft("privacy"), href: "/privacy" },
    ]},
  ];

  return (
    <footer className="lp-footer pt-16 pb-8">
      <div className="lp-wrap">
        <div className="grid grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)] gap-x-8 gap-y-10">
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" className="lp-logo" aria-label="Blink">
              <span className="brand-mark"><BlinkLogoSvg /></span>
              Blink
            </Link>
            <p className="text-sm max-w-[300px] mt-4">{ft("tagline")}</p>
            <div className="flex gap-2 mt-6">
              {(Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).map((name) => (
                <a key={name} href="#" aria-label={name} className="social-icon w-10 h-10 rounded-full grid place-items-center">
                  <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{SOCIAL[name]}</svg>
                </a>
              ))}
            </div>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <h4 className="font-semibold text-sm mb-4" style={{ color: "var(--ink)" }}>{col.title}</h4>
              <ul className="flex flex-col gap-3">
                {col.links.map((l) => (
                  <li key={l.href}><a href={l.href} className="footer-link text-sm">{l.label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-border mt-14 pt-6 flex justify-between flex-wrap gap-3 text-[13px]" style={{ color: "var(--ink-3)" }}>
          <span>{ft("copyright")}</span>
          <span>{ft("made_with")}</span>
        </div>
      </div>
    </footer>
  );
}
