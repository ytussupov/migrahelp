import { notFound } from "next/navigation";
import { Sun } from "lucide-react";
import { KandasHub } from "@/components/modules/KandasHub";
import { ModuleHero, NoticeCard } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { publicRest } from "@/components/modules/rest";
import { Page } from "@/components/ui";
import { KANDAS_REGIONS_SELECT, KANDAS_ROADMAP_PATH, normalizeRegion, THEMES, type KandasRegion, type RoadmapRecord } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/kandas", "Кандасам", "Статус, вид на жительство, гражданство, регионы расселения и господдержка.");

export default async function KandasPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const [regions, roadmaps] = await Promise.all([
    publicRest<KandasRegion[]>(`kandas_regions?select=${KANDAS_REGIONS_SELECT}&order=quota_kandas.desc`),
    publicRest<RoadmapRecord[]>(KANDAS_ROADMAP_PATH),
  ]);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.kandas} icon={Sun} eyebrow={t("Qandas · Кандас")} title={t("Кандасам")}
        subtitle={t("Статус, вид на жительство, гражданство, регионы расселения и господдержка.")} />
      <KandasHub initialRegions={regions?.map(normalizeRegion) ?? null} initialStepCount={roadmaps?.[0]?.roadmap_steps.length ?? null} />
      <NoticeCard>{t("Квоты и размеры выплат устанавливаются ежегодно. По данным фонда «Отандастар», в 2026 году статус кандаса присваивают при переселении в Абайскую, Акмолинскую, Восточно-Казахстанскую, Костанайскую, Павлодарскую, Северо-Казахстанскую или Улытаускую область. Перед подачей заявления уточните условия в центре занятости, ЦОН или на eGov.kz.")}</NoticeCard>
    </Page>
  );
}
