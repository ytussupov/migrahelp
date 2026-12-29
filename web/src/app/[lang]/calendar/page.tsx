import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalCalendar } from "@/components/tools/LegalCalendar";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Календарь легализации"), description: t("Добавляйте личные сроки и проверяйте применимость каждого требования. Даты и напоминания хранятся только на этом устройстве."), alternates: { canonical: `/${lang}/calendar` } };
}

export default async function LegalCalendarPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><LegalCalendar /></Page>;
}
