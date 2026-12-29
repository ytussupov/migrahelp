import { notFound } from "next/navigation";
import { Briefcase, Building2, CircleDollarSign, FileBadge, Users } from "lucide-react";
import { PartnerOffers } from "@/components/modules/ClientKit";
import { ModuleHero, ModuleRow } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/work", "Работа и ИП", "Посчитайте зарплату на руки и пройдите шаги регистрации ИП.");

export default async function WorkPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const tint = THEMES.work.tint;
  return (
    <Page wide>
      <ModuleHero theme={THEMES.work} icon={Briefcase} eyebrow={t("Работа и бизнес")} title={t("Работа и ИП")}
        subtitle={t("Посчитайте зарплату на руки и пройдите шаги регистрации ИП.")} />
      <div className="grid gap-3 md:grid-cols-2">
        <ModuleRow href={`/${lang}/work/salary`} icon={CircleDollarSign} tint={tint} badge="2026"
          title={t("Калькулятор зарплаты")} detail={t("«Грязными» и «на руки» по ставкам 2026 года")} />
        <ModuleRow href={`/${lang}/guides/work.ip`} icon={Building2} tint={tint}
          title={t("Открытие ИП для иностранца")} detail={t("7 шагов: от ИИН до отчётности")} />
        <ModuleRow href={`/${lang}/guides/work.permit`} icon={FileBadge} tint={tint}
          title={t("Разрешение трудовому иммигранту")} detail={t("Работа у физлиц · eGov.kz · предоплата ИПН")} />
        <ModuleRow href={`/${lang}/guides/work.eaeu`} icon={Users} tint={tint}
          title={t("Работа для граждан ЕАЭС")} detail={t("Трудовой договор, РВП, ИИН, ОСМС")} />
      </div>
      <PartnerOffers module="work" tint={tint} />
    </Page>
  );
}
