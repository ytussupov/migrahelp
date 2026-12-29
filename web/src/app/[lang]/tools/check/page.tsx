import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiDocumentCheck } from "@/components/tools/AiDocumentCheck";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("AI-проверка документа"),
    description: t("Загрузите фото, PDF или текст заявления — AI найдёт пустые поля, расхождения в написании имени, истёкшие даты, неверные форматы и отсутствие подписи, перевода или апостиля."),
    alternates: { canonical: `/${lang}/tools/check` },
  };
}

export default async function AiDocumentCheckPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><AiDocumentCheck /></Page>;
}
