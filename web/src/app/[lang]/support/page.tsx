import { HelpCircle, Info, Mail } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppLinks, fetchServerAppConfig } from "@/components/account/links";
import { Notice, Page, PageHeader, Row, SectionTitle } from "@/components/ui";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("Помощь и поддержка"),
    description: t("Частые вопросы"),
    alternates: { canonical: `/${lang}/support`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}/support`])) },
  };
}

/** iOS SupportContactView: contact options and FAQ. */
export default async function SupportPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const config = await fetchServerAppConfig();
  const email = AppLinks.supportEmail.includes("@") ? AppLinks.supportEmail : null;
  const faq: [string, string][] = [
    ["Как удалить аккаунт?", t("Профиль → «Удалить аккаунт MigraHelp». Документы, семейный план и история чатов будут удалены.")],
    ["Как отменить подписку?", `${t("Подписки оформляются через Apple: Настройки → ваше имя → Подписки.")} ${t(config.webPurchases ? "Веб-подписку, оформленную на сайте, можно отменить в профиле на сайте; Premium сохранится до конца оплаченного периода. Она также отменяется при удалении аккаунта." : "Веб-подписку, оформленную на сайте, можно отменить, написав в поддержку; она также отменяется при удалении аккаунта.")}`],
    ["Можно ли доверять ответам MigraAI?", t("MigraAI даёт справочную информацию и может ошибаться. Важные требования проверяйте в официальных источниках.")],
  ];
  return (
    <Page>
      <PageHeader eyebrow="MigraHelp" title={t("Помощь и поддержка")} />
      <div className="grid gap-3 md:grid-cols-2">
        {email && <Row icon={Mail} title={t("Написать в поддержку")} detail={email} href={`mailto:${email}?subject=${encodeURIComponent("MigraHelp Web")}`} external />}
        {AppLinks.supportURL && <Row icon={HelpCircle} title={t("Центр поддержки")} href={AppLinks.supportURL} external />}
        {!email && !AppLinks.supportURL && <Row icon={Info} title={t("Контакты поддержки указаны на странице приложения в App Store.")} />}
      </div>
      <Notice>{t("Не отправляйте в письме номера паспорта и другие чувствительные данные.")}</Notice>
      <SectionTitle>{t("Частые вопросы")}</SectionTitle>
      <div className="space-y-3">
        {faq.map(([question, answer]) => (
          <details key={question} className="group rounded-2xl bg-card p-4" open>
            <summary className="cursor-pointer list-none text-[15px] font-semibold">{t(question)}</summary>
            <p className="mt-1.5 text-[14px] text-slate">{answer}</p>
          </details>
        ))}
      </div>
    </Page>
  );
}
