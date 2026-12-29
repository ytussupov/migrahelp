import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminPushCard } from "@/components/admin/AdminPushCard";
import { AdminPayments } from "@/components/admin/AdminPayments";
import { Page } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Оплаты переводом"), robots: { index: false, follow: false } };
}

/** Owner-only: confirm or reject manual Kaspi transfers (access is checked by the is_admin / admin_* RPCs). */
export default async function AdminPaymentsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><AdminNav /><AdminPushCard /><AdminPayments /></Page>;
}
