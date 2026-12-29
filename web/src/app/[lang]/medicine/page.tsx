import { notFound } from "next/navigation";
import { BriefcaseMedical, HeartPulse, Pill, Stethoscope } from "lucide-react";
import { PartnerOffers } from "@/components/modules/ClientKit";
import { MedicineSearch } from "@/components/modules/MedicineSearch";
import { ModuleHero, ModuleRow, NoticeCard } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/medicine", "Медицина", "Найдите действующее вещество знакомого лекарства и разберитесь с поликлиникой и страховкой.");

export default async function MedicinePage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { q } = await searchParams;
  const t = await getT(lang);
  const tint = THEMES.health.tint;
  return (
    <Page wide>
      <ModuleHero theme={THEMES.health} icon={HeartPulse} eyebrow={t("Медицинский навигатор")} title={t("Медицина")}
        subtitle={t("Найдите действующее вещество знакомого лекарства и разберитесь с поликлиникой и страховкой.")} />
      <MedicineSearch initialQuery={typeof q === "string" ? q.slice(0, 100) : ""} />
      <div className="grid gap-3 md:grid-cols-2">
        <ModuleRow href={`/${lang}/guides/health.polyclinic`} icon={Stethoscope} tint={tint}
          title={t("Поликлиника и медицинская страховка")} detail={t("Чек-лист прикрепления и ДМС")} />
        <ModuleRow href={`/${lang}/guides/health.foreigners`} icon={BriefcaseMedical} tint={tint}
          title={t("Медстрахование для иностранцев")} detail={t("ОСМС, ДМС и бесплатная помощь")} />
        <ModuleRow href="https://maps.apple.com/?q=%D0%B0%D0%BF%D1%82%D0%B5%D0%BA%D0%B0" external icon={Pill} tint={tint}
          title={t("Аптеки рядом")} detail={t("Открыть поиск в Картах")} />
      </div>
      <PartnerOffers module="health" tint={tint} />
      <NoticeCard icon={HeartPulse} tint={tint}>
        {t("Информация о лекарствах справочная и не заменяет консультацию врача или фармацевта. Не меняйте препарат и дозировку без назначения врача. В экстренной ситуации звоните 103 или 112.")}
      </NoticeCard>
    </Page>
  );
}
