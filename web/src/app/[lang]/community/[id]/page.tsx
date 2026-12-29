import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { QuestionActions, QuestionThread } from "@/components/community/QuestionThread";
import { pageMetadata } from "@/components/services/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { JsonLd } from "@/components/site/JsonLd";
import { ShareButtons } from "@/components/site/ShareButtons";
import { Notice, Page } from "@/components/ui";
import { HTML_LANG, isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { fetchQuestion, formatDate } from "@/lib/community";
import { COUNTRY_INFO, SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ lang: string; id: string }> };

// Always fresh: answers are posted from the page itself.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  const data = await fetchQuestion(id);
  if (!data) return { robots: { index: false } };
  const { question, answers } = data;
  const description = (question.body || answers[0]?.body || question.title).replace(/\s+/g, " ").slice(0, 160);
  const meta = pageMetadata(lang, `/community/${question.id}`, question.title, description, "article");
  // The canonical URL is in the question's own language; unanswered questions stay out of the index until answered.
  const canonical = `/${isLang(question.lang) ? question.lang : lang}/community/${question.id}`;
  return { ...meta, alternates: { canonical }, robots: { index: answers.length > 0, follow: true } };
}

export default async function QuestionPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const data = await fetchQuestion(id);
  if (!data) notFound();
  const { question, answers } = data;
  const t = await getT(lang);
  const info = COUNTRY_INFO[question.country.toUpperCase()];
  const path = `/${lang}/community/${question.id}`;
  const participant = t("Участник");

  const toAnswer = (answer: (typeof answers)[number]) => ({
    "@type": "Answer",
    text: answer.body,
    dateCreated: answer.created_at,
    upvoteCount: answer.vote_count,
    url: `${SITE_URL}${path}#answer-${answer.id}`,
    author: { "@type": "Person", name: answer.author_name || participant },
  });
  const accepted = answers.find((answer) => answer.is_accepted);
  const qaPage = {
    "@context": "https://schema.org",
    "@type": "QAPage",
    inLanguage: HTML_LANG[isLang(question.lang) ? question.lang : lang],
    mainEntity: {
      "@type": "Question",
      name: question.title,
      text: question.body || question.title,
      answerCount: answers.length,
      dateCreated: question.created_at,
      author: { "@type": "Person", name: question.author_name || participant },
      ...(accepted ? { acceptedAnswer: toAnswer(accepted) } : {}),
      ...(answers.some((answer) => !answer.is_accepted) ? { suggestedAnswer: answers.filter((answer) => !answer.is_accepted).map(toAnswer) } : {}),
    },
  };

  return (
    <Page>
      {answers.length > 0 && <JsonLd data={qaPage} />}
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[
        { label: t("Сообщество"), href: `/${lang}/community` },
        ...(info ? [{ label: t(info.name), href: `/${lang}/community?country=${question.country}` }] : []),
        { label: question.title },
      ]} />
      <article className="space-y-3 rounded-2xl bg-card p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-slate">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-brand"><span aria-hidden>{info?.flag}</span>{t(info?.name ?? question.country)}</span>
          {question.city && <span className="inline-flex min-w-0 items-center gap-1"><MapPin size={12} aria-hidden /><span className="truncate">{question.city}</span></span>}
          <span aria-hidden>·</span>
          <span>{question.author_name || participant}</span>
          <span aria-hidden>·</span>
          <time dateTime={question.created_at}>{formatDate(question.created_at, lang)}</time>
        </div>
        <h1 className="break-words text-2xl font-bold tracking-tight md:text-3xl">{question.title}</h1>
        {question.body && <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/90 md:text-[16px]">{question.body}</p>}
        <QuestionActions questionId={question.id} ownerId={question.owner_id} />
      </article>

      <Notice>
        {t("Ответы пишут участники сообщества, а не юристы. Это не юридическая консультация — проверяйте информацию на официальных сайтах.")}{" "}
        <Link href={`/${lang}/chat`} className="font-semibold text-brand">{t("Спросить MigraAI")}</Link>
      </Notice>

      <QuestionThread questionId={question.id} questionOwnerId={question.owner_id} initialAnswers={answers} />

      <ShareButtons title={question.title} path={path} />
      <Link href={`/${lang}/community`} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-brand"><ArrowLeft size={15} aria-hidden />{t("Все вопросы")}</Link>
    </Page>
  );
}
