import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BadgeCheck, CalendarCheck2, MessagesSquare, Sparkles } from "lucide-react";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { JsonLd } from "@/components/site/JsonLd";
import { ShareButtons } from "@/components/site/ShareButtons";
import { Notice, Page } from "@/components/ui";
import { HTML_LANG, isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { fetchLawUpdate, formatDate, localizeLaw } from "@/lib/community";
import { COUNTRY_INFO, SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ lang: string; id: string }> };

export const revalidate = 3600;

// Nothing is pre-built; each article is rendered on first request and cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  const row = await fetchLawUpdate(id);
  if (!row) return {};
  const item = localizeLaw(row, lang);
  const meta = pageMetadata(lang, `/news/${item.id}`, item.title, item.summary, "article");
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: item.published_at } };
}

export default async function NewsArticlePage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const row = await fetchLawUpdate(id);
  if (!row) notFound();
  const t = await getT(lang);
  const item = localizeLaw(row, lang);
  const info = COUNTRY_INFO[item.country.toUpperCase()];
  const path = `/${lang}/news/${item.id}`;
  let sourceHost = item.source_url;
  try { sourceHost = new URL(item.source_url).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }

  const article = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: item.title.slice(0, 110),
    description: item.summary,
    articleBody: item.summary,
    inLanguage: HTML_LANG[lang],
    datePublished: item.published_at,
    dateModified: item.published_at,
    url: `${SITE_URL}${path}`,
    mainEntityOfPage: `${SITE_URL}${path}`,
    image: [`${SITE_URL}/icon-512.png`],
    isBasedOn: item.source_url,
    author: { "@type": "Organization", name: "MigraHelp", url: SITE_URL },
    publisher: { "@type": "Organization", name: "MigraHelp", url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.png` } },
    ...(info ? { contentLocation: { "@type": "Country", name: t(info.name) } } : {}),
  };

  return (
    <Page>
      <JsonLd data={article} />
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Изменения в законах"), href: `/${lang}/news` }, { label: item.title }]} />
      <article className="space-y-5">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-slate">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-brand"><span aria-hidden>{info?.flag}</span>{t(info?.name ?? item.country)}</span>
            <span>{t("Опубликовано")}: <time dateTime={item.published_at}>{formatDate(item.published_at, lang)}</time></span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-4xl">{item.title}</h1>
          {item.effective_date && (
            <p className="inline-flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-[14px] font-semibold">
              <CalendarCheck2 size={17} className="text-brand" aria-hidden />
              {t("Вступает в силу")}: <time dateTime={item.effective_date}>{formatDate(item.effective_date, lang)}</time>
            </p>
          )}
        </header>
        <p className="max-w-3xl text-[16px] leading-relaxed text-ink/90 md:text-[17px]">{item.summary}</p>
        <a href={item.source_url} target="_blank" rel="noopener noreferrer"
          className="flex max-w-3xl items-center gap-3 rounded-2xl bg-card p-4 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
          <BadgeCheck size={20} className="shrink-0 text-emerald-500" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{t("Официальный источник")}</span>
            <span className="block truncate text-[13px] text-slate">{sourceHost}</span>
          </span>
          <ArrowUpRight size={16} className="shrink-0 text-slate" aria-hidden />
        </a>
        <ShareButtons title={item.title} path={path} />
      </article>
      <Notice>{t("Это краткий пересказ, а не юридическая консультация. Правила могут измениться — перед подачей документов проверьте актуальные требования по ссылке на источник.")}</Notice>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href={`/${lang}/chat`} className="flex items-center gap-3 rounded-2xl bg-card p-4 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
          <Sparkles size={20} className="shrink-0 text-brand" aria-hidden />
          <span className="min-w-0"><span className="block text-[15px] font-semibold">{t("Спросить MigraAI")}</span><span className="block text-[13px] text-slate">{t("Как это изменение касается именно вас")}</span></span>
        </Link>
        <Link href={`/${lang}/community?country=${item.country}`} className="flex items-center gap-3 rounded-2xl bg-card p-4 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
          <MessagesSquare size={20} className="shrink-0 text-brand" aria-hidden />
          <span className="min-w-0"><span className="block text-[15px] font-semibold">{t("Обсудить в сообществе")}</span><span className="block text-[13px] text-slate">{t("Вопросы и опыт других мигрантов")}</span></span>
        </Link>
      </div>
      <Link href={`/${lang}/news`} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-brand"><ArrowLeft size={15} aria-hidden />{t("Все новости")}</Link>
    </Page>
  );
}
