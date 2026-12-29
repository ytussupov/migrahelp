import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Lightbulb, Map as MapIcon, Navigation } from "lucide-react";
import { Notice, Page } from "@/components/ui";
import { AlmatyGuide } from "@/components/services/AlmatyGuide";
import { iconFor } from "@/components/services/icons";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { ShareButtons } from "@/components/site/ShareButtons";
import { googleMapsDirections, mapHref, ModuleHero, type Translate } from "@/components/services/parts";
import { pageMetadata } from "@/components/services/seo";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { ALMATY_SIGHTS, type Sight } from "@/data/almaty";
import { gradientOf, MODULE_THEMES } from "@/data/moduleThemes";

type Props = { params: Promise<{ lang: string }> };

const TINT = MODULE_THEMES.city.tint;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return pageMetadata(lang, "/almaty", t("Гид по Алматы"), t("Достопримечательности, где поесть, отели, Золотой квадрат и поездки в горы."));
}

/** A sight row that expands into the iOS sight sheet (summary, tip, directions). */
function SightItem({ sight, lang, t }: { sight: Sight; lang: string; t: Translate }) {
  const Icon = iconFor(sight.icon);
  return (
    <details id={`sight-${sight.id}`} className="group rounded-[18px] bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
        <span className="grid size-11 shrink-0 place-items-center rounded-[13px]" style={{ color: TINT, background: `color-mix(in srgb, ${TINT} 12%, transparent)` }}>
          <Icon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{t(sight.name)}</span>
          <span className="block text-xs text-slate">{t(sight.summary)}</span>
        </span>
        <ChevronDown size={14} className="shrink-0 text-slate transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 border-t border-line p-3.5">
        <div className="flex gap-2.5 rounded-2xl p-3 text-xs md:text-[13px]" style={{ background: `color-mix(in srgb, ${TINT} 10%, transparent)` }}>
          <Lightbulb size={16} className="mt-0.5 shrink-0" style={{ color: TINT }} aria-hidden />
          <p>{t(sight.tip)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={googleMapsDirections(sight.query)} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-bold text-white hover:opacity-90" style={{ background: TINT }}>
            <Navigation size={15} aria-hidden />{t("Маршрут")}
          </a>
          <Link href={mapHref(lang, "almaty", sight.name)} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-soft px-4 text-sm font-semibold text-brand hover:opacity-90">
            <MapIcon size={15} aria-hidden />{t("Карта")}
          </Link>
        </div>
      </div>
    </details>
  );
}

export default async function AlmatyPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const list = (trip: boolean) => (
    <div className="grid gap-2.5 md:grid-cols-2">
      {ALMATY_SIGHTS.filter((sight) => (sight.kind === "trip") === trip).map((sight) => <SightItem key={sight.id} sight={sight} lang={lang} t={t} />)}
    </div>
  );

  return (
    <Page wide>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сервисы"), href: `/${lang}/services` }, { label: t("Алматы") }]} />
      <ModuleHero eyebrow={t("Онлайн-гид")} title={t("Алматы")} icon="Building2" gradient={gradientOf("city")}
        subtitle={t("Достопримечательности, где поесть, отели, Золотой квадрат и поездки в горы.")} />
      <AlmatyGuide sights={list(false)} trips={list(true)} />
      <ShareButtons title={`${t("Алматы")} · ${t("Онлайн-гид")}`} path={`/${lang}/almaty`} />
      <Notice>{t("Часы работы, цены и доступ к горным локациям меняются. Перед поездкой проверьте актуальную информацию.")}</Notice>
    </Page>
  );
}
