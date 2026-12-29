import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormGenerator } from "@/components/tools/FormGenerator";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Шаблоны документов"), description: t("Черновики заявлений и PDF-формы за минуту"), alternates: { canonical: `/${lang}/tools/forms` } };
}

export default async function FormGeneratorPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><FormGenerator /></Page>;
}
