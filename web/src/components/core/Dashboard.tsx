"use client";

import type { LucideIcon } from "lucide-react";
import { LatestNews } from "@/components/community/LatestNews";
import { Activity, ArrowLeftRight, Briefcase, Building2, CalendarClock, Car, CircleCheck, Crown, FilePlus, FileSearch, FileSignature, FileText, Globe, HeartPulse, Languages, ListChecks, Map, ScanLine, Siren, Sparkles, Sun, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Row } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES } from "@/lib/cities";
import { useDestination } from "@/lib/destination";
import { fetchDocuments, fetchPlanUsage, FREE_USAGE, loadAppConfig, type PlanUsage, type VaultDocument } from "./backend";
import { useRouteProgress } from "./progress";

type Theme = { tint: string; secondary: string; icon: LucideIcon };
const rgb = (r: number, g: number, b: number) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;
// ModuleTheme colors from GuideKit.swift / AlmatyGuide.swift / KandasModule.swift.
const THEMES = {
  city: { tint: rgb(0.93, 0.42, 0.16), secondary: rgb(0.98, 0.70, 0.24), icon: Building2 },
  kandas: { tint: rgb(0.0, 0.62, 0.80), secondary: rgb(0.98, 0.78, 0.18), icon: Sun },
  health: { tint: rgb(0.86, 0.25, 0.36), secondary: rgb(0.96, 0.47, 0.42), icon: HeartPulse },
  work: { tint: rgb(0.13, 0.47, 0.86), secondary: rgb(0.29, 0.70, 0.95), icon: Briefcase },
  family: { tint: rgb(0.95, 0.55, 0.13), secondary: rgb(0.98, 0.74, 0.30), icon: Users },
  language: { tint: rgb(0.45, 0.30, 0.85), secondary: rgb(0.66, 0.48, 0.98), icon: Languages },
  auto: { tint: rgb(0.08, 0.56, 0.50), secondary: rgb(0.24, 0.76, 0.62), icon: Car },
} satisfies Record<string, Theme>;

type Rates = { rates: { code: string; value: string }[]; asOf: string };

function greetingFor(hour: number) {
  if (hour >= 5 && hour < 12) return "Доброе утро";
  if (hour >= 12 && hour < 18) return "Добрый день";
  return "Добрый вечер";
}

