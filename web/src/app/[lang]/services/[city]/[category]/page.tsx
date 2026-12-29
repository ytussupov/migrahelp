import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui";
import { iconFor } from "@/components/services/icons";
import { ServiceRow } from "@/components/services/parts";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { ShareButtons } from "@/components/site/ShareButtons";
import { isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { CITIES, CITY_IDS, isCityID } from "@/lib/cities";
import { relocationCategories, relocationCategory } from "@/data/relocationServices";

type Props = { params: Promise<{ lang: string; city: string; category: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => CITY_IDS.flatMap((city) => relocationCategories(city).map((category) => ({ lang, city, category: category.id }))));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, city, category: categoryID } = await params;
  if (!isLang(lang) || !isCityID(city)) return {};
  const category = relocationCategory(city, categoryID);
  if (!category) return {};
  const t = await getT(lang);
  return pageMetadata(lang, `/services/${city}/${category.id}`, `${t(category.title)} · ${t(CITIES[city].title)}`,
    `${t(category.detail)}. ${category.services.map((item) => t(item.title)).join(", ")}`);
}

export default async function RelocationCategoryPage({ params }: Props) {
  const { lang, city, category: categoryID } = await params;
  if (!isLang(lang) || !isCityID(city)) notFound();
  const category = relocationCategory(city, categoryID);
  if (!category) notFound();
  const t = await getT(lang);
  const Icon = iconFor(category.icon);
  return (
    <Page wide>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[
        { label: t("Сервисы"), href: `/${lang}/services` },
        { label: t(CITIES[city].title), href: `/${lang}/services/${city}` },
        { label: t(category.title) },
      ]} />
      <header className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-[14px] text-white" style={{ background: category.tint }}><Icon size={22} aria-hidden /></span>
        <div>
          <h1 className="text-[22px] font-bold leading-tight md:text-3xl">{t(category.title)}</h1>
          <p className="text-[13px] text-slate">{t(category.detail)} · {t(CITIES[city].title)}</p>
        </div>
      </header>
      <div className="grid gap-2.5 md:grid-cols-2">
        {category.services.map((item) => <ServiceRow key={item.id} item={item} city={city} lang={lang} t={t} />)}
      </div>
      <ShareButtons title={`${t(category.title)} · ${t(CITIES[city].title)}`} path={`/${lang}/services/${city}/${category.id}`} />
    </Page>
  );
}
