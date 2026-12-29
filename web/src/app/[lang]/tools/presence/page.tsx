import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PresenceCalculator } from "@/components/tools/PresenceCalculator";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Калькулятор пребывания"), description: t("Учитываются даты въезда и выезда, включая оба дня."), alternates: { canonical: `/${lang}/tools/presence` } };
}

export default async function PresenceCalculatorPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><PresenceCalculator /></Page>;
}