/** Home screen, ported from DashboardView.swift. */
export function Dashboard() {
  const { t, href } = useI18n();
  const { user } = useAuth();
  const [city] = useDestination();
  const { done, total, progress, isKazakhstan } = useRouteProgress(city);
  const [greeting, setGreeting] = useState("Добрый день");
  const [usage, setUsage] = useState<PlanUsage>(FREE_USAGE);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [rates, setRates] = useState<Rates | null>(null);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [letterDrafts, setLetterDrafts] = useState(false);
  const cityTitle = CITIES[city].title;
  const percent = Math.round(progress * 100);
  // Signed-out visitors see the landing headline as the page h1.
  const Heading = user ? "h1" : "h2";

  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);
  useEffect(() => { void loadAppConfig().then((config) => setLetterDrafts(!!config?.features.letter_drafts)); }, []);

  useEffect(() => {
    if (!user) { setUsage(FREE_USAGE); setDocuments([]); return; }
    let cancelled = false;
    fetchPlanUsage(user.id).then((value) => { if (!cancelled) setUsage(value); }).catch(() => {});
    fetchDocuments(user.id).then((value) => { if (!cancelled) setDocuments(value); });
    return () => { cancelled = true; };
  }, [user]);

  const refreshRates = useCallback(async () => {
    setRatesLoading(true);
    try {
      const response = await fetch("/api/rates");
      setRates(response.ok ? ((await response.json()) as Rates) : { rates: [], asOf: "" });
    } catch { setRates({ rates: [], asOf: "" }); }
    setRatesLoading(false);
  }, []);
  useEffect(() => { if (isKazakhstan) void refreshRates(); }, [isKazakhstan, refreshRates]);

  const soon = Date.now() + 120 * 86_400_000;
  const expiring = documents.filter((document) => document.expiry && document.expiry.getTime() <= soon);
  const routeHref = href("/roadmap");
  const chips: { theme: Theme; title: string; path: string }[] = isKazakhstan
    ? [
        ...(city === "almaty" ? [{ theme: THEMES.city, title: cityTitle, path: "/almaty" }] : []),
        { theme: THEMES.kandas, title: "Кандасам", path: "/kandas" },
        { theme: THEMES.health, title: "Медицина", path: "/medicine" },
        { theme: THEMES.work, title: "Работа и ИП", path: "/work" },
        { theme: THEMES.family, title: "Семья и учёба", path: "/family" },
        { theme: THEMES.language, title: "Разговорник", path: "/phrasebook" },
        { theme: THEMES.auto, title: "Авто", path: "/auto" },
      ]
    : [{ theme: THEMES.city, title: cityTitle, path: "/services" }];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold text-slate">{t(greeting)}</p>
          <Heading className="text-3xl font-bold tracking-tight md:text-4xl">{t(cityTitle)}</Heading>
        </div>
        <Link href={href("/map")} aria-label={t("Карта мест и услуг")}
          className="grid size-12 place-items-center rounded-full bg-card text-brand shadow-[0_2px_6px_rgba(0,0,0,0.06)]">
          <Map size={19} />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Link href={routeHref} className="relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 text-white shadow-[0_8px_16px_rgba(88,86,214,0.28)] transition-transform hover:-translate-y-0.5"
          style={{ background: "linear-gradient(135deg, #5856d6, rgb(92 107 242))" }}>
          <Globe size={130} className="pointer-events-none absolute -bottom-8 -right-6 text-white/10" aria-hidden />
          <ProgressRing value={progress} label={`${percent}%`} />
          <div className="relative space-y-1">
            <p className="text-[17px] font-bold">{t("Маршрут легализации")}</p>
            <p className="text-xs text-white/90">{t("%lld из %lld шагов завершено", done, total)}</p>
            <p className="pt-0.5 text-xs font-bold">{t("Продолжить  →")}</p>
          </div>
        </Link>
        {user && usage.planID === "free" && <PremiumBanner />}
      </div>

      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold tracking-tight">{t("На каждый день")}</h2>
          <Link href={href("/services")} className="text-[13px] font-semibold text-brand">{t("Все сервисы")}</Link>
        </div>
        <div className="-mx-4 flex gap-2.5 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          {chips.map(({ theme, title, path }) => (
            <Link key={path} href={href(path)} className="flex h-[104px] w-[112px] shrink-0 flex-col gap-2.5 rounded-[18px] bg-card p-3 transition-transform hover:-translate-y-0.5">
              <span className="grid size-[38px] place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, ${theme.tint}, ${theme.secondary})` }}>
                <theme.icon size={17} />
              </span>
              <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{t(title)}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Widget title="Документы" icon={FileText} tint="var(--emerald)" href={href("/documents")}>
          <p className="text-[28px] font-bold leading-none">{documents.length}</p>
          <p className={`text-[11px] font-medium ${expiring.length ? "text-amber" : "text-slate"}`}>{t(expiring.length ? "Требуют внимания" : "Сохранено в сейфе")}</p>
          <Footer>{t("Открыть сейф  →")}</Footer>
        </Widget>
        <Widget title="Маршрут" icon={ListChecks} tint="var(--brand)" href={routeHref}>
          <p className="text-[28px] font-bold leading-none">{percent}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-emerald" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-[11px] font-medium text-slate">{done} / {total}</p>
          <p className="text-[10px] text-slate">{t("Шагов завершено")}</p>
          <Footer>{t("Продолжить  →")}</Footer>
        </Widget>
        {isKazakhstan ? (
          <Widget title="Курс НБРК" icon={ArrowLeftRight} tint="var(--emerald)" onClick={() => void refreshRates()}>
            {ratesLoading && !rates ? <span className="block size-4 animate-spin rounded-full border-2 border-slate/40 border-t-transparent" aria-label="…" />
              : !rates?.rates.length ? <p className="text-[11px] text-slate">{t("Нет соединения с НБРК")}</p>
              : rates.rates.map((rate) => (
                <p key={rate.code} className="flex items-baseline justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate">{rate.code}</span>
                  <span className="text-[13px] font-bold tabular-nums">{rate.value}</span>
                </p>
              ))}
            <p className="mt-auto pt-1 text-[9px] text-slate">{rates?.asOf ? t("на %@", rates.asOf) : t("к тенге · официальный курс")}</p>
          </Widget>
        ) : (
          <Widget title={cityTitle} icon={Map} tint="var(--emerald)" href={href("/services")}>
            <p className="text-[13px] font-semibold">{t("Городские службы и карта")}</p>
            <Footer>{t("Открыть маршрут и места  →")}</Footer>
          </Widget>
        )}
        <Widget title="MigraAI" icon={Sparkles} tint="var(--brand)" href={href("/chat")}>
          <p className="text-[13px] font-semibold">{t("Спросите о следующем шаге")}</p>
          <p className="mt-auto text-[10px] font-medium text-slate">{Math.max(usage.monthlyLimit - usage.requestsUsed, 0)}</p>
          <p className="text-[10px] text-slate">{t("AI-запросов осталось")}</p>
          <p className="text-[11px] font-semibold text-brand">{t("Начать чат  →")}</p>
        </Widget>
      </section>

      <LatestNews />

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold tracking-tight">{t("Быстрые действия")}</h2>
        <div className="grid gap-2.5 md:grid-cols-2">
          <Row href={href("/status")} icon={Activity} title={t("Мой статус")} detail={t("Сроки, документы и прогресс на одном экране")} />
          <Row href={href("/tools/check")} icon={FileSearch} title={t("AI-проверка документа")} detail={t("Первая проверка — бесплатно")} />
          <Row href={href("/scan")} icon={ScanLine} title={t("Проверка документов по фото")} detail={t("Что истекает и чего не хватает")} />
          {isKazakhstan && <Row href={href("/tools/presence")} icon={CalendarClock} title={t("Калькулятор пребывания")} detail={t("Дни в РК · скользящие 12 месяцев")} />}
          <Row href={href("/calendar")} icon={CalendarClock} color="var(--emerald)" title={t("Календарь легализации")} detail={t("Персональные сроки · напоминания 30/14/3")} />
          {isKazakhstan && letterDrafts && <Row href={href("/tools/letter")} icon={FileSignature} color="var(--emerald)" title={t("Подготовить заявление")} detail={t("Черновик на русском или қазақша")} />}
          {isKazakhstan ? (
            <>
              <Row href={href("/tools/forms")} icon={FilePlus} title={t("Шаблоны и PDF")} detail={t("Оффлайн-формы без AI")} />
              <Row href={href("/sos")} icon={Siren} color="#dc2626" title={t("SOS и консульская помощь")} detail={t("112 · карта · официальные контакты")} />
            </>
          ) : (
            <Row href={href("/services")} icon={Map} title={t("Службы и маршруты города")} detail={t("Официальные инструкции и карта")} />
          )}
        </div>
      </section>
    </div>
  );
}

