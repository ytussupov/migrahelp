import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, ArrowUp, BadgeCheck, Building2, Calculator, CalendarClock, ChevronDown, CircleCheck, FileText, Gift, Globe2, Hash, HeartPulse,
  Landmark, Languages, ListChecks, Map, MapPin, MapPinned, Plus, Route, ShieldCheck, Signature, Sparkles, UserSquare, Volume2,
} from "lucide-react";
import Link from "next/link";
import { JsonLd } from "@/components/site/JsonLd";
import { KAZAKHSTAN_PATH } from "@/data/migrationPath";
import { INTL_PHRASES } from "@/data/intlPhrasesData";
import { ProductTabs } from "./ProductTabs";
import { Reveal } from "./Reveal";
import { Testimonials } from "./Testimonials";
import type { Translate } from "@/components/services/parts";
import { HTML_LANG, type Lang } from "@/i18n/config";
import { CITIES, CITY_IDS, type CityID } from "@/lib/cities";
import { APP_STORE_URL, COUNTRY_INFO, SITE_URL } from "@/lib/site";
import { CITY_GUIDE_TAGLINE, isCityGuideID } from "@/data/cityGuides";

/** Brand-ish accent per destination country, used for the card band. */
const COUNTRY_ACCENT: Record<string, [string, string]> = {
  KZ: ["#00a3c4", "#f2c230"], US: ["#1e3a8a", "#dc2626"], GB: ["#012169", "#c8102e"],
  FR: ["#0055a4", "#ef4135"], TR: ["#e30a17", "#f97316"], AE: ["#00732f", "#0f766e"],
};
const KZ_TAGLINE = "eGov · ЦОН · vmp.gov.kz · ОСМС";

const FAQ: [string, string][] = [
  ["MigraHelp бесплатный?", "Да. Гиды, карта, калькуляторы, разговорники и чек-листы доступны бесплатно. Premium добавляет безлимитные вопросы MigraAI и расширенные проверки документов — оформлять его не обязательно."],
  ["Для каких стран есть информация?", "Казахстан (Алматы и Астана), США (Нью-Йорк), Великобритания (Лондон), Франция (Париж), Турция (Стамбул) и ОАЭ (Дубай)."],
  ["Зачем создавать аккаунт?", "Аккаунт сохраняет отмеченные шаги, документы и сроки и синхронизирует их между сайтом и приложением для iPhone. Читать гиды можно и без регистрации."],
  ["Можно ли доверять ответам MigraAI?", "MigraAI помогает разобраться в процедурах, но может ошибаться и не заменяет юриста или госорган. Перед подачей документов проверяйте требования на официальных сайтах — ссылки есть в каждом гиде."],
  ["Как защищены мои документы?", "Файлы хранятся в закрытом хранилище и доступны только вашему аккаунту. Вы можете удалить документы или весь аккаунт в профиле."],
  ["На каких языках работает MigraHelp?", "На русском, английском, казахском, турецком, китайском и хинди. Язык можно сменить в меню сайта."],
];

