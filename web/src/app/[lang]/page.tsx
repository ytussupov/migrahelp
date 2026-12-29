import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/core/Dashboard";
import { SignedInOnly, SignedOutOnly } from "@/components/core/SignedOutOnly";
import { Landing } from "@/components/landing/Landing";
import { pageMetadata } from "@/components/services/seo";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  const title = `MigraHelp — ${t("Переезд без хаоса: план, документы и ответы — в одном месте")}`;
  const meta = pageMetadata(lang, "", title,
    t("Пошаговый план легализации, сейф документов, MigraAI и карта нужных мест для переезда в Казахстан, США, Великобританию, Францию, Турцию и ОАЭ."));
  return { ...meta, title: { absolute: title } };
}

/** Signed-out visitors get the server-rendered landing page; signed-in users get their personal dashboard. */
export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <>
      <SignedOutOnly><Landing lang={lang} t={t} /></SignedOutOnly>
      <SignedInOnly><Page wide><Dashboard /></Page></SignedInOnly>
    </>
  );
}
