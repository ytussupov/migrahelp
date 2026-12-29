import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StatusPlanner } from "@/components/intl-tools/StatusPlanner";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Сроки статуса"), description: t("Напоминания о продлении визы, ВНЖ и документов"), alternates: { canonical: `/${lang}/tools/status` } };
}

export default async function StatusPlannerPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><StatusPlanner /></Page>;
}