/** Public landing page for signed-out visitors (server-rendered for search engines). */
export function Landing({ lang, t }: { lang: Lang; t: Translate }) {
  const href = (path: string) => `/${lang}${path === "/" ? "" : path}`;
  const signup = `${href("/login")}?mode=signup`;

  const features: { icon: LucideIcon; title: string; detail: string; path: string }[] = [
    { icon: FileText, title: "Документы", detail: "Сейф для документов: сроки действия, напоминания и проверка по фото.", path: "/documents" },
    { icon: CalendarClock, title: "Сроки и напоминания", detail: "Календарь легализации с напоминаниями за 30, 14 и 3 дня до срока.", path: "/calendar" },
    { icon: Map, title: "Карта мест и услуг", detail: "ЦОНы, миграционные службы, банки, клиники и консульства на карте города.", path: "/map" },
    { icon: ListChecks, title: "Пошаговые гиды", detail: "Инструкции по ВНЖ, работе, медицине и учёбе со ссылками на официальные сайты.", path: "/services" },
    { icon: Languages, title: "Разговорник", detail: "Фразы для госорганов, врача, банка и транспорта на местном языке.", path: "/phrasebook" },
    { icon: Calculator, title: "Калькуляторы", detail: "Зарплата после налогов, дни пребывания и расходы на переезд.", path: "/tools/salary" },
  ];
  const steps: [string, string][] = [
    ["Выберите страну и город", "Мы покажем требования, службы и маршрут именно для вашего направления."],
    ["Получите пошаговый план", "Отмечайте выполненные шаги, храните документы и получайте напоминания о сроках."],
    ["Спрашивайте MigraAI", "Если что-то непонятно — задайте вопрос и получите понятное объяснение следующего шага."],
  ];
  const trust: { icon: LucideIcon; title: string; detail: string }[] = [
    { icon: BadgeCheck, title: "Официальные источники", detail: "Каждый гид ссылается на государственные сайты: eGov, USCIS, GOV.UK, France-Visas, e-Devlet, ICP. Требования меняются — мы показываем, где их проверить." },
    { icon: ShieldCheck, title: "Защита данных", detail: "Документы хранятся в закрытом хранилище и доступны только вам. Аккаунт и данные можно удалить в профиле в любой момент." },
    { icon: Gift, title: "Бесплатный план", detail: "Гиды, карта, калькуляторы и чек-листы бесплатны. Premium — по желанию, для безлимитного MigraAI и расширенных проверок." },
  ];

  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "MigraHelp",
      alternateName: ["Migrahelp", "Migra Help", "МиграХелп", "Мигра Хелп"],
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      sameAs: [APP_STORE_URL],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "MigraHelp",
      alternateName: ["Migrahelp", "migrahelp.org", "МиграХелп"],
      url: `${SITE_URL}/${lang}`,
      inLanguage: HTML_LANG[lang],
      description: t("Пошаговый план легализации, сейф документов, MigraAI и карта нужных мест для переезда в Казахстан, США, Великобританию, Францию, Турцию и ОАЭ."),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map(([question, answer]) => ({ "@type": "Question", name: t(question), acceptedAnswer: { "@type": "Answer", text: t(answer) } })),
    },
  ];

  const primary = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[16px] font-semibold text-surface transition hover:opacity-90 sm:w-auto";
  const secondary = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-6 text-[16px] font-semibold transition hover:border-ink/30 sm:w-auto";
  const container = "mx-auto w-full max-w-7xl px-4 md:px-6 lg:px-8";
  const tile = "rounded-2xl border border-line bg-card dark:bg-white/[0.03]";

  const productTabs = [
    { id: "roadmap", label: t("Легализация"), icon: <Route size={16} aria-hidden />, href: href("/roadmap"), detail: t("Отмечайте выполненные шаги, храните документы и получайте напоминания о сроках."), panel: <RoadmapPreview t={t} /> },
    { id: "documents", label: t("Документы"), icon: <FileText size={16} aria-hidden />, href: href("/documents"), detail: t("Сейф для документов: сроки действия, напоминания и проверка по фото."), panel: <DocumentsPreview t={t} /> },
    { id: "ai", label: "MigraAI", icon: <Sparkles size={16} aria-hidden />, href: href("/chat"), detail: t("Ответы на вопросы о визах, статусе и документах простым языком — с учётом вашей страны."), panel: <ChatPreview t={t} /> },
    { id: "map", label: t("Карта"), icon: <Map size={16} aria-hidden />, href: href("/map"), detail: t("ЦОНы, миграционные службы, банки, клиники и консульства на карте города."), panel: <MapPreview t={t} /> },
    { id: "phrasebook", label: t("Разговорник"), icon: <Languages size={16} aria-hidden />, href: href("/phrasebook"), detail: t("Фразы для госорганов, врача, банка и транспорта на местном языке."), panel: <PhrasebookPreview t={t} transcription={lang === "ru"} /> },
  ].map((tab) => ({ ...tab, cta: t("Открыть раздел") }));

  return (
    <div className="-mb-16 bg-surface pb-16">
      <JsonLd data={structured} />
      <Reveal />

      {/* Hero */}
      <section aria-labelledby="landing-title" className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="hero-glow -left-24 -top-20 size-80 bg-[#5856d6] md:left-[10%] md:size-[28rem]" />
          <span className="hero-glow -right-28 top-24 size-72 bg-[#8b5cf6] md:right-[12%] md:size-96" />
          <span className="hero-glow -bottom-24 left-1/4 size-64 bg-[#10b981] opacity-30 md:size-80" />
          {/* Thin abstract rings + dotted grid, faded towards the edges. */}
          <span className="absolute left-1/2 top-10 size-[34rem] -translate-x-1/2 rounded-full border border-ink/[0.06] md:size-[46rem]" />
          <span className="absolute left-1/2 top-28 size-[22rem] -translate-x-1/2 rounded-full border border-ink/[0.06] md:size-[30rem]" />
          <span className="absolute inset-0 bg-[radial-gradient(circle,color-mix(in_srgb,var(--ink)_14%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]" />
        </div>
        <div className={`${container} relative flex flex-col items-center gap-6 pb-14 pt-12 text-center md:pb-20 md:pt-20 lg:pt-24`}>
          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface/60 px-3.5 py-1.5 text-[13px] font-medium text-ink/80 backdrop-blur">
            <span className="size-1.5 shrink-0 rounded-full bg-emerald" aria-hidden />
            <span className="truncate">{t("Помощник для переезда и легализации")}</span>
          </p>
          <h1 id="landing-title" className="max-w-4xl text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[68px]">
            <span className="block">{t("Переезд без хаоса")}</span>
            <span className="block bg-linear-to-r from-[#6d6af0] via-[#8b5cf6] to-[#10b981] bg-clip-text text-transparent">{t("План, документы и ответы — в одном месте")}</span>
          </h1>
          <p className="max-w-2xl text-[17px] leading-relaxed text-slate md:text-lg">
            {t("MigraHelp ведёт по шагам легализации в Казахстане, США, Великобритании, Франции, Турции и ОАЭ: что оформить, в каком порядке и где — со ссылками на официальные источники.")}
          </p>
          <div className="flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link href={signup} className={primary}>{t("Начать бесплатно")}<ArrowRight size={18} aria-hidden /></Link>
            <a href="#destinations" className={secondary}><MapPinned size={18} aria-hidden />{t("Выбрать страну")}</a>
          </div>
          <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-slate">
            {["Бесплатный план", "Регистрация по email", "6 языков интерфейса"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5"><CircleCheck size={15} className="text-emerald" aria-hidden />{t(item)}</span>
            ))}
          </p>
          <Link href={href("/business")} className="inline-flex min-h-11 items-center gap-1.5 text-center text-[14px] font-semibold text-brand hover:underline">
            <span>{t("Для бизнеса: сроки документов иностранных сотрудников")}</span><ArrowRight size={15} className="shrink-0" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Product switcher */}
      <section aria-labelledby="product-title" className={`${container} space-y-8 py-12 md:py-16`}>
        <div data-reveal><SectionHeading id="product-title" title={t("Всё, что нужно после переезда")} subtitle={t("Инструменты, которые заменяют десятки вкладок, чатов и заметок.")} center /></div>
        <div data-reveal><ProductTabs tabs={productTabs} label={t("Всё, что нужно после переезда")} /></div>
      </section>

      {/* Destinations */}
      <section id="destinations" aria-labelledby="destinations-title" className={`${container} scroll-mt-24 space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="destinations-title" title={t("Куда вы переезжаете?")} subtitle={t("Выберите город — откроются официальные сервисы, гиды и карта нужных мест.")} /></div>
        <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {CITY_IDS.map((city, index) => <DestinationCard key={city} city={city} lang={lang} t={t} delay={index} />)}
          <li data-reveal>
            <Link href={href("/map")} className="group flex h-full min-h-[132px] flex-col justify-between rounded-2xl border border-dashed border-line p-4 transition hover:border-brand/50 md:min-h-[168px] md:p-5">
              <Map size={26} className="text-brand" aria-hidden />
              <span>
                <span className="block text-[15px] font-bold md:text-[16px]">{t("Карта мест и услуг")}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-brand">{t("Открыть карту")}<ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              </span>
            </Link>
          </li>
        </ul>
      </section>

      {/* Features */}
      <section aria-labelledby="features-title" className={`${container} space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="features-title" title={t("Инструменты для каждого шага")} /></div>
        <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
          <li data-reveal className="sm:col-span-2">
            <Link href={href("/chat")} className="group relative flex h-full min-h-[200px] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 p-6 text-white transition hover:-translate-y-0.5"
              style={{ background: "radial-gradient(120% 120% at 0% 0%, #6d6af0 0%, #4f46e5 35%, #1e1b4b 75%), #1e1b4b" }}>
              <span aria-hidden className="pointer-events-none absolute -bottom-16 -right-10 size-56 rounded-full bg-[#10b981]/40 blur-3xl" />
              <span className="relative grid size-11 place-items-center rounded-xl bg-white/15"><Sparkles size={22} aria-hidden /></span>
              <span className="relative space-y-1.5">
                <span className="block text-xl font-bold">MigraAI</span>
                <span className="block max-w-md text-[14px] text-white/85">{t("Ответы на вопросы о визах, статусе и документах простым языком — с учётом вашей страны.")}</span>
                <span className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold">{t("Спросите о следующем шаге")}<ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              </span>
            </Link>
          </li>
          {features.map(({ icon: Icon, title, detail, path }, index) => (
            <li key={title} data-reveal style={{ transitionDelay: `${(index % 2) * 80}ms` }}>
              <Link href={href(path)} className={`group flex h-full flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-brand/30 ${tile}`}>
                <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={21} aria-hidden /></span>
                <span className="text-[16px] font-bold">{t(title)}</span>
                <span className="text-[14px] leading-relaxed text-slate">{t(detail)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title" className={`${container} space-y-6 py-12`}>
        <div data-reveal><SectionHeading id="how-title" title={t("Как это работает")} /></div>
        <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
          {steps.map(([title, detail], index) => (
            <li key={title} data-reveal style={{ transitionDelay: `${index * 80}ms` }} className={`relative p-6 ${tile}`}>
              <span className="grid size-10 place-items-center rounded-full bg-ink text-[16px] font-bold text-surface">{index + 1}</span>
              <h3 className="mt-4 text-[17px] font-bold">{t(title)}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate">{t(detail)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section aria-labelledby="trust-title" className={`${container} py-12`}>
        <div data-reveal className={`space-y-6 rounded-3xl p-6 md:p-10 ${tile}`}>
          <SectionHeading id="trust-title" title={t("Честно и прозрачно")} />
          <ul className="grid gap-6 md:grid-cols-3">
            {trust.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="space-y-2">
                <span className="grid size-11 place-items-center rounded-xl bg-emerald/10 text-emerald"><Icon size={21} aria-hidden /></span>
                <h3 className="text-[16px] font-bold">{t(title)}</h3>
                <p className="text-[14px] leading-relaxed text-slate">{t(detail)}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line pt-5 text-[13px] text-slate">
            {t("MigraHelp — справочный сервис, а не юридическая фирма: мы не подаём документы за вас и не гарантируем результат.")}{" "}
            <Link href={href("/privacy")} className="font-semibold text-brand hover:underline">{t("Как мы используем данные")}</Link>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className={`${container} grid gap-8 py-12 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div data-reveal><SectionHeading id="faq-title" title={t("Частые вопросы")} subtitle={t("Не нашли ответ? Напишите нам — ссылка «Поддержка» внизу страницы.")} /></div>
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

      {/* Real reviews (renders nothing until a review is approved) */}
      <Testimonials lang={lang} t={t} className={`${container} py-12`} />

      {/* Final CTA */}
      <section className={`${container} py-12`}>
        <div data-reveal className="relative overflow-hidden rounded-3xl border border-line bg-card px-6 py-14 text-center dark:bg-white/[0.03] md:px-12 md:py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <span className="hero-glow -left-16 -top-24 size-64 bg-[#5856d6] opacity-35" />
            <span className="hero-glow -bottom-24 -right-16 size-64 bg-[#10b981] opacity-25" />
          </div>
          <div className="relative">
            <h2 className="text-[30px] font-extrabold leading-tight tracking-tight md:text-5xl">{t("Начните бесплатно — без карты")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-[16px] text-slate">{t("Регистрация занимает минуту. Прогресс сохранится на всех устройствах.")}</p>
            <div className="mx-auto mt-8 flex max-w-sm flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
              <Link href={signup} className={primary}>{t("Начать бесплатно")}<ArrowRight size={18} aria-hidden /></Link>
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={secondary}>{t("Скачать в App Store")}</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ id, title, subtitle, center = false }: { id: string; title: string; subtitle?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl space-y-2 ${center ? "mx-auto text-center" : ""}`}>
      <h2 id={id} className="text-[28px] font-bold leading-tight tracking-tight md:text-[36px]">{title}</h2>
      {subtitle && <p className="text-[15px] text-slate md:text-base">{subtitle}</p>}
    </div>
  );
}

function DestinationCard({ city, lang, t, delay }: { city: CityID; lang: Lang; t: Translate; delay: number }) {
  const { country, title } = CITIES[city];
  const info = COUNTRY_INFO[country];
  const [from, to] = COUNTRY_ACCENT[country] ?? ["#5856d6", "#5c6bf2"];
  const tagline = isCityGuideID(city) ? CITY_GUIDE_TAGLINE[city] : KZ_TAGLINE;
  return (
    <li data-reveal style={{ transitionDelay: `${(delay % 2) * 70}ms` }}>
      <Link href={`/${lang}/services/${city}`}
        className="group flex h-full min-h-[132px] flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:-translate-y-0.5 hover:border-ink/20 dark:bg-white/[0.03] md:min-h-[168px]">
        <span className="h-1" style={{ background: `linear-gradient(90deg, ${from}, ${to})` }} aria-hidden />
        <span className="flex flex-1 flex-col gap-3 p-4 md:p-5">
          <span className="flex items-center justify-between">
            <span className="text-[30px] leading-none md:text-[34px]" aria-hidden>{info?.flag}</span>
            <ArrowRight size={18} className="text-slate transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-[16px] font-bold md:text-[18px]">{t(title)}</span>
            <span className="block text-[13px] font-medium text-slate">{t(info?.name ?? "")}</span>
          </span>
          <span className="mt-auto hidden line-clamp-1 text-[12px] text-slate/90 sm:block">{tagline}</span>
        </span>
      </Link>
    </li>
  );
}

/** Window frame around an illustrative product preview (static markup mirroring the app UI — no figures or user data). */
function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-6 rounded-[40px] bg-linear-to-br from-[#5856d6]/25 via-[#8b5cf6]/10 to-[#10b981]/20 blur-2xl" />
      <div className="relative overflow-hidden rounded-[24px] border border-line bg-card shadow-[0_30px_80px_rgba(0,0,0,0.12)] dark:bg-[#0b0b0d] dark:shadow-none">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <span aria-hidden className="flex gap-1.5"><span className="size-2.5 rounded-full bg-ink/15" /><span className="size-2.5 rounded-full bg-ink/15" /><span className="size-2.5 rounded-full bg-ink/15" /></span>
          <span className="min-w-0 flex-1 truncate text-center text-[12px] font-semibold text-slate">{title}</span>
          <span aria-hidden className="w-[42px]" />
        </div>
        <div className="space-y-3 p-4 md:p-5">{children}</div>
      </div>
    </div>
  );
}

function RoadmapPreview({ t }: { t: Translate }) {
  return (
    <Frame title={t("Маршрут легализации")}>
      <div className="flex items-center gap-3 rounded-2xl p-4 text-white" style={{ background: "linear-gradient(135deg, #5856d6, #5c6bf2)" }}>
        <Route size={26} aria-hidden />
        <div className="min-w-0">
          <p className="text-[16px] font-bold">{t("Казахстан")}</p>
          <p className="text-[12px] text-white/85">{t("Персональные сроки · напоминания 30/14/3")}</p>
        </div>
      </div>
      <ol className="space-y-2">
        {KAZAKHSTAN_PATH.slice(0, 4).map((step, index) => (
          <li key={step.id} className="flex items-start gap-3 rounded-xl bg-canvas p-3 dark:bg-white/[0.04]">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${index === 0 ? "bg-emerald text-white" : "bg-brand-soft text-brand"}`}>
              {index === 0 ? <CircleCheck size={16} aria-hidden /> : index + 1}
            </span>
            <span className="min-w-0 pt-0.5 text-left text-[14px] font-semibold leading-snug">{t(step.title)}</span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

function DocumentsPreview({ t }: { t: Translate }) {
  const docs: [string, LucideIcon][] = [["Паспорт", UserSquare], ["Виза / ВНЖ", Globe2], ["ИИН", Hash], ["Договор", Signature]];
  return (
    <Frame title={t("Сейф документов")}>
      <ul className="space-y-2">
        {docs.map(([title, Icon]) => (
          <li key={title} className="flex items-center gap-3 rounded-xl bg-canvas p-3 dark:bg-white/[0.04]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={18} aria-hidden /></span>
            <span className="min-w-0 flex-1 text-left text-[15px] font-semibold">{t(title)}</span>
            <ShieldCheck size={18} className="shrink-0 text-emerald" aria-hidden />
          </li>
        ))}
      </ul>
      <p className="flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-[15px] font-semibold text-white"><Plus size={18} aria-hidden />{t("Добавить документ")}</p>
    </Frame>
  );
}

function ChatPreview({ t }: { t: Translate }) {
  return (
    <Frame title="MigraAI">
      <div className="flex gap-2.5 text-left">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Sparkles size={16} aria-hidden /></span>
        <p className="rounded-2xl rounded-tl-md bg-canvas px-3.5 py-2.5 text-[14px] leading-relaxed dark:bg-white/[0.06]">
          {t("Я MigraAI. Могу помочь с переездом, документами и адаптацией. Ответы носят информационный характер: важные требования проверяйте по официальным источникам.")}
        </p>
      </div>
      <p className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-brand px-3.5 py-2.5 text-left text-[14px] leading-relaxed text-white">
        {t("Какие документы нужны после приезда в Казахстан?")}
      </p>
      <div className="flex flex-wrap gap-2">
        {["Как получить ИИН иностранцу?", "Как открыть счёт в банке нерезиденту?"].map((prompt) => (
          <span key={prompt} className="rounded-full border border-line px-3 py-1.5 text-left text-[13px] font-medium text-ink/80">{t(prompt)}</span>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-full border border-line py-1.5 pl-4 pr-1.5">
        <span className="min-w-0 flex-1 truncate text-left text-[14px] text-slate">{t("Напишите ваш вопрос…")}</span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white"><ArrowUp size={16} aria-hidden /></span>
      </div>
    </Frame>
  );
}

function MapPreview({ t }: { t: Translate }) {
  const categories: [string, LucideIcon][] = [["ЦОН и госорганы", Landmark], ["Банки", Building2], ["Медицина", HeartPulse], ["Посольства", Globe2]];
  const pins = [["18%", "30%"], ["62%", "22%"], ["40%", "58%"], ["78%", "64%"], ["24%", "76%"]];
  return (
    <Frame title={t("Карта мест и услуг")}>
      <div className="-mx-1 flex gap-2 overflow-hidden px-1">
        {categories.map(([title, Icon], index) => (
          <span key={title} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold ${index === 0 ? "bg-brand text-white" : "bg-canvas text-ink/80 dark:bg-white/[0.06]"}`}>
            <Icon size={13} aria-hidden />{t(title)}
          </span>
        ))}
      </div>
      <div aria-hidden className="relative h-56 overflow-hidden rounded-2xl bg-[#e8eef5] dark:bg-[#111827]">
        <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.7)_2px,transparent_2px),linear-gradient(rgba(255,255,255,0.7)_2px,transparent_2px)] [background-size:56px_56px] dark:bg-[linear-gradient(90deg,rgba(255,255,255,0.06)_2px,transparent_2px),linear-gradient(rgba(255,255,255,0.06)_2px,transparent_2px)]" />
        <span className="absolute -left-10 top-1/2 h-6 w-[140%] -rotate-12 bg-white/90 dark:bg-white/10" />
        <span className="absolute -right-8 bottom-6 size-28 rounded-full bg-[#c7e6d4] dark:bg-[#10b981]/20" />
        {pins.map(([left, top], index) => (
          <span key={index} className="absolute -translate-x-1/2 -translate-y-full" style={{ left, top }}>
            <MapPin size={28} className={index === 2 ? "text-[#10b981]" : "text-brand"} fill="currentColor" stroke="white" strokeWidth={1.5} />
          </span>
        ))}
      </div>
    </Frame>
  );
}

function PhrasebookPreview({ t, transcription }: { t: Translate; transcription: boolean }) {
  const phrases = INTL_PHRASES.us.filter((phrase) => phrase.category === "docs").slice(0, 3);
  return (
    <Frame title={`${t("Разговорник")} · English`}>
      <ul className="space-y-2">
        {phrases.map((phrase) => (
          <li key={phrase.id} className="flex items-start gap-3 rounded-xl bg-canvas p-3.5 text-left dark:bg-white/[0.04]">
            <span className="min-w-0 flex-1 space-y-0.5">
              <span lang="en" className="block text-[15px] font-semibold">{phrase.text}</span>
              {transcription && <span className="block text-[13px] italic text-slate">{phrase.cyrillic}</span>}
              <span className="block text-[13px] text-ink/80">{t(phrase.meaning)}</span>
            </span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Volume2 size={15} aria-hidden /></span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
