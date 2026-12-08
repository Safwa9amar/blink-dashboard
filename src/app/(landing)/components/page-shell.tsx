import { SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";

export function PageShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="landing-page">
      <SiteNav />
      <header className="lp-page-head py-20 max-md:py-14">
        <div className="lp-wrap">
          <h1 className="font-bold leading-[1.08]" style={{ fontSize: "clamp(36px, 5vw, 60px)" }}>
            {title}
          </h1>
          {subtitle && (
            <p className="mt-5 text-lg max-w-[640px]">{subtitle}</p>
          )}
        </div>
      </header>
      <main className="py-16 max-md:py-10">
        <div className="lp-wrap">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
