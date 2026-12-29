import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, BellRing, Briefcase, Building2, ChevronDown, CircleCheck, FileUp, GraduationCap, Link2, Plane, ShieldCheck, Table2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BusinessLeadForm } from "@/components/business/BusinessLeadForm";
import { Reveal } from "@/components/landing/Reveal";
import { JsonLd } from "@/components/site/JsonLd";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  const title = t("MigraHelp для бизнеса: документы иностранных сотрудников под контролем");
  const description = t("Сроки регистрации, разрешений, РВП и виз всех сотрудников — в одной таблице. Напоминания HR до того, как срок истёк.");
  return {
    title,
    description,
    alternates: { canonical: `/${lang}/business`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}/business`])) },
    openGraph: { title, description, url: `/${lang}/business`, type: "website" },
  };
}

const AUDIENCES: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Building2, title: "Работодатели иностранцев", detail: "HR видит сроки разрешений, регистраций, РВП и виз всех иностранных сотрудников и не пропускает продления." },
  { icon: GraduationCap, title: "Вузы и колледжи", detail: "Международный отдел следит за визами, регистрацией и документами иностранных студентов в одном месте." },
  { icon: Plane, title: "Релокационные агентства", detail: "Документы и сроки всех клиентов под контролем, напоминания приходят заранее." },
];

const STEPS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Link2, title: "Пригласите сотрудников ссылкой", detail: "Отправьте одну ссылку в рабочий чат — сотрудники подключаются со своего телефона." },
  { icon: FileUp, title: "Они сами загружают документы и дают согласие", detail: "Сотрудник решает, какими документами поделиться с организацией. Без согласия вы ничего не видите." },
  { icon: Table2, title: "Вы видите таблицу сроков и получаете напоминания", detail: "Все сроки в одной таблице, а HR получает напоминание заранее — до того, как срок истёк." },
];

const PREVIEW_POINTS: { icon: LucideIcon; text: string }[] = [
  { icon: BellRing, text: "Напоминания HR заранее, а не в последний день" },
  { icon: ShieldCheck, text: "Только документы, которыми сотрудник поделился сам" },
];

type MockRow ={ name: string; doc: string; days: number; tone: "red" | "amber" | "green" };
const MOCK_ROWS: MockRow[] = [
  { name: "Сотрудник 1", doc: "Регистрация", days: 4, tone: "red" },
  { name: "Сотрудник 2", doc: "Разрешение на работу", days: 12, tone: "red" },
  { name: "Сотрудник 3", doc: "Виза", days: 27, tone: "amber" },
  { name: "Сотрудник 4", doc: "РВП", days: 48, tone: "amber" },
  { name: "Сотрудник 5", doc: "Паспорт", days: 210, tone: "green" },
  { name: "Сотрудник 6", doc: "Разрешение на работу", days: 160, tone: "green" },
];
const TONE: Record<MockRow["tone"], { dot: string; chip: string }> = {
  red: { dot: "bg-red-600", chip: "bg-red-600/10 text-red-600" },
  amber: { dot: "bg-amber", chip: "bg-amber/15 text-[#b45309] dark:text-amber" },
  green: { dot: "bg-emerald", chip: "bg-emerald/10 text-emerald" },
};

type Plan = { name: string; price: string; period?: string; detail: string; highlight?: boolean };

const FAQ: [string, string][] = [
  ["Что видит работодатель?", "Только документы и сроки, которыми сотрудник сам поделился с организацией. Остальные файлы в его личном сейфе вам не видны."],
  ["Может ли сотрудник отозвать согласие?", "Да. Сотрудник может в любой момент отозвать доступ — после этого организация перестаёт видеть его документы."],
  ["Где хранятся данные?", "В закрытом хранилище. Доступ есть только у самого сотрудника и у уполномоченных сотрудников вашей организации."],
  ["Как проходит бесплатный пилот?", "Первый месяц бесплатно и без обязательств: мы поможем подключить сотрудников, а после пилота вы решаете, продолжать ли работу."],
  ["Как оплачивать?", "По счёту на ТОО. Цены указаны без НДС."],
  ["Это юридическая консультация?", "Нет. MigraHelp — инструмент для учёта сроков и напоминаний, а не юридическая услуга. Требования и сроки проверяйте в государственных органах."],
];

/** B2B landing: «MigraHelp для бизнеса» — value proposition, dashboard preview, pricing, FAQ and the lead form. */
export default async function BusinessPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const href = (path: string) => `/${lang}${path}`;

  const plans: Plan[] = [
    { name: "Пилот", price: "0 ₸", period: t("первый месяц"), detail: t("Бесплатно и без обязательств, чтобы попробовать на своей команде.") },
    { name: "Старт", price: "15 000 ₸", period: t("в месяц"), detail: t("До %@ сотрудников", 10) },
    { name: "Бизнес", price: "49 000 ₸", period: t("в месяц"), detail: t("До %@ сотрудников", 50), highlight: true },
    { name: "Корпоративный", price: t("от %@ за сотрудника", "900 ₸"), period: t("в месяц"), detail: t("Больше 50 сотрудников, условия по договорённости") },
  ];

  const structured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([question, answer]) => ({ "@type": "Question", name: t(question), acceptedAnswer: { "@type": "Answer", text: t(answer) } })),
  };

  const primary = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[16px] font-semibold text-surface transition hover:opacity-90 sm:w-auto";
  const secondary = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-6 text-[16px] font-semibold transition hover:border-ink/30 sm:w-auto";
  const container = "mx-auto w-full max-w-7xl px-4 md:px-6 lg:px-8";
  const tile = "rounded-2xl border border-line bg-card dark:bg-white/[0.03]";

  return (
    <div className="-mb-16 bg-surface pb-16">
      <JsonLd data={structured} />
      <Reveal />

      {/* Hero */}
      <section aria-labelledby="business-title" className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="hero-glow -left-24 -top-20 size-80 bg-[#5856d6] md:left-[10%] md:size-[28rem]" />
          <span className="hero-glow -right-28 top-24 size-72 bg-[#8b5cf6] md:right-[12%] md:size-96" />
          <span className="hero-glow -bottom-24 left-1/4 size-64 bg-[#10b981] opacity-30 md:size-80" />
          <span className="absolute inset-0 bg-[radial-gradient(circle,color-mix(in_srgb,var(--ink)_14%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]" />
        </div>
        <div className={`${container} relative flex flex-col items-center gap-6 pb-14 pt-12 text-center md:pb-20 md:pt-20`}>
          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface/60 px-3.5 py-1.5 text-[13px] font-medium text-ink/80 backdrop-blur">
            <Briefcase size={14} className="shrink-0 text-brand" aria-hidden />
            <span className="truncate">{t("MigraHelp для бизнеса")}</span>
          </p>
          <h1 id="business-title" className="max-w-4xl text-[30px] font-extrabold [hyphens:manual] [overflow-wrap:normal] min-[400px]:text-[36px] leading-[1.08] tracking-tight sm:text-5xl lg:text-[64px]">
            <span className="bg-linear-to-r from-[#6d6af0] via-[#8b5cf6] to-[#10b981] bg-clip-text text-transparent">{t("Документы иностранных сотрудников под контролем")}</span>
          </h1>
          <p className="max-w-2xl text-[17px] leading-relaxed text-slate md:text-lg">
            {t("Сроки регистрации, разрешений, РВП и виз всех сотрудников — в одной таблице. Напоминания HR до того, как срок истёк.")}
          </p>
          <div className="flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <a href="#lead-form" className={primary}>{t("Оставить заявку")}<ArrowRight size={18} aria-hidden /></a>
            <a href="#pricing" className={secondary}><CircleCheck size={18} className="text-emerald" aria-hidden />{t("Бесплатный пилот на 1 месяц")}</a>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section aria-labelledby="audience-title" className={`${container} space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="audience-title" title={t("Для кого")} /></div>
        <ul className="grid gap-3 md:grid-cols-3 md:gap-4">
          {AUDIENCES.map(({ icon: Icon, title, detail }, index) => (
            <li key={title} data-reveal style={{ transitionDelay: `${index * 80}ms` }} className={`flex flex-col gap-3 p-5 ${tile}`}>
              <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={21} aria-hidden /></span>
              <h3 className="text-[17px] font-bold">{t(title)}</h3>
              <p className="text-[14px] leading-relaxed text-slate">{t(detail)}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title" className={`${container} space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="how-title" title={t("Как это работает")} /></div>
        <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
          {STEPS.map(({ icon: Icon, title, detail }, index) => (
            <li key={title} data-reveal style={{ transitionDelay: `${index * 80}ms` }} className={`relative p-6 ${tile}`}>
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-ink text-[16px] font-bold text-surface">{index + 1}</span>
                <Icon size={20} className="text-brand" aria-hidden />
              </div>
              <h3 className="mt-4 text-[17px] font-bold">{t(title)}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate">{t(detail)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Dashboard preview */}
      <section aria-labelledby="preview-title" className={`${container} grid items-center gap-8 py-12 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div data-reveal className="space-y-4">
          <SectionHeading id="preview-title" title={t("Все сроки в одной таблице")}
            subtitle={t("Красный — срок истекает в ближайшие 2 недели, жёлтый — в течение 2 месяцев, зелёный — всё в порядке.")} />
          <ul className="space-y-2 text-[14px]">
            {PREVIEW_POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2"><Icon size={17} className="mt-0.5 shrink-0 text-emerald" aria-hidden />{t(text)}</li>
            ))}
          </ul>
        </div>
        <div data-reveal className="relative">
          <div aria-hidden className="absolute -inset-6 rounded-[40px] bg-linear-to-br from-[#5856d6]/25 via-[#8b5cf6]/10 to-[#10b981]/20 blur-2xl" />
          <figure className="relative overflow-hidden rounded-[24px] border border-line bg-card shadow-[0_30px_80px_rgba(0,0,0,0.12)] dark:bg-[#0b0b0d] dark:shadow-none">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <span aria-hidden className="flex gap-1.5"><span className="size-2.5 rounded-full bg-ink/15" /><span className="size-2.5 rounded-full bg-ink/15" /><span className="size-2.5 rounded-full bg-ink/15" /></span>
              <span className="min-w-0 flex-1 truncate text-center text-[12px] font-semibold text-slate">{t("Сроки документов")}</span>
              <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">{t("Пример")}</span>
            </div>
            <ul className="divide-y divide-line">
              {MOCK_ROWS.map((row) => (
                <li key={row.name} className="flex items-center gap-3 px-4 py-3">
                  <span className={`size-2.5 shrink-0 rounded-full ${TONE[row.tone].dot}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{t(row.name)}</span>
                    <span className="block truncate text-[12px] text-slate">{t(row.doc)}</span>
                  </span>
                  <span className={`shrink-0 rounded-lg px-2 py-1 text-[12px] font-semibold ${TONE[row.tone].chip}`}>{t("осталось %@ дн.", row.days)}</span>
                </li>
              ))}
            </ul>
            <figcaption className="border-t border-line px-4 py-2.5 text-center text-[12px] text-slate">{t("Пример интерфейса с вымышленными данными")}</figcaption>
          </figure>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="pricing-title" className={`${container} scroll-mt-24 space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="pricing-title" title={t("Тарифы")} subtitle={t("Начните с бесплатного пилота на 1 месяц.")} /></div>
        <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
          {plans.map((plan, index) => (
            <li key={plan.name} data-reveal style={{ transitionDelay: `${(index % 4) * 60}ms` }}
              className={`flex flex-col gap-3 p-5 ${tile} ${plan.highlight ? "ring-2 ring-brand" : ""}`}>
              <p className="text-[13px] font-bold uppercase tracking-wide text-brand">{t(plan.name)}</p>
              <p className="text-[26px] font-extrabold leading-tight tracking-tight">{plan.price}</p>
              {plan.period && <p className="-mt-2 text-[13px] text-slate">{plan.period}</p>}
              <p className="text-[14px] text-ink/85">{plan.detail}</p>
              <a href="#lead-form" className={`mt-auto inline-flex h-11 items-center justify-center rounded-xl px-4 text-[15px] font-semibold ${plan.highlight ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}>
                {index === 0 ? t("Начать пилот") : t("Оставить заявку")}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-slate">{t("Цены без НДС. Оплата по счёту на ТОО.")}</p>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className={`${container} grid gap-8 py-12 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div data-reveal><SectionHeading id="faq-title" title={t("Частые вопросы")} /></div>
        <div className="space-y-3">
          {FAQ.map(([question, answer]) => (
            <details key={question} data-reveal className={`faq group p-5 ${tile}`}>
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-[16px] font-semibold">
                {t(question)}
                <ChevronDown size={18} className="shrink-0 text-slate transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 text-[14px] leading-relaxed text-slate">{t(answer)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Lead form */}
      <section id="lead-form" aria-labelledby="lead-title" className={`${container} scroll-mt-24 grid gap-8 py-12 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div className="space-y-4">
          <SectionHeading id="lead-title" title={t("Оставить заявку")} subtitle={t("Расскажите о вашей организации — мы свяжемся, ответим на вопросы и подключим бесплатный пилот.")} />
          <p className="text-[13px] text-slate">
            {t("Уже подключены?")}{" "}
            <Link href={href("/business/dashboard")} className="font-semibold text-brand hover:underline">{t("Открыть кабинет")}</Link>
          </p>
        </div>
        <BusinessLeadForm />
      </section>

      {/* Disclaimer */}
      <section className={`${container} py-6`}>
        <p className="rounded-2xl border border-line p-4 text-[13px] leading-relaxed text-slate">
          {t("MigraHelp — инструмент для учёта сроков и напоминаний, а не юридическая консультация. Мы не гарантируем результат и не подаём документы за вас. Актуальные требования и сроки проверяйте в государственных органах.")}{" "}
          <Link href={href("/privacy")} className="font-semibold text-brand hover:underline">{t("Как мы используем данные")}</Link>
        </p>
      </section>
    </div>
  );
}

function SectionHeading({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div className="max-w-2xl space-y-2">
      <h2 id={id} className="text-[28px] font-bold leading-tight tracking-tight md:text-[36px]">{title}</h2>
      {subtitle && <p className="text-[15px] text-slate md:text-base">{subtitle}</p>}
    </div>
  );
}
