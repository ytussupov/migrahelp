import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminLeads } from "@/components/admin/AdminLeads";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminPushCard } from "@/components/admin/AdminPushCard";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Заявки бизнеса"), robots: { index: false, follow: false } };
}

/** Owner-only: B2B leads from /business (access is checked by the is_admin / admin_* RPCs). */
export default async function AdminLeadsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><AdminNav /><AdminPushCard /><AdminLeads /></Page>;
}
