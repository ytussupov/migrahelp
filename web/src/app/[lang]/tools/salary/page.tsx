import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntlSalaryCalculator } from "@/components/intl-tools/IntlSalaryCalculator";
import { Page, PageHeader } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Зарплата на руки"), description: t("Оценка зарплаты на руки в США, Великобритании и Франции по ставкам 2026 года"), alternates: { canonical: `/${lang}/tools/salary` } };
}

export default async function IntlSalaryPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page wide>
      <PageHeader eyebrow={t("Инструменты")} title={t("Зарплата на руки")} subtitle={t("Оценка зарплаты на руки в США, Великобритании и Франции по ставкам 2026 года")} />
      <IntlSalaryCalculator />
    </Page>
  );
}
