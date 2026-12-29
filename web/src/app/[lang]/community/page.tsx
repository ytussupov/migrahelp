import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, MessagesSquare, Search } from "lucide-react";
import { AskQuestion } from "@/components/community/AskQuestion";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Notice, Page, PageHeader, inputClass } from "@/components/ui";
import { isLang, type Lang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { COMMUNITY_COUNTRIES, fetchQuestions, formatDate, isCommunityCountry, type CommunityCountry } from "@/lib/community";
import { COUNTRY_INFO } from "@/lib/site";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ country?: string | string[]; q?: string | string[] }> };

const DESCRIPTION = "Вопросы и ответы мигрантов о жизни, документах и работе в Казахстане, США, Великобритании, Франции, Турции и ОАЭ.";

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  const { country, q } = await searchParams;
  const meta = pageMetadata(lang, "/community", t("Сообщество: вопросы и ответы"), t(DESCRIPTION));
  // Filtered / searched views are not separate pages for search engines.
  return country || q ? { ...meta, robots: { index: false, follow: true } } : meta;
}

function listHref(lang: Lang, country: CommunityCountry | null, q: string) {
  const params = new URLSearchParams();
  if (country) params.set("country", country);
  if (q) params.set("q", q);
  const query = params.toString();
  return `/${lang}/community${query ? `?${query}` : ""}`;
}

export default async function CommunityPage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const raw = await searchParams;
  const country = isCommunityCountry(raw.country) ? raw.country : null;
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 80) : "";
  const questions = await fetchQuestions({ country: country ?? undefined, q });

  const chip = (active: boolean) =>
    `inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
      active ? "border-brand bg-brand text-white" : "border-line bg-card text-ink/85 hover:border-brand/40 hover:text-brand"}`;

  return (
    <Page>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сообщество") }]} />
      <PageHeader eyebrow={t("Сообщество")} title={t("Вопросы и ответы")} subtitle={t(DESCRIPTION)} />

      <AskQuestion defaultCountry={country ?? undefined} />

      <div className="space-y-3">
        <form action={`/${lang}/community`} method="get" role="search" className="flex gap-2">
          {country && <input type="hidden" name="country" value={country} />}
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">{t("Поиск по вопросам")}</span>
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden />
            <input type="search" name="q" defaultValue={q} maxLength={80} placeholder={t("Поиск по вопросам")} className={`${inputClass} pl-10`} />
          </label>
          <button type="submit" className="inline-flex h-11 shrink-0 items-center rounded-xl bg-brand-soft px-4 text-[15px] font-semibold text-brand">{t("Найти")}</button>
        </form>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" aria-label={t("Страна")}>
          <Link href={listHref(lang, null, q)} className={chip(!country)} aria-current={!country ? "page" : undefined}>{t("Все страны")}</Link>
          {COMMUNITY_COUNTRIES.map((code) => {
            const info = COUNTRY_INFO[code.toUpperCase()];
            return (
              <Link key={code} href={listHref(lang, code, q)} className={chip(country === code)} aria-current={country === code ? "page" : undefined}>
                <span aria-hidden>{info.flag}</span>{t(info.name)}
              </Link>
            );
          })}
        </nav>
      </div>

      {questions === null ? (
        <Notice tone="red">{t("Не удалось загрузить вопросы. Обновите страницу.")}</Notice>
      ) : questions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card p-8 text-center">
          <MessagesSquare size={30} className="text-brand" aria-hidden />
          <p className="text-[17px] font-bold">{t(q ? "Ничего не найдено" : "Здесь пока нет вопросов")}</p>
          <p className="max-w-md text-[14px] text-slate">
            {t(q ? "Попробуйте другие слова или задайте свой вопрос — сообщество поможет." : "Станьте первым: задайте вопрос о документах, работе или жизни в вашей стране, и другие участники поделятся опытом.")}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {questions.map((question) => {
            const info = COUNTRY_INFO[question.country.toUpperCase()];
            return (
              <li key={question.id}>
                <Link href={`/${lang}/community/${question.id}`}
                  className="block min-w-0 space-y-1.5 rounded-2xl bg-card p-4 transition-colors hover:bg-black/[0.03] md:p-5 dark:hover:bg-white/[0.04]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-slate">
                    <span className="inline-flex items-center gap-1"><span aria-hidden>{info?.flag}</span>{t(info?.name ?? question.country)}</span>
                    {question.city && <span className="inline-flex min-w-0 items-center gap-1"><MapPin size={12} aria-hidden /><span className="truncate">{question.city}</span></span>}
                    <span aria-hidden>·</span>
                    <time dateTime={question.created_at}>{formatDate(question.created_at, lang)}</time>
                  </div>
                  <h2 className="break-words text-[16px] font-bold leading-snug">{question.title}</h2>
                  {question.body && <p className="line-clamp-2 break-words text-[14px] text-slate">{question.body}</p>}
                  <p className="inline-flex items-center gap-1.5 pt-0.5 text-[13px] font-semibold text-brand">
                    <MessageCircle size={14} aria-hidden />{question.answer_count > 0 ? t("Ответы: %lld", question.answer_count) : t("Ответов пока нет")}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Notice>
        {t("Ответы пишут участники сообщества, а не юристы. Это не юридическая консультация — проверяйте информацию на официальных сайтах.")}{" "}
        <Link href={`/${lang}/chat`} className="font-semibold text-brand">{t("Спросить MigraAI")}</Link>
      </Notice>
    </Page>
  );
}
