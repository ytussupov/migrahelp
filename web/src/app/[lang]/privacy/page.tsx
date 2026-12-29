import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppLinks, fetchServerAppConfig } from "@/components/account/links";
import { Page, PageHeader } from "@/components/ui";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("Правила и данные MigraHelp"),
    description: t("Коротко о том, какие данные использует приложение и зачем. Полные документы доступны по ссылкам ниже."),
    alternates: { canonical: `/${lang}/privacy`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}/privacy`])) },
  };
}

/** iOS PrivacyTermsView: short summary of data use with links to the full documents. */
export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const config = await fetchServerAppConfig();
  const sections: [string, string][] = [
    ["Данные аккаунта", t("Email, язык интерфейса и сведения о переезде используются для входа, синхронизации профиля и персонализации подсказок.")],
    ["MigraAI", t("Когда вы задаёте вопрос MigraAI или создаёте черновик заявления, текст запроса, недавняя история диалога, страна и город из профиля, а также поля выбранного вами документа передаются серверу MigraHelp и AI-провайдеру %@ для подготовки ответа. Передача происходит только после вашего согласия, которое можно отозвать в чате. AI-ответы могут ошибаться и не заменяют консультацию юриста или государственного органа.", config.aiLabel ?? t("AI-провайдер"))],
    ...(config.documentAI ? [["Распознавание документов", t("Если вы запускаете распознавание, проверку документа или договора, файл временно обрабатывается AI-провайдером %@ для извлечения полей. Это происходит только по вашему запросу.", config.visionLabel ?? t("AI-провайдер"))] as [string, string]] : []),
    ["Хранение и защита", t("Данные аккаунта хранятся в Supabase. Документы размещаются в закрытом хранилище и доступны только аккаунту владельца. Не добавляйте номера документов в свободные поля чата. Удалите аккаунт из профиля, чтобы удалить связанные данные.")],
    ["Аналитика сайта", t("Сайт использует Vercel Web Analytics и Speed Insights, чтобы считать посещения страниц и измерять скорость загрузки. Они работают без cookie, не собирают персональные данные и не отслеживают вас на других сайтах.")],
    ["Авторизация Apple", t("Для отзыва разрешения Apple при удалении аккаунта токен обновления хранится на сервере в зашифрованном виде. Он не хранится в приложении.")],
    ["Подписка", [
      t("Подписка Premium оформляется через Apple. Управляйте продлением или отменой в настройках подписок Apple ID. Удаление аккаунта MigraHelp само по себе не отменяет биллинг Apple."),
      config.webPurchases
        ? t("На сайте Premium оплачивается картой через CloudPayments: платёжные данные вводятся в защищённой форме CloudPayments, MigraHelp не получает и не хранит данные карты. Мы получаем только статус оплаты, сумму и идентификатор подписки. Веб-подписку можно отменить в профиле; при удалении аккаунта она отменяется.")
        : config.stripeCheckout ? t("На сайте Premium оплачивается картой через Stripe. Подписка продлевается автоматически каждый месяц; при удалении аккаунта веб-подписка отменяется.") : "",
    ].filter(Boolean).join(" ")],
    ["Условия использования", t("MigraHelp предоставляет справочную информацию об адаптации и переезде. Сервис не является юридической фирмой, не подаёт документы от вашего имени и не гарантирует результат. Проверяйте действующие требования у компетентных органов.")],
  ];
  return (
    <Page>
      <PageHeader eyebrow={t("Конфиденциальность")} title={t("Правила и данные MigraHelp")}
        subtitle={t("Коротко о том, какие данные использует приложение и зачем. Полные документы доступны по ссылкам ниже.")} />
      <div className="grid gap-3 md:grid-cols-2">
        {sections.map(([title, body]) => (
          <section key={title} className="space-y-1.5 rounded-2xl bg-card p-4">
            <h2 className="text-[15px] font-semibold">{t(title)}</h2>
            <p className="text-[14px] leading-relaxed text-slate">{body}</p>
          </section>
        ))}
      </div>
      <div className="flex flex-col gap-2 text-[15px] font-semibold text-brand sm:flex-row sm:gap-6">
        <a href={AppLinks.privacyURL} target="_blank" rel="noopener noreferrer">{t("Полная политика конфиденциальности")} ↗</a>
        <a href={AppLinks.termsURL} target="_blank" rel="noopener noreferrer">{t("Полные условия использования")} ↗</a>
      </div>
    </Page>
  );
}
