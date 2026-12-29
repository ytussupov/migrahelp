import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Rss } from "lucide-react";
import { NewsList } from "@/components/community/NewsList";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Notice, Page, PageHeader } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { fetchLawUpdates, localizeLaw } from "@/lib/community";

type Props = { params: Promise<{ lang: string }> };

export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  const meta = pageMetadata(lang, "/news", t("Изменения в законах"), t("Проверенные изменения миграционных правил в Казахстане, США, Великобритании, Франции, Турции и ОАЭ со ссылками на официальные источники."));
  return { ...meta, alternates: { ...meta.alternates, types: { "application/rss+xml": `/${lang}/news/rss.xml` } } };
}

export default async function NewsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const items = (await fetchLawUpdates()).map((row) => localizeLaw(row, lang));
  return (
    <Page>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Изменения в законах") }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader eyebrow={t("Новости")} title={t("Изменения в законах")}
          subtitle={t("Проверенные изменения миграционных правил в Казахстане, США, Великобритании, Франции, Турции и ОАЭ со ссылками на официальные источники.")} />
        <a href={`/${lang}/news/rss.xml`} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-ink/85 hover:border-brand/40 hover:text-brand md:h-9">
          <Rss size={14} className="text-amber-500" aria-hidden />RSS
        </a>
      </div>
      <NewsList items={items} />
      <Notice>{t("Это краткий пересказ, а не юридическая консультация. Правила могут измениться — перед подачей документов проверьте актуальные требования по ссылке на источник.")}</Notice>
    </Page>
  );
}