function ProgressRing({ value, label }: { value: number; label: string }) {
  const radius = 29;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative size-[66px] shrink-0">
      <svg viewBox="0 0 66 66" className="size-full -rotate-90" aria-hidden>
        <circle cx="33" cy="33" r={radius} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="8" />
        <circle cx="33" cy="33" r={radius} fill="none" stroke="white" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={length} strokeDashoffset={length * (1 - value)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[15px] font-bold">{label}</span>
    </div>
  );
}

function PremiumBanner() {
  const { t, href } = useI18n();
  const features = ["Безлимитный ИИ-помощник", "Проверка документов по фото", "Напоминания о сроках документов", "Проверка работодателя по БИН"];
  return (
    <Link href={href("/premium")} className="block space-y-3 rounded-3xl p-5 text-white transition-transform hover:-translate-y-0.5"
      style={{ background: "linear-gradient(135deg, rgb(92 69 219), rgb(237 140 51))" }}>
      <p className="flex items-center gap-2 text-base font-bold"><Crown size={17} />MigraHelp Premium</p>
      <ul className="space-y-1.5">
        {features.map((feature) => <li key={feature} className="flex items-center gap-2 text-[13px] font-medium"><CircleCheck size={15} className="text-white/90" />{t(feature)}</li>)}
      </ul>
      <p className="text-[13px] font-bold">{t("Подробнее  →")}</p>
    </Link>
  );
}

function Widget({ title, icon: Icon, tint, href, onClick, children }: {
  title: string; icon: LucideIcon; tint: string; href?: string; onClick?: () => void; children: React.ReactNode;
}) {
  const { t } = useI18n();
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate"><Icon size={13} style={{ color: tint }} strokeWidth={2.5} />{t(title)}</span>
      <div className="flex flex-1 flex-col gap-2">{children}</div>
    </>
  );
  const className = "flex min-h-[148px] flex-col gap-2.5 rounded-[18px] bg-card p-3.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]";
  if (href) return <Link href={href} className={className}>{body}</Link>;
  return <button type="button" onClick={onClick} className={className}>{body}</button>;
}

function Footer({ children }: { children: React.ReactNode }) {
  return <p className="mt-auto text-[11px] font-semibold text-brand">{children}</p>;
}
