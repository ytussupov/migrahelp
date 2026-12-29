import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEFAULT_LANG, isLang } from "@/i18n/config";

/** Stripe Checkout return URL → profile in the visitor's language. */
export default async function BillingCancelledPage() {
  const saved = (await cookies()).get("lang")?.value;
  redirect(`/${isLang(saved) ? saved : DEFAULT_LANG}/profile?billing=cancelled`);
}
