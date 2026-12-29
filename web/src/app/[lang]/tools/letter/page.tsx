import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LetterDraft } from "@/components/tools/LetterDraft";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Генератор заявления"), description: t("AI создаёт только проект текста. Он не является официальной формой, не отправляет заявление и не заменяет проверку требований адресатом. Подпись и подачу выполните через указанный государственный сервис."), alternates: { canonical: `/${lang}/tools/letter` } };
}

export default async function LetterDraftPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><LetterDraft /></Page>;
}
