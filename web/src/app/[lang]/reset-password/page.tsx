import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/account/NewPasswordForm";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("Придумайте новый пароль"), robots: { index: false } };
}

export default function ResetPasswordPage() {
  return <NewPasswordForm />;
}
