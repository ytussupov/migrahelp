import { notFound } from "next/navigation";
import { Languages } from "lucide-react";
import { ModuleHero } from "@/components/modules/ModuleKit";
import { Phrasebook } from "@/components/modules/Phrasebook";
import { moduleMetadata } from "@/components/modules/meta";
import { publicRest } from "@/components/modules/rest";
import { Page } from "@/components/ui";
import { PHRASE_COLUMNS, THEMES, type Phrase } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/phrasebook", "Разговорник", "Ключевые фразы на русском и казахском с транскрипцией и озвучкой.");

export default async function PhrasebookPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const phrases = await publicRest<Phrase[]>(`phrasebook_phrases?select=${PHRASE_COLUMNS}&order=category.asc,position.asc`);
  return (
    <Page wide>
      <ModuleHero theme={THEMES.language} icon={Languages} eyebrow={t("Языковой помощник")} title={t("Разговорник")}
        subtitle={t("Ключевые фразы на русском и казахском с транскрипцией и озвучкой.")} />
      <Phrasebook initial={phrases} />
    </Page>
  );
}
