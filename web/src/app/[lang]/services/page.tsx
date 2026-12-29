import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui";
import { ServicesHub } from "@/components/services/ServicesHub";
import { pageMetadata } from "@/components/services/seo";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return pageMetadata(lang, "/services", t("Сервисы для переезда: гиды, карта, калькуляторы и разговорники"),
    t("Пошаговые гиды по документам, карта нужных мест, калькуляторы и разговорники для Казахстана, США, Великобритании, Франции, Турции и ОАЭ."));
}

export default async function ServicesPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page wide><ServicesHub /></Page>;
}
