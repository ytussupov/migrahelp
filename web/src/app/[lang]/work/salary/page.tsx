import { notFound } from "next/navigation";
import { CircleDollarSign } from "lucide-react";
import { ModuleHero } from "@/components/modules/ModuleKit";
import { SalaryCalculator } from "@/components/modules/SalaryCalculator";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/work/salary", "Калькулятор зарплаты", "«Грязными» и «на руки» по ставкам 2026 года");

export default async function SalaryPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.work} icon={CircleDollarSign} eyebrow={t("Работа и ИП")} title={t("Калькулятор зарплаты")}
        subtitle={t("«Грязными» и «на руки» по ставкам 2026 года")} />
      <SalaryCalculator />
    </Page>
  );
}
