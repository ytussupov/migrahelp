import { Bell, FileText, Heart, ScanLine, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLinks } from "@/components/account/links";
import { PremiumBillingNote, PremiumPurchase } from "@/components/account/PremiumPurchase";
import { Page } from "@/components/ui";
import { PREMIUM_FEATURES } from "@/data/premium";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

const ICONS: Record<string, LucideIcon> = { bell: Bell, scan: ScanLine, sparkles: Sparkles, shield: ShieldCheck, file: FileText };
const ACCENT = "rgb(245, 173, 46)";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: "MigraHelp Premium",
    description: t("Сроки под контролем, документы проверены, ИИ-помощник без лимита."),
    alternates: { canonical: `/${lang}/premium` },
  };
}

/** iOS PaywallView: benefits, free tier, website purchase (CloudPayments, or Stripe if only it is configured), disclosures. */
export default async function PremiumPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page>
      <header className="space-y-2 rounded-[26px] p-6 text-white md:p-8" style={{ background: "linear-gradient(135deg, rgb(92,69,219), rgb(237,140,51))" }}>
        <span className="grid size-[58px] place-items-center rounded-[17px] bg-white/20"><CrownIcon /></span>
        <h1 className="text-[28px] font-bold tracking-tight md:text-4xl">MigraHelp Premium</h1>
        <p className="max-w-xl text-[15px] text-white/90">{t("Сроки под контролем, документы проверены, ИИ-помощник без лимита.")}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
        <ul className="space-y-3.5 rounded-[20px] bg-card p-4 md:p-5">
          {PREMIUM_FEATURES.map((feature) => {
            const Icon = ICONS[feature.icon];
            return (
              <li key={feature.id} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ color: ACCENT, background: `color-mix(in srgb, ${ACCENT} 14%, transparent)` }}><Icon size={17} /></span>
                <div><p className="text-[15px] font-semibold">{t(feature.title)}</p><p className="text-[13px] text-slate">{t(feature.detail)}</p></div>
              </li>
            );
          })}
        </ul>

        <div className="space-y-4">
          <div className="space-y-1.5 rounded-2xl bg-emerald/10 p-4">
            <p className="flex items-center gap-2 text-[14px] font-bold text-emerald"><Heart size={15} fill="currentColor" />{t("Бесплатно навсегда")}</p>
            <p className="text-[13px] text-slate">{t("Инструкции и гиды, личный маршрут, SOS-режим, карта, калькуляторы, разговорник и 5 вопросов MigraAI в месяц. Экстренная помощь никогда не будет платной.")}</p>
          </div>
          <PremiumPurchase />
          <div className="space-y-2 text-[11px] text-slate">
            <PremiumBillingNote />
            <p>{t("Подписка, оформленная на iPhone, управляется в настройках Apple ID.")}{" "}
              <a href={AppLinks.appleSubscriptions} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">{t("Управлять подписками Apple")}</a></p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
              <a href={AppLinks.termsURL} target="_blank" rel="noopener noreferrer" className="text-brand">{t("Условия использования")}</a>
              <Link href={`/${lang}/privacy`} className="text-brand">{t("Конфиденциальность")}</Link>
            </p>
          </div>
        </div>
      </div>
    </Page>
  );
}

function CrownIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M2.5 7.5 7 11l5-7 5 7 4.5-3.5L19.5 19h-15z" /><rect x="4.5" y="20" width="15" height="2" rx="1" />
    </svg>
  );
}
