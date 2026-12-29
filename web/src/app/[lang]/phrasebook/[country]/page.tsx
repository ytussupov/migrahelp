import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Languages } from "lucide-react";
import { IntlPhrasebook } from "@/components/modules/IntlPhrasebook";
import { ModuleHero } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { THEMES } from "@/data/modules";
import { INTL_PHRASEBOOK_COUNTRIES, INTL_PHRASEBOOK_META, isIntlPhrasebookCountry } from "@/data/intlPhrasebook";
import { isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string; country: string }> };

const SUBTITLE = "Фразы для первых недель: документы, жильё, врач, банк, работа. С транскрипцией и озвучкой, работают без интернета.";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => INTL_PHRASEBOOK_COUNTRIES.map((country) => ({ lang, country })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, country } = await params;
  if (!isLang(lang) || !isIntlPhrasebookCountry(country)) return {};
  const t = await getT(lang);
  const metadata = await moduleMetadata(Promise.resolve({ lang }), `/phrasebook/${country}`, "Разговорник", SUBTITLE);
  const title = `${t("Разговорник")} · ${t(INTL_PHRASEBOOK_META[country].title)}`;
  return { ...metadata, title, openGraph: { ...metadata.openGraph, title } };
}

export default async function IntlPhrasebookPage({ params }: Props) {
  const { lang, country } = await params;
  if (!isLang(lang) || !isIntlPhrasebookCountry(country)) notFound();
  const t = await getT(lang);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.language} icon={Languages} eyebrow={t(INTL_PHRASEBOOK_META[country].title)} title={t("Разговорник")} subtitle={t(SUBTITLE)} />
      <IntlPhrasebook country={country} />
    </Page>
  );
}
