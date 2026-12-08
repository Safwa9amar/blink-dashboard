import { getTranslations } from "next-intl/server";
import { QrGrid } from "./landing-client";
import { SiteNav } from "./components/site-nav";
import { SiteFooter } from "./components/site-footer";
import { PhoneMock } from "./components/phone-mock";
import { Icon, type IconName } from "./components/icons";
import {
  FadeUp,
  FadeIn,
  SlideIn,
  ScaleIn,
  StaggerContainer,
  StaggerItem,
  HeroEntrance,
  HeroItem,
  FloatingWrapper,
} from "./landing-motion";

const CITIES = ["Algiers", "Oran", "Constantine", "Annaba", "Setif", "Blida"];

function SectionHead({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <FadeUp>
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_.85fr] gap-x-16 gap-y-5 items-end mb-12 md:mb-16">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="lp-h2 mt-4 max-w-[640px]">{title}</h2>
        </div>
        <p className="lp-lead">{subtitle}</p>
      </div>
    </FadeUp>
  );
}

export default async function LandingPage() {
  const hero = await getTranslations("landing.hero");
  const strip = await getTranslations("landing.strip");
  const svc = await getTranslations("landing.services");
  const steps = await getTranslations("landing.steps");
  const feat = await getTranslations("landing.features");
  const drv = await getTranslations("landing.drivers");
  const dl = await getTranslations("landing.download");

  const smallServices: { tKey: "courier" | "promos" | "support"; icon: IconName; href: string }[] = [
    { tKey: "courier", icon: "box", href: "/courier" },
    { tKey: "promos", icon: "tag", href: "#download" },
    { tKey: "support", icon: "chat", href: "/support" },
  ];

  const merchants = [
    { letter: "P", name: "Pizza Della Casa", info: "15-25 min · 1.2 km", tag: "-25%", hot: true, bg: "linear-gradient(135deg, #FDE8EE, #FF6C90)", fg: "#971B3A" },
    { letter: "G", name: "Galaxy Burger", info: "20-30 min · 0.8 km", tag: "4.8 ★", hot: false, bg: "linear-gradient(135deg, #FEF3C7, #F59E0B)", fg: "#92400E" },
    { letter: "A", name: "Atlas Pharmacy", info: "10 min · 0.5 km", tag: "24/7", hot: false, bg: "linear-gradient(135deg, #DBEAFE, #3B82F6)", fg: "#1E3A8A" },
    { letter: "C", name: "Carrefour Market", info: "30-45 min · 2.1 km", tag: "4.6 ★", hot: false, bg: "linear-gradient(135deg, #D1FAE5, #10B981)", fg: "#064E3B" },
  ];

  const safety: { label: string; icon: IconName }[] = [
    { label: feat("safety_verified"), icon: "shield" },
    { label: feat("safety_share"), icon: "share" },
    { label: feat("safety_monitoring"), icon: "clock" },
    { label: feat("safety_ratings"), icon: "star" },
  ];

  return (
    <div className="landing-page">
      <SiteNav home />

      {/* ── HERO ── */}
      <header className="lp-hero">
        <div className="lp-wrap grid grid-cols-1 lg:grid-cols-[1.08fr_.92fr] gap-x-10 gap-y-16 items-center">
          <HeroEntrance>
            <HeroItem>
              <span className="lp-badge">
                <b>{hero("badge")}</b>
                {hero("badge_text")}
              </span>
            </HeroItem>
            <HeroItem>
              <h1 className="lp-hero-title mt-7">
                {hero("title_1")}<br />{hero("title_2")} <span className="accent-text">{hero("title_accent")}</span>.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="mt-6 text-lg md:text-[19px] max-w-[540px]">{hero("subtitle")}</p>
            </HeroItem>
            <HeroItem>
              <div className="mt-9 flex gap-3 flex-wrap">
                <a href="#download" className="lp-btn btn-brand">
                  <Icon name="download" />
                  {hero("download")}
                </a>
                <a href="#how" className="lp-btn btn-outline">
                  {hero("see_how")}
                  <Icon name="arrow" flip />
                </a>
              </div>
            </HeroItem>
            <HeroItem>
              <dl className="lp-stats mt-12">
                {[
                  ["2.4M+", hero("stat_trips")],
                  ["18,000", hero("stat_drivers")],
                  [hero("stat_cities_num"), hero("stat_cities")],
                ].map(([n, l]) => (
                  <div key={l} className="flex flex-col-reverse">
                    <dt className="text-[13px] mt-1.5" style={{ color: "var(--ink-3)" }}>{l}</dt>
                    <dd className="lp-num text-[24px] md:text-[28px] leading-none">{n}</dd>
                  </div>
                ))}
              </dl>
            </HeroItem>
          </HeroEntrance>
          <FloatingWrapper>
            <PhoneMock>
              <div className="lp-chip lp-chip-a">
                <span className="lp-chip-icon"><Icon name="ride" /></span>
                <span>
                  <strong>{feat("tracking_driver")}</strong>
                  <span className="inline-flex items-center gap-2 mt-0.5"><span className="lp-live" />{feat("tracking_eta")}</span>
                </span>
              </div>
              <div className="lp-chip lp-chip-b">
                <span className="lp-chip-icon"><Icon name="wallet" /></span>
                <span>
                  {feat("pay_balance")}
                  <strong className="lp-num">2,450 Da</strong>
                </span>
              </div>
            </PhoneMock>
          </FloatingWrapper>
        </div>
      </header>

      {/* ── CITIES ── */}
      <FadeIn delay={0.4}>
        <div className="strip-bar py-5">
          <div className="lp-wrap flex items-center gap-x-10 gap-y-3 flex-wrap text-[13px] font-medium">
            <span className="font-semibold uppercase tracking-[.12em] text-xs" style={{ color: "var(--ink-3)" }}>{strip("now_serving")}</span>
            <div className="flex gap-x-7 gap-y-2 flex-wrap" style={{ color: "var(--ink-2)" }}>
              {[...CITIES, strip("more")].map((c) => (
                <span key={c} className="inline-flex items-center gap-2">
                  <span className="w-[5px] h-[5px] rounded-full bg-[var(--brand)]" />{c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </FadeIn>

      {/* ── SERVICES ── */}
      <section id="rides" className="lp-section">
        <div className="lp-wrap">
          <SectionHead eyebrow={svc("eyebrow")} title={svc("title")} subtitle={svc("subtitle")} />
          <StaggerContainer className="grid grid-cols-12 gap-4 md:gap-5" staggerDelay={0.1}>
            <StaggerItem className="col-span-12 lg:col-span-7">
              <a href="/rides" className="lp-card lp-card-brand min-h-[340px] justify-between gap-10">
                <svg className="lp-route" viewBox="0 0 420 340" fill="none" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
                  <path d="M40 300C120 300 110 200 200 196s96-104 190-150" stroke="rgba(255,255,255,.28)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 10" />
                  <circle cx="40" cy="300" r="7" fill="#fff" fillOpacity=".9" />
                  <circle cx="40" cy="300" r="15" stroke="#fff" strokeOpacity=".3" strokeWidth="1.5" />
                  <circle cx="390" cy="46" r="7" fill="#fff" />
                  <circle cx="390" cy="46" r="17" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
                  <circle cx="390" cy="46" r="30" stroke="#fff" strokeOpacity=".14" strokeWidth="1.5" />
                </svg>
                <div className="flex items-center justify-between relative">
                  <span className="lp-card-idx">01</span>
                  <span className="svc-arrow"><Icon name="arrow" flip /></span>
                </div>
                <div className="relative">
                  <div className="svc-icon"><Icon name="ride" /></div>
                  <h3 className="mt-5 max-w-[520px] font-semibold leading-[1.12]" style={{ fontSize: "clamp(26px, 3vw, 36px)" }}>{svc("rides_title")}</h3>
                  <p className="mt-3 text-[15px] max-w-[420px]">{svc("rides_desc")}</p>
                </div>
              </a>
            </StaggerItem>
            <StaggerItem className="col-span-12 lg:col-span-5">
              <a id="marketplace" href="/marketplace" className="lp-card min-h-[340px] justify-between gap-10" style={{ scrollMarginTop: 96 }}>
                <div className="flex items-center justify-between">
                  <span className="lp-card-idx">02</span>
                  <span className="svc-arrow"><Icon name="arrow" flip /></span>
                </div>
                <div>
                  <div className="svc-icon"><Icon name="bag" /></div>
                  <h3 className="mt-5 text-[26px] font-semibold">{svc("marketplace_title")}</h3>
                  <p className="mt-3 text-[15px] max-w-[420px]">{svc("marketplace_desc")}</p>
                </div>
              </a>
            </StaggerItem>
            {smallServices.map((s, i) => (
              <StaggerItem key={s.tKey} className="col-span-12 md:col-span-4">
                <a href={s.href} className="lp-card gap-8">
                  <div className="flex items-center justify-between">
                    <div className="svc-icon"><Icon name={s.icon} /></div>
                    <span className="lp-card-idx">{`0${i + 3}`}</span>
                  </div>
                  <div>
                    <h3 className="text-[21px] font-semibold">{svc(`${s.tKey}_title`)}</h3>
                    <p className="mt-2.5 text-[15px]">{svc(`${s.tKey}_desc`)}</p>
                  </div>
                </a>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ── STEPS ── */}
      <section id="how" className="steps-bg lp-section">
        <div className="lp-wrap">
          <SectionHead eyebrow={steps("eyebrow")} title={steps("title")} subtitle={steps("subtitle")} />
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-10" staggerDelay={0.14}>
            {(["step1", "step2", "step3"] as const).map((k, i) => (
              <StaggerItem key={k} className="lp-step">
                <div className="lp-step-num">{`0${i + 1}`}</div>
                <h3 className="mt-6 text-[22px] font-semibold">{steps(`${k}_title`)}</h3>
                <p className="mt-2.5 text-[15px] max-w-[340px]">{steps(`${k}_desc`)}</p>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" className="lp-section">
        <div className="lp-wrap">
          <SectionHead eyebrow={feat("eyebrow")} title={feat("title")} subtitle={feat("subtitle")} />
          <StaggerContainer className="grid grid-cols-12 gap-4 md:gap-5" staggerDelay={0.1}>
            {/* Tracking */}
            <StaggerItem className="col-span-12 lg:col-span-7">
              <div className="lp-card">
                <span className="eyebrow">{feat("tracking_label")}</span>
                <h3 className="mt-4 text-[26px] font-semibold leading-tight max-w-[480px]">{feat("tracking_title")}</h3>
                <p className="mt-3 text-[15px] max-w-[460px]">{feat("tracking_desc")}</p>
                <div className="tracking-bg min-h-[260px] mt-7 flex-1" dir="ltr">
                  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
                    <defs><linearGradient id="routeGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stopColor="#64748B" /><stop offset="100%" stopColor="#EE335F" /></linearGradient></defs>
                    <path d="M 40 190 C 120 190, 140 115, 200 115 C 260 115, 280 62, 360 62" fill="none" stroke="rgba(238,51,95,0.14)" strokeWidth="12" strokeLinecap="round" />
                    <path d="M 40 190 C 120 190, 140 115, 200 115 C 260 115, 280 62, 360 62" fill="none" stroke="url(#routeGrad)" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <div className="absolute w-4 h-4 rounded-full border-[3px] border-white shadow-lg z-[2] -translate-x-1/2 -translate-y-1/2" style={{ background: "#334155", left: "10%", top: "73%" }} />
                  <div className="absolute w-4 h-4 rounded-full border-[3px] border-white shadow-lg z-[2] -translate-x-1/2 -translate-y-1/2" style={{ background: "var(--brand)", left: "90%", top: "24%" }} />
                  <div className="rider-chip absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs z-[3] whitespace-nowrap">
                    <div className="w-8 h-8 rounded-full grid place-items-center text-white" style={{ background: "linear-gradient(135deg, var(--brand-soft), var(--brand))" }}><Icon name="ride" className="w-4 h-4" /></div>
                    <div>
                      <strong className="font-semibold">{feat("tracking_driver")}</strong>
                      <div style={{ color: "var(--ink-3)" }}><span className="font-bold" style={{ color: "var(--brand)" }}>{feat("tracking_eta")}</span> · 4.92 ★</div>
                    </div>
                  </div>
                </div>
              </div>
            </StaggerItem>
            {/* Marketplace */}
            <StaggerItem className="col-span-12 lg:col-span-5">
              <div className="lp-card">
                <span className="eyebrow">{feat("market_label")}</span>
                <h3 className="mt-4 text-[26px] font-semibold leading-tight">{feat("market_title")}</h3>
                <p className="mt-3 text-[15px]">{feat("market_desc")}</p>
                <div className="flex flex-col gap-2.5 mt-7" dir="ltr">
                  {merchants.map((m) => (
                    <div key={m.name} className="merch-row flex items-center gap-3 p-3 rounded-2xl">
                      <div className="lp-display w-10 h-10 rounded-xl flex-shrink-0 grid place-items-center text-sm" style={{ background: m.bg, color: m.fg }}>{m.letter}</div>
                      <div className="flex-1 text-[13.5px] min-w-0">
                        <strong className="font-semibold block truncate" style={{ color: "var(--ink)" }}>{m.name}</strong>
                        <span className="text-xs" style={{ color: "var(--ink-3)" }}>{m.info}</span>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${m.hot ? "text-white" : "border"}`}
                        style={m.hot ? { background: "var(--brand)" } : { background: "var(--surface)", color: "var(--ink-2)", borderColor: "var(--line)" }}
                      >
                        {m.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </StaggerItem>
            {/* Pay */}
            <StaggerItem className="col-span-12 lg:col-span-5">
              <div className="lp-card">
                <span className="eyebrow">{feat("pay_label")}</span>
                <h3 className="mt-4 text-[26px] font-semibold leading-tight">{feat("pay_title")}</h3>
                <p className="mt-3 text-[15px]">{feat("pay_desc")}</p>
                <div className="paycard-bg mt-7 min-h-[200px] flex-1 rounded-[22px] text-white p-6 flex flex-col justify-between">
                  <div className="relative z-[1]">
                    <div className="text-[11px] tracking-[.14em] uppercase opacity-70">{feat("pay_balance")}</div>
                    <div className="lp-num text-[38px] mt-1" dir="ltr">2,450 <span className="text-sm opacity-70 font-medium">Da</span></div>
                  </div>
                  <div className="flex justify-between items-center gap-3 text-xs relative z-[1]">
                    <div className="opacity-80 tracking-widest" dir="ltr">•••• 4821</div>
                    <div className="px-3 py-1.5 rounded-full text-[11px] font-semibold" style={{ background: "rgba(255,255,255,.16)" }}>{feat("pay_autotop")}</div>
                  </div>
                </div>
              </div>
            </StaggerItem>
            {/* Safety */}
            <StaggerItem className="col-span-12 lg:col-span-7">
              <div className="lp-card">
                <span className="eyebrow">{feat("safety_label")}</span>
                <h3 className="mt-4 text-[26px] font-semibold leading-tight max-w-[480px]">{feat("safety_title")}</h3>
                <p className="mt-3 text-[15px] max-w-[460px]">{feat("safety_desc")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-7 flex-1 content-end">
                  {safety.map((p) => (
                    <div key={p.label} className="safety-pill flex items-center gap-3 p-3.5 rounded-2xl text-sm font-medium" style={{ color: "var(--ink)" }}>
                      <span className="lp-chip-icon"><Icon name={p.icon} /></span>
                      {p.label}
                    </div>
                  ))}
                </div>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>

      {/* ── DRIVERS ── */}
      <section id="drivers" className="pb-[72px] md:pb-28">
        <div className="lp-wrap">
          <ScaleIn>
            <div className="driver-bg grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-12 items-center p-7 md:p-14">
              <SlideIn from="left" className="relative">
                <span className="eyebrow">{drv("eyebrow")}</span>
                <h2 className="lp-h2 mt-4 text-white">{drv("title")}<br />{drv("title2")}</h2>
                <p className="mt-5 text-[17px] max-w-[460px]">{drv("desc")}</p>
                <div className="grid grid-cols-2 gap-3 mt-8">
                  {([["stat1_num", "stat1_label"], ["stat2_num", "stat2_label"]] as const).map(([n, l]) => (
                    <div key={n} className="driver-stat-card p-5 rounded-[20px]">
                      <div className="lp-num text-[30px] leading-none" style={{ color: "var(--brand-soft)" }}>{drv(n)}</div>
                      <div className="text-[13px] mt-2" style={{ color: "rgba(226,232,240,.7)" }}>{drv(l)}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-8">
                  <a href="/drive" className="lp-btn btn-brand">
                    {drv("cta")}
                    <Icon name="arrow" flip />
                  </a>
                </div>
              </SlideIn>
              <SlideIn from="right" className="relative">
                <div className="earnings-bg rounded-3xl p-6 md:p-7">
                  <div className="flex justify-between items-center text-xs" style={{ color: "rgba(226,232,240,.7)" }}>
                    <span className="font-semibold uppercase tracking-[.14em]">{drv("this_week")}</span>
                    <span>{drv("mon_sun")}</span>
                  </div>
                  <div className="lp-num text-[40px] md:text-[46px] mt-2 text-white" dir="ltr">12,840 <span className="text-lg font-medium" style={{ color: "rgba(226,232,240,.6)" }}>Da</span></div>
                  <div className="mt-8 flex gap-2.5 items-end h-44" dir="ltr">
                    {[38, 62, 44, 78, 95, 88, 18].map((h, i) => (
                      <div key={i} className={`flex-1 rounded-lg ${i === 6 ? "bar-dim" : "bar-fill"}`} style={{ height: `${h}%`, opacity: i === 4 || i === 6 ? 1 : 0.55 }} />
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2.5" dir="ltr">
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                      <span key={i} className="flex-1 text-center text-[11px]" style={{ color: "rgba(226,232,240,.55)" }}>{d}</span>
                    ))}
                  </div>
                </div>
              </SlideIn>
            </div>
          </ScaleIn>
        </div>
      </section>

      {/* ── DOWNLOAD ── */}
      <section id="download" className="pb-[72px] md:pb-28">
        <div className="lp-wrap">
          <ScaleIn>
            <div className="download-bg text-white rounded-[32px] p-7 py-12 md:p-16">
              <div className="grid grid-cols-1 md:grid-cols-[1.4fr_auto] gap-12 items-center relative z-[1]">
                <FadeUp delay={0.1}>
                  <span className="eyebrow" style={{ color: "rgba(255,255,255,.8)" }}>{dl("eyebrow")}</span>
                  <h2 className="lp-h2 mt-4 text-white max-w-[560px]">{dl("title")}</h2>
                  <p className="mt-5 text-lg max-w-[480px]" style={{ color: "rgba(255,255,255,.88)" }}>{dl("desc")}</p>
                  <div className="mt-8 flex gap-3 flex-wrap">
                    <a href="#" className="store-btn flex items-center gap-3 h-[58px] px-5 rounded-2xl">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.04c-.03-2.6 2.13-3.86 2.23-3.92-1.22-1.78-3.11-2.02-3.79-2.05-1.61-.16-3.14.95-3.96.95-.82 0-2.08-.93-3.42-.9-1.76.03-3.38 1.02-4.28 2.59-1.82 3.16-.47 7.84 1.31 10.41.87 1.26 1.91 2.67 3.27 2.62 1.32-.05 1.82-.85 3.41-.85 1.59 0 2.04.85 3.43.82 1.42-.03 2.32-1.28 3.18-2.55 1.01-1.46 1.42-2.88 1.44-2.95-.03-.01-2.76-1.06-2.79-4.17M14.55 4.45c.72-.87 1.21-2.09 1.08-3.29-1.04.04-2.3.69-3.05 1.56-.67.77-1.26 2.01-1.11 3.19 1.17.09 2.36-.59 3.08-1.46" /></svg>
                      <div><div className="text-[10px] opacity-70 tracking-wide uppercase leading-none">{dl("app_store_label")}</div><div className="lp-display text-[17px] font-semibold mt-1 leading-none">{dl("app_store")}</div></div>
                    </a>
                    <a href="#" className="store-btn flex items-center gap-3 h-[58px] px-5 rounded-2xl">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.609 1.814L13.792 12 3.609 22.186a.997.997 0 0 1-.609-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.196-3.198l2.732 1.583a1 1 0 0 1 0 1.716l-2.732 1.583L14.732 12l2.963-2.491zm-3.196-3.198L5.864 4.658l10.937 6.333-2.302 2.302z" /></svg>
                      <div><div className="text-[10px] opacity-70 tracking-wide uppercase leading-none">{dl("play_label")}</div><div className="lp-display text-[17px] font-semibold mt-1 leading-none">{dl("play_store")}</div></div>
                    </a>
                  </div>
                </FadeUp>
                <FadeUp delay={0.25} className="max-md:hidden">
                  <div className="bg-white rounded-[28px] p-6 text-center shadow-[0_30px_60px_-20px_rgba(0,0,0,.45)]" style={{ color: "#0F172A" }}>
                    <QrGrid />
                    <strong className="lp-display block text-sm mt-4">{dl("scan")}</strong>
                    <p className="text-xs mt-1" style={{ color: "#64748B" }}>{dl("scan_hint")}</p>
                  </div>
                </FadeUp>
              </div>
            </div>
          </ScaleIn>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
