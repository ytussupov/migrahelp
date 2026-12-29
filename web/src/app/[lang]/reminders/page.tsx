import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReminderSettings } from "@/components/reminders/ReminderSettings";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("Напоминания о сроках"),
    description: t("Получайте напоминания о сроках регистрации, визы и документов на email и телефон — даже когда сайт и приложение закрыты."),
    alternates: { canonical: `/${lang}/reminders` },
    robots: { index: false }, // personal settings page; also receives unsubscribe tokens
  };
}

export default async function RemindersPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><ReminderSettings /></Page>;
}
