import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Notice, Page } from "@/components/ui";
import { CategoryGrid, ModuleHero } from "@/components/services/parts";
import { ServiceSearch } from "@/components/services/ServiceSearch";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { ShareButtons } from "@/components/site/ShareButtons";
import { COUNTRY_INFO } from "@/lib/site";
import { isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { CITIES, CITY_IDS, isCityID } from "@/lib/cities";
import { relocationCategories } from "@/data/relocationServices";

type Props = { params: Promise<{ lang: string; city: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => CITY_IDS.map((city) => ({ lang, city })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, city } = await params;
  if (!isLang(lang) || !isCityID(city)) return {};
  const t = await getT(lang);
  const country = COUNTRY_INFO[CITIES[city].country]?.name ?? "";
  return pageMetadata(lang, `/services/${city}`, t("%@, %@: переезд, документы, работа, жильё и банк", t(CITIES[city].title), t(country)),
    t("Официальные сайты и места на карте по всем бытовым вопросам: документы, работа, банк, жильё, медицина и другое."));
}

export default async function RelocationServicesPage({ params }: Props) {
  const { lang, city } = await params;
  if (!isLang(lang) || !isCityID(city)) notFound();
  const t = await getT(lang);
  return (
    <Page wide>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сервисы"), href: `/${lang}/services` }, { label: t(CITIES[city].title) }]} />
      <ModuleHero eyebrow={t("Сервисы для переезда")} title={t(CITIES[city].title)} icon="Grid3x3"
        subtitle={t("Официальные сайты и места на карте по всем бытовым вопросам: документы, работа, банк, жильё, медицина и другое.")}
        gradient="linear-gradient(135deg, #5856d6, #5c6bf2)" />
      <ServiceSearch city={city}>
        <CategoryGrid lang={lang} city={city} categories={relocationCategories(city)} t={t} />
      </ServiceSearch>
      <ShareButtons title={`${t("Сервисы для переезда")} · ${t(CITIES[city].title)}`} path={`/${lang}/services/${city}`} />
      <Notice>{t("Ссылки ведут на официальные сайты и известные сервисы. Условия и цены меняются — проверяйте их на сайте перед действием.")}</Notice>
    </Page>
  );
}
