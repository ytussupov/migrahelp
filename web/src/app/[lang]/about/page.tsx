import { BadgeCheck, Building, CalendarClock, FileText, Globe2, HelpCircle, Languages, ListChecks, Mail, MapPinned, RefreshCw, Scale, Sparkles, Target } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLinks } from "@/components/account/links";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { JsonLd } from "@/components/site/JsonLd";
import { ReviewForm } from "@/components/status/ReviewForm";
import { Notice, Page, PageHeader, Row, SectionTitle } from "@/components/ui";
import { ALL_GUIDES } from "@/data/guides";
import { CITY_GUIDES } from "@/data/cityGuides";
import { KAZAKHSTAN_PATH } from "@/data/migrationPath";
import { HTML_LANG, isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { COMPANY_BIN, COMPANY_COUNTRY, COMPANY_LEGAL_NAME, CONTENT_VERIFIED_AT, formatVerifiedAt } from "@/lib/company";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

const DESCRIPTION = "MigraHelp помогает переезжать без хаоса: пошаговые гиды по легализации, сроки, документы и ответы со ссылками на официальные источники.";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return pageMetadata(lang, "/about", t("О MigraHelp"), t(DESCRIPTION));
}

/** Official websites the guides actually link to (counted from the guide data, not a marketing number). */
function officialHosts(): string[] {
  const urls = [
    ...ALL_GUIDES.flatMap((guide) => guide.links.map((link) => link.url)),
    ...KAZAKHSTAN_PATH.map((step) => step.url),
    ...Object.values(CITY_GUIDES).flatMap((guide) => guide.sections.flatMap((section) => section.steps.map((step) => step.url))),
  ];
  const hosts = new Set<string>();
  for (const url of urls) {
    try { hosts.add(new URL(url).hostname.replace(/^www\./, "")); } catch { /* skip malformed */ }
  }
  return [...hosts].sort();
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const email = AppLinks.supportEmail.includes("@") ? AppLinks.supportEmail : null;
  const hosts = officialHosts();
  const verified = formatVerifiedAt(CONTENT_VERIFIED_AT, HTML_LANG[lang]);
  const highlighted = ["egov.kz", "vmp.gov.kz", "adilet.zan.kz", "uscis.gov", "gov.uk", "service-public.fr", "u.ae"].filter((host) => hosts.includes(host));

  const organization: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "MigraHelp",
    url: SITE_URL,
    logo: `${SITE_URL}/icon.png`,
    description: t(DESCRIPTION),
    ...(COMPANY_LEGAL_NAME ? { legalName: COMPANY_LEGAL_NAME } : {}),
    ...(COMPANY_BIN ? { taxID: COMPANY_BIN } : {}),
    ...(COMPANY_LEGAL_NAME && COMPANY_COUNTRY ? { address: { "@type": "PostalAddress", addressCountry: COMPANY_COUNTRY } } : {}),
    ...(email ? { email, contactPoint: { "@type": "ContactPoint", contactType: "customer support", email, availableLanguage: ["ru", "en", "kk", "tr", "zh", "hi"] } } : {}),
  };

  const features: [LucideIcon, string, string][] = [
    [ListChecks, "Пошаговые гиды", "Маршруты легализации для Казахстана, США, Великобритании, Франции, Турции и ОАЭ: что сделать, в каком порядке и где проверить."],
    [CalendarClock, "Сроки и напоминания", "Календарь легализации, срок пребывания и даты окончания документов — чтобы ничего не просрочить."],
    [FileText, "Сейф документов", "Закрытое хранилище документов с датами окончания и проверкой по фото."],
    [Sparkles, "MigraAI", "Ответы на вопросы о переезде со ссылками на официальные источники. AI может ошибаться — важное проверяйте."],
    [MapPinned, "Карта и сервисы", "ЦОНы, миграционные службы, поликлиники и другие нужные места в вашем городе."],
    [Languages, "6 языков", "Русский, английский, казахский, турецкий, китайский и хинди."],
  ];

  return (
    <Page>
      <JsonLd data={organization} />
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("О MigraHelp") }]} />
      <PageHeader eyebrow="MigraHelp" title={t("О MigraHelp")} subtitle={t(DESCRIPTION)} />

      <section className="space-y-2 rounded-2xl bg-card p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-[17px] font-bold"><Target size={18} className="text-brand" aria-hidden />{t("Наша миссия")}</h2>
        <p className="text-[15px] leading-relaxed text-slate">{t("Переезд в другую страну — это десятки процедур, сроков и документов на незнакомом языке. Мы собираем их в понятный план на вашем языке, чтобы вы тратили время на новую жизнь, а не на поиск правил.")}</p>
      </section>

      <section className="space-y-3">
        <SectionTitle>{t("Что делает MigraHelp")}</SectionTitle>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([Icon, title, detail]) => (
            <li key={title} className="space-y-1.5 rounded-2xl bg-card p-4">
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={18} aria-hidden /></span>
              <h3 className="text-[15px] font-bold">{t(title)}</h3>
              <p className="text-[13px] leading-relaxed text-slate">{t(detail)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <SectionTitle>{t("Как мы проверяем информацию")}</SectionTitle>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1.5 rounded-2xl bg-card p-4">
            <BadgeCheck size={20} className="text-emerald" aria-hidden />
            <h3 className="text-[15px] font-bold">{t("Только официальные источники")}</h3>
            <p className="text-[13px] leading-relaxed text-slate">{t("Шаги гидов опираются на сайты госорганов и тексты нормативных актов. Ссылки на источники указаны в каждом гиде — вы можете проверить всё сами.")}</p>
          </div>
          <div className="space-y-1.5 rounded-2xl bg-card p-4">
            <RefreshCw size={20} className="text-emerald" aria-hidden />
            <h3 className="text-[15px] font-bold">{t("Регулярная сверка")}</h3>
            <p className="text-[13px] leading-relaxed text-slate">{t("Мы периодически сверяем гиды с источниками и указываем дату последней проверки на странице гида. Последняя проверка: %@.", verified)}</p>
          </div>
          <div className="space-y-1.5 rounded-2xl bg-card p-4">
            <HelpCircle size={20} className="text-emerald" aria-hidden />
            <h3 className="text-[15px] font-bold">{t("Нашли неточность?")}</h3>
            <p className="text-[13px] leading-relaxed text-slate">{t("Правила меняются. Если информация устарела, напишите нам со ссылкой на источник — мы проверим и исправим.")}</p>
          </div>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate">
          <Globe2 size={15} className="text-brand" aria-hidden />
          {t("Гиды ссылаются на %lld официальных сайтов", hosts.length)}
          {highlighted.length > 0 && <span>— {highlighted.join(", ")}…</span>}
        </p>
      </section>

      <section className="space-y-2 rounded-2xl p-4 md:p-5" style={{ background: "color-mix(in srgb, var(--amber) 10%, transparent)" }}>
        <h2 className="flex items-center gap-2 text-[17px] font-bold"><Scale size={18} className="text-amber" aria-hidden />{t("Это не юридическая консультация")}</h2>
        <p className="text-[14px] leading-relaxed text-ink/90">{t("MigraHelp — справочный сервис, а не юридическая фирма и не государственный орган. Мы не подаём документы за вас и не гарантируем результат. Требования зависят от гражданства, основания и статуса — перед подачей проверяйте их на официальных сайтах или у компетентных органов, а в сложных случаях обращайтесь к юристу.")}</p>
      </section>

      <section className="space-y-3">
        <SectionTitle>{t("Контакты")}</SectionTitle>
        <div className="grid gap-3 md:grid-cols-2">
          {email && <Row icon={Mail} title={t("Написать в поддержку")} detail={email} href={`mailto:${email}?subject=${encodeURIComponent("MigraHelp")}`} external />}
          <Row icon={HelpCircle} title={t("Помощь и поддержка")} href={`/${lang}/support`} />
        </div>
        <Notice>{t("Не отправляйте в письме номера паспорта и другие чувствительные данные.")}</Notice>
        {COMPANY_LEGAL_NAME && (
          <p className="flex items-start gap-2 text-[13px] text-slate">
            <Building size={15} className="mt-0.5 shrink-0" aria-hidden />
            <span>{COMPANY_LEGAL_NAME}{COMPANY_BIN ? ` · ${t("БИН")} ${COMPANY_BIN}` : ""}</span>
          </p>
        )}
        <p className="text-[13px] text-slate">
          <Link href={`/${lang}/privacy`} className="font-semibold text-brand hover:underline">{t("Правила и данные MigraHelp")}</Link>
        </p>
      </section>

      <ReviewForm />
    </Page>
  );
}
