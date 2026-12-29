import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JoinCompanyClient } from "@/components/company/JoinCompanyClient";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Приглашение от работодателя"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function JoinCompanyPage({ params }: Props) {
  const { lang, token } = await params;
  if (!isLang(lang) || !/^[0-9a-f]{32,128}$/i.test(token)) notFound();
  return <JoinCompanyClient token={token} />;
}
