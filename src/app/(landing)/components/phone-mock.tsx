import type { ReactNode } from "react";
import { BlinkLogoSvg } from "../blink-logo";
import { Icon } from "./icons";

/** CSS recreation of the customer app's home screen. The screen itself stays LTR
 *  (it mirrors the app's English UI); `children` are the floating chips around it. */
export function PhoneMock({ children }: { children?: ReactNode }) {
  return (
    <div className="lp-phone-stage">
      {children}
      <div className="phone-mock" dir="ltr" aria-hidden="true">
        <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-[96px] h-[26px] bg-black rounded-full z-[3]" />
        <div className="w-full h-full rounded-[40px] overflow-hidden bg-[#F8FAFC] relative">
          {/* Header */}
          <div className="h-[238px] px-[18px] pb-5 relative" style={{ background: "linear-gradient(180deg, #FF6C90 0%, #EE3160 100%)", borderRadius: "0 0 22px 22px" }}>
            <div className="h-[52px] flex items-center justify-between px-2 text-[13px] font-semibold text-white">
              <span>9:41</span>
              <span className="flex gap-1.5 items-center">
                <span className="inline-flex gap-0.5 items-end h-2.5">
                  <span className="w-[3px] h-1 bg-white rounded-sm" />
                  <span className="w-[3px] h-[7px] bg-white rounded-sm" />
                  <span className="w-[3px] h-2.5 bg-white rounded-sm" />
                </span>
                <span className="w-[20px] h-2.5 border-[1.5px] border-white rounded-[3px] relative">
                  <span className="absolute inset-[1px] right-[5px] bg-white rounded-[1px]" />
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 mt-1">
              <div className="flex-1 h-[34px] bg-white rounded-full flex items-center px-3 gap-2 text-[11px] font-medium text-[#475569] shadow-[0_6px_14px_-4px_rgba(0,0,0,.18)]">
                <Icon name="pin" className="w-3.5 h-3.5 text-[#EE335F]" />
                Algiers Centre
              </div>
              <div className="w-[34px] h-[34px] rounded-full bg-white/20 grid place-items-center">
                <BlinkLogoSvg className="w-[15px] h-[17px] text-white" />
              </div>
            </div>
            <div className="text-white text-center text-[21px] font-bold mt-6" style={{ fontFamily: "Poppins" }}>Where to, today?</div>
          </div>
          {/* Services */}
          <div className="grid grid-cols-2 gap-3 px-5 -mt-[68px] relative z-[2]">
            {([
              { label: "Book a Ride", ar: "اطلب رحلة", icon: "ride" },
              { label: "Marketplace", ar: "تسوّق من السوق", icon: "bag" },
            ] as const).map((s) => (
              <div key={s.label} className="bg-white rounded-[18px] p-4 pb-3.5 text-center border border-[#E2E8F0] shadow-[0_10px_22px_-10px_rgba(15,23,42,.22)]">
                <div className="w-[54px] h-[54px] rounded-full bg-[#FDE8EE] mx-auto mb-3 grid place-items-center text-[#EE335F]">
                  <Icon name={s.icon} className="w-[26px] h-[26px]" />
                </div>
                <div className="text-[11.5px] font-bold text-[#0F172A]" style={{ fontFamily: "Poppins" }}>{s.label}</div>
                <div className="text-[10px] text-[#64748B] mt-1" dir="rtl">{s.ar}</div>
              </div>
            ))}
          </div>
          {/* Offers */}
          <div className="flex items-center justify-between px-5 pt-5 pb-2.5">
            <span className="text-[13px] font-bold text-[#0F172A]" style={{ fontFamily: "Poppins" }}>Top Offers</span>
            <span className="text-[10px] font-semibold text-[#EE335F]">See all</span>
          </div>
          <div className="flex gap-2.5 px-5">
            {([
              { pct: "25%", sub: "Students", bg: "linear-gradient(135deg, #EE335F 0%, #971B3A 100%)" },
              { pct: "30%", sub: "Delivery", bg: "linear-gradient(135deg, #0F172A 0%, #334155 100%)" },
            ] as const).map((o) => (
              <div key={o.sub} className="flex-1 h-[84px] rounded-[14px] p-3 text-white flex flex-col justify-between relative overflow-hidden" style={{ fontFamily: "Poppins", background: o.bg }}>
                <span className="text-[17px] font-bold leading-none">{o.pct} <span className="text-[10px] font-semibold opacity-80">OFF</span></span>
                <span className="text-[11px] font-semibold">{o.sub}</span>
                <span className="absolute -right-3 -top-3 w-[62px] h-[62px] rounded-full bg-white/10" />
              </div>
            ))}
          </div>
          {/* Recent trip */}
          <div className="mx-5 mt-3 rounded-[14px] bg-white border border-[#E2E8F0] p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-[#F1F5F9] grid place-items-center text-[#334155]"><Icon name="clock" className="w-4 h-4" /></div>
            <div className="flex-1 leading-tight">
              <div className="text-[11px] font-semibold text-[#0F172A]">Bab Ezzouar → Hydra</div>
              <div className="text-[9.5px] text-[#64748B] mt-0.5">Yesterday · 18 min</div>
            </div>
            <span className="text-[10px] font-bold text-[#EE335F]">Rebook</span>
          </div>
          {/* Tab bar */}
          <div className="absolute left-4 right-4 bottom-3.5 h-[54px] rounded-full bg-white/90 backdrop-blur-[20px] border border-[rgba(15,23,42,.06)] shadow-[0_12px_24px_-8px_rgba(0,0,0,.2)] flex items-center justify-around px-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`w-8 h-8 grid place-items-center relative ${i === 0 ? "text-[#EE335F]" : "text-[#94A3B8]"}`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {i === 0 && <path d="M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z" />}
                  {i === 1 && <><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>}
                  {i === 2 && <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6" /></>}
                  {i === 3 && <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>}
                </svg>
                {i === 0 && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#EE335F]" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
