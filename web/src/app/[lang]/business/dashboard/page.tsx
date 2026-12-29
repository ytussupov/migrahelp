import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BusinessDashboard } from "@/components/business/BusinessDashboard";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ invite?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Кабинет организации"), robots: { index: false }, alternates: { canonical: `/${lang}/business/dashboard` } };
}

/** B2B cabinet: organization roster, document expiry overview, team and invites (`?invite=<token>` accepts an invite). */
export default async function BusinessDashboardPage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { invite } = await searchParams;
  const token = typeof invite === "string" && /^[a-f0-9]{32,128}$/.test(invite) ? invite : null;
  return <Page wide><BusinessDashboard inviteToken={token} /></Page>;
}
