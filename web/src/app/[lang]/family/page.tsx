import { notFound } from "next/navigation";
import { BadgeCheck, GraduationCap, Users } from "lucide-react";
import { PartnerOffers } from "@/components/modules/ClientKit";
import { ModuleHero, ModuleRow } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { publicRest } from "@/components/modules/rest";
import { Universities } from "@/components/modules/Universities";
import { Page } from "@/components/ui";
import { INSTITUTION_COLUMNS, THEMES, type EducationInstitution } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/family", "Семья и учёба", "Детский сад, школа, признание дипломов и вузы Казахстана.");

export default async function FamilyPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const tint = THEMES.family.tint;
  const institutions = await publicRest<EducationInstitution[]>(
    `education_institutions?select=${INSTITUTION_COLUMNS}&kind=eq.university&order=city.asc,name_ru.asc`);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.family} icon={Users} eyebrow={t("Семейный навигатор")} title={t("Семья и учёба")}
        subtitle={t("Детский сад, школа, признание дипломов и вузы Казахстана.")} />
      <div className="grid gap-3 md:grid-cols-2">
        <ModuleRow href={`/${lang}/guides/family.school`} icon={GraduationCap} tint={tint}
          title={t("Детский сад и школа")} detail={t("Очередь, зачисление, документы")} />
        <ModuleRow href={`/${lang}/guides/family.nostrification`} icon={BadgeCheck} tint={tint}
          title={t("Признание дипломов и аттестатов")} detail={t("Нострификация: апостиль, перевод, заявление")} />
      </div>
      <Universities initial={institutions} />
      <PartnerOffers module="family" tint={tint} />
    </Page>
  );
}
