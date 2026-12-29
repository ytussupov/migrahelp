import { notFound } from "next/navigation";
import { Car, CarFront, IdCard } from "lucide-react";
import { PartnerOffers } from "@/components/modules/ClientKit";
import { ModuleHero, ModuleRow } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/auto", "Авто", "Водительские права и автомобиль на иностранных номерах.");

export default async function AutoPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const tint = THEMES.auto.tint;
  return (
    <Page wide>
      <ModuleHero theme={THEMES.auto} icon={Car} eyebrow={t("Авто-навигатор")} title={t("Авто")}
        subtitle={t("Водительские права и автомобиль на иностранных номерах.")} />
      <div className="grid gap-3 md:grid-cols-2">
        <ModuleRow href={`/${lang}/guides/auto.license`} icon={IdCard} tint={tint}
          title={t("Водительское удостоверение")} detail={t("Езда по иностранным правам и обмен")} />
        <ModuleRow href={`/${lang}/guides/auto.import`} icon={CarFront} tint={tint}
          title={t("Ввоз и регистрация автомобиля")} detail={t("Временный ввоз, ОГПО, постановка на учёт")} />
      </div>
      <PartnerOffers module="auto" tint={tint} />
    </Page>
  );
}
