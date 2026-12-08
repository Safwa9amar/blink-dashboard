import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BlinkLogoSvg } from "../blink-logo";
import { ThemeToggle, LangToggle, MobileMenu } from "../landing-client";

/** Sticky top bar shared by the home page and every footer page.
 *  `home` keeps section links as in-page anchors; elsewhere they point back to "/#…". */
export async function SiteNav({ home = false }: { home?: boolean }) {
  const nav = await getTranslations("landing.nav");
  const base = home ? "" : "/";

  const links = [
    { label: nav("rides"), href: `${base}#rides` },
    { label: nav("marketplace"), href: `${base}#marketplace` },
    { label: nav("how_it_works"), href: `${base}#how` },
    { label: nav("drive_earn"), href: `${base}#drivers` },
    { label: nav("for_business"), href: "/for-business" },
  ];
  const cta = { label: nav("get_the_app"), href: `${base}#download` };

  return (
    <nav className="nav-glass sticky top-0 z-50">
      <div className="lp-wrap flex items-center gap-6 h-[68px]">
        <Link href={home ? "#" : "/"} className="lp-logo" aria-label="Blink">
          <span className="brand-mark"><BlinkLogoSvg /></span>
          Blink
        </Link>
        <div className="hidden lg:flex gap-0.5 ms-4">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="lp-nav-link">{l.label}</a>
          ))}
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          {/* Wrappers carry the breakpoint: landing.css is unlayered, so its `display` beats Tailwind's `hidden`. */}
          <div className="max-sm:hidden"><LangToggle label={nav("language")} /></div>
          <ThemeToggle label={nav("theme")} />
          <div className="max-sm:hidden"><a href={cta.href} className="lp-btn lp-btn-sm btn-brand">{cta.label}</a></div>
          <MobileMenu links={links} cta={cta} menuLabel={nav("menu")} langLabel={nav("language")} />
        </div>
      </div>
    </nav>
  );
}
