import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyStatus } from "@/components/status/MyStatus";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  // Personal page: kept out of search results.
  return {
    title: t("Мой статус"),
    description: t("Вся картина легализации на одном экране: направление, прогресс, ближайшие сроки и документы."),
    alternates: { canonical: `/${lang}/status` },
    robots: { index: false, follow: true },
  };
}

/** «Мой статус»: the user's legalization picture from on-device data (synced with iOS when signed in). */
export default async function StatusPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><MyStatus /></Page>;
}
