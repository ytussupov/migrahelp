import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileClient } from "@/components/account/ProfileClient";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Профиль"), robots: { index: false } };
}

export default function ProfilePage() {
  return <Suspense><ProfileClient /></Suspense>;
}
