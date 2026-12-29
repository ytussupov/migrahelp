import type { Metadata } from "next";
import { CompanyClient } from "@/components/company/CompanyClient";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Кабинет компании"), robots: { index: false, follow: false } };
}

export default function CompanyPage() {
  return <CompanyClient />;
}
