import { notFound } from "next/navigation";
import { Banknote } from "lucide-react";
import { ExpensePlanner } from "@/components/modules/ExpensePlanner";
import { ModuleHero, NoticeCard } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/expenses", "Калькулятор расходов", "Впишите суммы для вашего случая — посчитаем бюджет на переезд.");

export default async function ExpensesPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.budget} icon={Banknote} eyebrow={t("Планирование")} title={t("Калькулятор расходов")}
        subtitle={t("Впишите суммы для вашего случая — посчитаем бюджет на переезд.")} />
      <ExpensePlanner />
      <NoticeCard>{t("Суммы зависят от гражданства, статуса, региона и выбранных услуг, поэтому приложение не подставляет их само. Актуальные пошлины смотрите на eGov.kz, цены на перевод и нотариуса — у исполнителей.")}</NoticeCard>
    </Page>
  );
}
