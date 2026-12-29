import type { Metadata } from "next";
import { Suspense } from "react";
import { MapExplore } from "@/components/core/map/MapExplore";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("Карта мест и услуг"),
    description: `${t("ЦОН и госорганы")}, ${t("Банки")}, ${t("Медицина")}, ${t("Жильё")}, ${t("Посольства")} — ${t("Алматы")}, ${t("Астана")}, ${t("Париж")}, ${t("Лондон")}, ${t("Нью-Йорк")}.`,
    alternates: { canonical: `/${lang}/map` },
  };
}

export default function MapPage() {
  return (
    <Suspense>
      <MapExplore />
    </Suspense>
  );
}
