import { notFound } from "next/navigation";
import { Banknote } from "lucide-react";
import { KandasSubsidy } from "@/components/modules/KandasSubsidy";
import { ModuleHero } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { publicRest } from "@/components/modules/rest";
import { Page } from "@/components/ui";
import { KANDAS_REGIONS_SELECT, normalizeRegion, THEMES, type KandasRegion } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/kandas/subsidy", "Калькулятор субсидий", "Переезд, аренда и сертификат на жильё");

export default async function KandasSubsidyPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const regions = await publicRest<KandasRegion[]>(`kandas_regions?select=${KANDAS_REGIONS_SELECT}&order=quota_kandas.desc`);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.kandas} icon={Banknote} eyebrow={t("Кандасам")} title={t("Калькулятор субсидий")}
        subtitle={t("Переезд, аренда и сертификат на жильё")} />
      <KandasSubsidy initialRegions={regions?.map(normalizeRegion) ?? null} />
    </Page>
  );
}
