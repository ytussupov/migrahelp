import { redirect } from "next/navigation";
import { DEFAULT_LANG, isLang } from "@/i18n/config";

/** The middleware prefixes /billing/cancelled with the language; send the visitor to the profile. */
export default async function LangBillingCancelledPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  redirect(`/${isLang(lang) ? lang : DEFAULT_LANG}/profile?billing=cancelled`);
}
