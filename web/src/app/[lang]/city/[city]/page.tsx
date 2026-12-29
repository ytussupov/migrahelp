import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Map as MapIcon } from "lucide-react";
import { Notice, Page, SectionTitle } from "@/components/ui";
import { CityGuideSections } from "@/components/services/CityGuideSections";
import { iconFor } from "@/components/services/icons";
import { googleMapsSearch, mapHref, ModuleHero } from "@/components/services/parts";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { ShareButtons } from "@/components/site/ShareButtons";
import { VerifiedLine } from "@/components/status/VerifiedLine";
import { isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { CITIES } from "@/lib/cities";
import { CITY_GUIDE_IDS, CITY_GUIDES, isCityGuideID } from "@/data/cityGuides";
import { gradientOf, MODULE_THEMES } from "@/data/moduleThemes";

type Props = { params: Promise<{ lang: string; city: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => CITY_GUIDE_IDS.map((city) => ({ lang, city })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, city } = await params;
  if (!isLang(lang) || !isCityGuideID(city)) return {};
  const t = await getT(lang);
  return pageMetadata(lang, `/city/${city}`, `${t(CITIES[city].title)} · ${t("Переезд и адаптация")}`,
    t("Официальные инструкции и службы для выбранного города. Отмеченные шаги сохраняются отдельно для каждого города."));
}

export default async function CityGuidePage({ params }: Props) {
  const { lang, city } = await params;
  if (!isLang(lang) || !isCityGuideID(city)) notFound();
  const t = await getT(lang);
  const guide = CITY_GUIDES[city];
  const tint = MODULE_THEMES.city.tint;

  return (
    <Page wide>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сервисы"), href: `/${lang}/services` }, { label: t(CITIES[city].title) }]} />
      <ModuleHero eyebrow={t("Переезд и адаптация")} title={t(CITIES[city].title)} icon="Building2" gradient={gradientOf("city")}
        subtitle={t("Официальные инструкции и службы для выбранного города. Отмеченные шаги сохраняются отдельно для каждого города.")} />
      <p className="text-[13px] text-slate md:text-[15px]">{t("Требования зависят от гражданства, цели поездки и статуса. Откройте официальный источник и проверьте свою категорию.")}</p>
      <VerifiedLine lang={lang} t={t} sources={guide.sections.flatMap((section) => section.steps)} />

      <Link href={mapHref(lang, city)} className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-brand text-sm font-semibold text-white hover:opacity-90">
        <MapIcon size={17} aria-hidden />{t("Открыть карту выбранного города")}
      </Link>

      <CityGuideSections city={city} />

      <section className="space-y-2.5">
        <SectionTitle>{t("Городские службы")}</SectionTitle>
        <div className="grid gap-2.5 md:grid-cols-2">
          {guide.resources.map((resource) => {
            const Icon = iconFor(resource.icon);
            return (
              <a key={resource.id} href={resource.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-[15px] bg-card p-3 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={17} aria-hidden /></span>
                <span className="flex-1 text-[13px] font-semibold">{resource.title}</span>
                <ArrowUpRight size={13} className="text-slate" aria-hidden />
              </a>
            );
          })}
        </div>
      </section>

      <section className="space-y-2.5">
        <SectionTitle>{t("Достопримечательности")}</SectionTitle>
        <div className="grid gap-2.5 md:grid-cols-2">
          {guide.attractions.map((attraction) => {
            const Icon = iconFor(attraction.icon);
            return (
              <div key={attraction.id} className="flex items-center gap-3 rounded-[14px] bg-card p-2.5">
                <span className="grid size-[38px] shrink-0 place-items-center rounded-xl" style={{ color: tint, background: `color-mix(in srgb, ${tint} 10%, transparent)` }}>
                  <Icon size={17} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-semibold">{attraction.name}</span>
                <Link href={mapHref(lang, city, attraction.name)} aria-label={`${attraction.name} · ${t("Карта")}`}
                  className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand hover:opacity-80"><MapIcon size={15} aria-hidden /></Link>
                <a href={googleMapsSearch(attraction.query)} target="_blank" rel="noopener noreferrer" aria-label={`${attraction.name} · Google Maps`}
                  className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand hover:opacity-80"><ArrowUpRight size={15} aria-hidden /></a>
              </div>
            );
          })}
        </div>
      </section>

      <ShareButtons title={`${t(CITIES[city].title)} · ${t("Переезд и адаптация")}`} path={`/${lang}/city/${city}`} />
      <Notice>{t("Это общий маршрут, а не юридическая консультация. Обязательные шаги, сроки и документы зависят от гражданства, основания и вида статуса. Проверяйте официальные ссылки перед действием.")}</Notice>
    </Page>
  );
}
