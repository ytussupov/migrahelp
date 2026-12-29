import { notFound } from "next/navigation";
import { BadgeCheck, Route } from "lucide-react";
import { GuideChecklist } from "@/components/modules/GuideChecklist";
import { ModuleHero, NoticeCard } from "@/components/modules/ModuleKit";
import { publicRest } from "@/components/modules/rest";
import { Page } from "@/components/ui";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { KANDAS_FLOW_GUIDE_ID, KANDAS_FLOW_LINKS, KANDAS_ROADMAP_PATH, sortRoadmapSteps, THEMES, type RoadmapRecord } from "@/data/modules";
import type { Metadata } from "next";

type Props = { params: Promise<{ lang: string }> };

const loadRoadmap = () => publicRest<RoadmapRecord[]>(KANDAS_ROADMAP_PATH).then((rows) => rows?.[0] ?? null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  const roadmap = await loadRoadmap();
  const title = roadmap ? t(roadmap.title) : t("Путь кандаса");
  const description = roadmap?.summary ? t(roadmap.summary) : t("Статус → ВНЖ → гражданство · документы и переводы");
  return {
    title, description,
    alternates: { canonical: `/${lang}/kandas/path`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}/kandas/path`])) },
  };
}

/** The kandas_flow roadmap shown as a guide with a synced checklist (fetchKandasRoadmap + GuideDetailView). */
export default async function KandasPathPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const roadmap = await loadRoadmap();
  if (!roadmap) notFound();
  const tint = THEMES.kandas.tint;
  const steps = sortRoadmapSteps(roadmap.roadmap_steps)
    .map((step) => ({ id: step.step_key, title: step.title, detail: step.detail, checklist: step.documents }));
  return (
    <Page wide>
      <ModuleHero theme={THEMES.kandas} icon={Route} eyebrow={t("Кандасам")} title={t(roadmap.title)} subtitle={roadmap.summary ? t(roadmap.summary) : ""} />
      <GuideChecklist guideID={KANDAS_FLOW_GUIDE_ID} steps={steps} tint={tint} />
      <section className="space-y-2.5 rounded-[18px] bg-card p-4">
        <h2 className="text-[15px] font-bold">{t("Официальные источники")}</h2>
        {KANDAS_FLOW_LINKS.map((link) => (
          <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] font-semibold hover:underline">
            <BadgeCheck size={16} style={{ color: tint }} />{t(link.title)}
          </a>
        ))}
      </section>
      <NoticeCard>{t("Требования и сроки меняются и зависят от гражданства и статуса. Перед подачей проверьте их на официальных сайтах или в ЦОН. Это справочная информация, а не юридическая консультация.")}</NoticeCard>
    </Page>
  );
}
