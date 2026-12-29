import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentCheck } from "@/components/tools/DocumentCheck";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Проверка документов"), description: t("Укажите дату окончания документа — покажем, сколько осталось, и напомним заранее."), alternates: { canonical: `/${lang}/scan` } };
}

export default async function DocumentCheckPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><DocumentCheck /></Page>;
}
