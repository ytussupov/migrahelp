import type { Metadata } from "next";
import { FamilyClient } from "@/components/account/FamilyClient";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Семейный профиль"), robots: { index: false } };
}

export default function FamilyPage() {
  return <FamilyClient />;
}
