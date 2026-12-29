import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import { Notice, Page } from "@/components/ui";
import { GuideDetail } from "@/components/services/GuideDetail";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { JsonLd } from "@/components/site/JsonLd";
import { ShareButtons } from "@/components/site/ShareButtons";
import { VerifiedLine } from "@/components/status/VerifiedLine";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";
import { getT } from "@/i18n/translate";
import { ALL_GUIDES, guideByID } from "@/data/guides";
import { MODULE_THEMES } from "@/data/moduleThemes";

type Props = { params: Promise<{ lang: string; id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => ALL_GUIDES.map((guide) => ({ lang, id: guide.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  const guide = guideByID(id);
  if (!isLang(lang) || !guide) return {};
  const t = await getT(lang);
  return pageMetadata(lang, `/guides/${guide.id}`, t(guide.title), t(guide.summary), "article");
}

export default async function GuidePage({ params }: Props) {
  const { lang, id } = await params;
  const guide = guideByID(id);
  if (!isLang(lang) || !guide) notFound();
  const t = await getT(lang);
  const tint = MODULE_THEMES[guide.theme].tint;
  const path = `/${lang}/guides/${guide.id}`;
  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: t(guide.title),
    description: t(guide.summary),
    inLanguage: HTML_LANG[lang],
    url: `${SITE_URL}${path}`,
    step: guide.steps.map((step, index) => ({ "@type": "HowToStep", position: index + 1, name: t(step.title), text: t(step.detail) })),
  };
  return (
    <Page wide>
      <JsonLd data={howTo} />
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сервисы"), href: `/${lang}/services` }, { label: t(guide.title) }]} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <GuideDetail guideID={guide.id} />
          <VerifiedLine lang={lang} t={t} verifiedAt={guide.verifiedAt} sources={guide.links} />
          <ShareButtons title={t(guide.title)} path={path} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24">
          {guide.links.length > 0 && (
            <section className="space-y-2.5 rounded-[18px] bg-card p-4">
              <h2 className="text-[15px] font-bold">{t("Официальные источники")}</h2>
              <ul className="space-y-2">
                {guide.links.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg text-[13px] font-semibold hover:text-brand">
                      <BadgeCheck size={16} className="shrink-0" style={{ color: tint }} aria-hidden />
                      <span className="min-w-0 flex-1">{t(link.title)}</span>
                      <ArrowUpRight size={13} aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Notice>{t(guide.notice ?? "Требования и сроки меняются и зависят от гражданства и статуса. Перед подачей проверьте их на официальных сайтах или в ЦОН. Это справочная информация, а не юридическая консультация.")}</Notice>
        </aside>
      </div>
    </Page>
  );
}
