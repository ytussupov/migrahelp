import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Roadmap } from "@/components/tools/Roadmap";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Легализация"), description: t("Сроки и перечень документов могут зависеть от гражданства и основания пребывания. Сверяйте требования с официальными источниками."), alternates: { canonical: `/${lang}/roadmap` } };
}

export default async function RoadmapPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><Roadmap /></Page>;
}
