"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatAlgiers, fromAlgiersInput, parseNum, type Audience, type BenefitFormValues, type ChallengeFormValues } from "../logic";

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div>
      <p className="text-xs text-subtext text-center mb-2">{label}</p>
      <div className="mx-auto w-[260px] rounded-[32px] border-[6px] border-border bg-background p-3 shadow-lg">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-border" />
        <div className="rounded-2xl overflow-hidden border border-border bg-card">{children}</div>
      </div>
    </div>
  );
}

function Hero({ url }: { url: string }) {
  return <div className="h-[120px] bg-muted bg-cover bg-center" style={url ? { backgroundImage: `url(${url})` } : undefined} />;
}

export function ChallengePreview({ v, audience }: { v: ChallengeFormValues; audience: Audience }) {
  const t = useTranslations("challenges");
  const tc = useTranslations("common");
  const locale = useLocale();
  const reward = parseNum(v.reward_amount);
  const target = parseNum(v.target);
  const end = fromAlgiersInput(v.ends_at);
  const unit = audience === "agent" ? "operations" : "trips";
  const opLabel = v.operation_type ? ` ${t(`preview.op_${v.operation_type}` as never)}` : "";
  const hours = v.hour_from && v.hour_to ? t("preview.hours", { from: v.hour_from, to: v.hour_to }) : "";
  return (
    <Frame label={t(audience === "agent" ? "preview.agent_app" : "preview.rider_app")}>
      <Hero url={v.image_url} />
      <div className="p-3">
        <p className="text-sm font-bold text-text break-words" dir="auto">{v.title || t("preview.title_ph")}</p>
        <p className="text-xl font-extrabold text-primary mt-1 tabular-nums">
          {Number.isNaN(reward) ? "—" : `${reward.toLocaleString(locale)} ${tc("da")}`}
        </p>
        <p className="text-xs text-subtext mt-1">
          {Number.isNaN(target) ? "—" : t(`preview.goal_${unit}` as never, { n: target } as never)}
          {opLabel}
          {hours ? ` · ${hours}` : ""}
        </p>
        {end && <p className="text-xs text-subtext">{t("preview.until", { date: formatAlgiers(end, locale) })}</p>}
        <p className="text-xs text-text mt-2 whitespace-pre-line break-words" dir="auto">{v.rules || t("preview.rules_ph")}</p>
        <div className="mt-3 rounded-full bg-primary text-white text-center text-xs font-bold py-2">{t("preview.join")}</div>
      </div>
    </Frame>
  );
}

export function BenefitPreview({ v, audience }: { v: BenefitFormValues; audience: Audience }) {
  const t = useTranslations("challenges");
  const steps = v.redeem_steps.map((s) => s.trim()).filter(Boolean);
  const terms = v.terms.map((s) => s.trim()).filter(Boolean);
  return (
    <Frame label={t(audience === "agent" ? "preview.agent_app" : "preview.rider_app")}>
      <Hero url={v.image_url} />
      <div className="p-3">
        <p className="text-[11px] font-bold uppercase text-subtext" dir="auto">{v.partner_name || t("preview.partner_ph")}</p>
        <p className="text-sm font-bold text-text break-words" dir="auto">{v.offer_title || v.offer_text || t("preview.offer_ph")}</p>
        {v.subtext && <p className="text-xs text-subtext mt-0.5" dir="auto">{v.subtext}</p>}
        {v.about_text && <p className="text-xs text-text mt-2 break-words" dir="auto">{v.about_text}</p>}
        {steps.length > 0 && (
          <div className="mt-2">
            <p className="text-[11px] font-bold text-text">{t("preview.how")}</p>
            <ol className="list-decimal ps-4 text-xs text-text space-y-0.5">
              {steps.map((s, i) => (
                <li key={i} dir="auto">{s}</li>
              ))}
            </ol>
          </div>
        )}
        {terms.length > 0 && (
          <div className="mt-2">
            <p className="text-[11px] font-bold text-text">{t("preview.terms")}</p>
            <ul className="list-disc ps-4 text-xs text-subtext space-y-0.5">
              {terms.map((s, i) => (
                <li key={i} dir="auto">{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Frame>
  );
}
