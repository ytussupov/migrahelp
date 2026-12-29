"use client";

import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, ArrowUpRight, CalendarClock, CalendarPlus, CheckCircle2, CloudUpload, Crown, FilePlus, FileText, Hourglass, ListChecks, MapPin, PartyPopper,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { fetchDocuments, type VaultDocument } from "@/components/core/backend";
import { useRouteProgress } from "@/components/core/progress";
import { ProgressBar } from "@/components/services/parts";
import { useDeadlineText } from "@/components/tools/LegalCalendar";
import { daysUntil, formatDate, fromSwiftDate, useSwiftArray, useToday } from "@/components/tools/shared";
import { Card, PageHeader } from "@/components/ui";
import { CITY_GUIDES, isCityGuideID } from "@/data/cityGuides";
import { KAZAKHSTAN_PATH } from "@/data/migrationPath";
import { DEADLINES_KEY, PRESENCE_KEY, PRESENCE_THRESHOLD, REMINDERS_KEY, type DocumentReminder, type LegalDeadline } from "@/data/tools";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES, type CityID } from "@/lib/cities";
import { onLocalChange, readLocal } from "@/lib/cloudSync";
import { useDestination } from "@/lib/destination";
import { usePremiumAccess } from "@/lib/premium";
import { COUNTRY_INFO } from "@/lib/site";
import { useStoredValue } from "@/lib/useStoredValue";
import { ReviewForm } from "./ReviewForm";

// MARK: - Urgency (red / amber / green)

type Tone = "red" | "amber" | "green";
const TONE_CLASS: Record<Tone, string> = {
  red: "bg-red-600/10 text-red-600",
  amber: "bg-amber/15 text-amber",
  green: "bg-emerald/10 text-emerald",
};
const TONE_DOT: Record<Tone, string> = { red: "bg-red-600", amber: "bg-amber", green: "bg-emerald" };
/** Deadlines: ≤ 7 days (or overdue) red, ≤ 30 amber. Documents: ≤ 30 days red, ≤ 90 amber. */
const toneFor = (days: number, red: number, amber: number): Tone => (days <= red ? "red" : days <= amber ? "amber" : "green");

// MARK: - Route: next unchecked step (same storage as useRouteProgress / iOS)

type NextStep = { title: string; url: string } | null;
function useNextStep(city: CityID): NextStep {
  const isKazakhstan = city === "almaty" || city === "astana";
  const progressKey = isKazakhstan ? "migrahelp.migration-path.progress" : `migrahelp.city-guide.progress.${city}`;
  const [stored] = useStoredValue<unknown>(progressKey, isKazakhstan ? {} : []);
  return useMemo(() => {
    let done: unknown = stored;
    if (isKazakhstan && stored && typeof stored === "object" && !Array.isArray(stored)) done = (stored as Record<string, unknown>).kazakhstan;
    const ids = new Set(Array.isArray(done) ? done.filter((id): id is string => typeof id === "string") : []);
    const steps = isKazakhstan ? KAZAKHSTAN_PATH : isCityGuideID(city) ? CITY_GUIDES[city].sections.flatMap((section) => section.steps) : [];
    const next = steps.find((step) => !ids.has(step.id));
    return next ? { title: next.title, url: next.url } : null;
  }, [stored, isKazakhstan, city]);
}

/** Whether the visitor ever picked a destination (useDestination falls back to Astana). */
function useHasDestination() {
  const [has, setHas] = useState(true);
  useEffect(() => {
    const read = () => { try { setHas(localStorage.getItem("migrahelp.web.destination") !== null); } catch { setHas(false); } };
    read();
    window.addEventListener("migrahelp:destination", read);
    return () => window.removeEventListener("migrahelp:destination", read);
  }, []);
  return has;
}

// MARK: - Presence (same rule as PresenceCalculator: Almaty calendar days, both ends included, last 12 months)

const DAY = 86_400_000;
const almatyDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty", year: "numeric", month: "2-digit", day: "2-digit" });
function dayOf(instant: Date): number {
  const parts = Object.fromEntries(almatyDay.formatToParts(instant).map((part) => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY;
}
function yearBefore(day: number) {
  const date = new Date(day * DAY);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 12, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(date.getUTCDate(), last)) / DAY;
}
function usePresenceDays(): { periods: number; days: number } | null {
  const [raw, setRaw] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    setRaw(readLocal(PRESENCE_KEY));
    return onLocalChange((key) => { if (key === PRESENCE_KEY) setRaw(readLocal(PRESENCE_KEY)); });
  }, []);
  return useMemo(() => {
    if (raw === undefined) return null;
    let list: { arrival?: string; departure?: string }[] = [];
    try { const parsed = JSON.parse(raw ?? "[]"); if (Array.isArray(parsed)) list = parsed; } catch { /* corrupt value */ }
    const today = dayOf(new Date());
    const start = yearBefore(today) + 1;
    const present = new Set<number>();
    let periods = 0;
    for (const item of list) {
      const a = Date.parse(item.arrival ?? ""), d = Date.parse(item.departure ?? "");
      if (Number.isNaN(a) || Number.isNaN(d)) continue;
      periods += 1;
      for (let day = Math.max(dayOf(new Date(a)), start); day <= Math.min(dayOf(new Date(d)), today); day++) present.add(day);
    }
    return { periods, days: present.size };
  }, [raw]);
}

// MARK: - Page

export function MyStatus() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const today = useToday();

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={t("Мой статус")} title={t("Мой статус")}
        subtitle={t("Вся картина легализации на одном экране: направление, прогресс, ближайшие сроки и документы.")} />
      {ready && !user && (
        <Link href={`${href("/login")}?mode=signup&next=${encodeURIComponent(href("/status"))}`}
          className="flex items-center gap-3 rounded-2xl bg-brand-soft p-3.5 text-[13px] text-ink/90 transition-colors hover:bg-brand/15">
          <CloudUpload size={19} className="shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">{t("Сейчас показаны данные этого устройства. Войдите, чтобы синхронизировать их с iPhone и другими браузерами.")}</span>
          <ArrowRight size={16} className="shrink-0 text-brand" aria-hidden />
        </Link>
      )}
      {today ? <StatusBody /> : <div className="grid gap-4 md:grid-cols-2" aria-busy="true">{[0, 1, 2, 3].map((index) => <Card key={index} className="h-36 animate-pulse"><span className="sr-only">{t("Загрузка…")}</span></Card>)}</div>}
      <ReviewForm />
    </div>
  );
}

function StatusBody() {
  const [city] = useDestination();
  const hasDestination = useHasDestination();
  const isKazakhstan = city === "almaty" || city === "astana";
  const presence = usePresenceDays();
  const showPresence = isKazakhstan || (presence?.periods ?? 0) > 0;
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <DestinationCard city={city} hasDestination={hasDestination} />
      <RouteCard city={city} />
      <DeadlinesCard />
      <DocumentsCard />
      {showPresence && <PresenceCard presence={presence} />}
      <PremiumCard />
    </div>
  );
}

function CardHeading({ icon: Icon, title, color = "var(--brand)", action }: { icon: LucideIcon; title: string; color?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}><Icon size={18} aria-hidden /></span>
      <h2 className="min-w-0 flex-1 text-[16px] font-bold leading-tight">{title}</h2>
      {action}
    </div>
  );
}

function SmallLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="shrink-0 text-[13px] font-semibold text-brand hover:underline">{children}</Link>;
}

function EmptyCTA({ text, href, label, icon: Icon }: { text: string; href: string; label: string; icon: LucideIcon }) {
  return (
    <div className="space-y-2.5 rounded-xl bg-canvas p-3.5">
      <p className="text-[13px] text-slate">{text}</p>
      <Link href={href} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-3.5 text-[14px] font-semibold text-white hover:opacity-90">
        <Icon size={16} aria-hidden />{label}
      </Link>
    </div>
  );
}

function DaysBadge({ days, tone }: { days: number; tone: Tone }) {
  const { t } = useI18n();
  return (
    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold tabular-nums ${TONE_CLASS[tone]}`}>
      {days < 0 ? t("Просрочено") : days === 0 ? t("Сегодня") : t("через %lld дн.", days)}
    </span>
  );
}

function DestinationCard({ city, hasDestination }: { city: CityID; hasDestination: boolean }) {
  const { t, href } = useI18n();
  const info = COUNTRY_INFO[CITIES[city].country];
  return (
    <Card className="space-y-3">
      <CardHeading icon={MapPin} title={t("Направление")} action={hasDestination ? <SmallLink href={href("/services")}>{t("Изменить")}</SmallLink> : undefined} />
      {hasDestination ? (
        <div className="flex items-center gap-3">
          <span className="text-4xl leading-none" aria-hidden>{info?.flag}</span>
          <div className="min-w-0">
            <p className="text-xl font-bold leading-tight">{t(CITIES[city].title)}</p>
            {info && <p className="text-[13px] text-slate">{t(info.name)}</p>}
          </div>
        </div>
      ) : (
        <EmptyCTA text={t("Выберите страну и город переезда — от этого зависят маршрут, сроки и подсказки.")} href={href("/services")} label={t("Выбрать направление")} icon={MapPin} />
      )}
    </Card>
  );
}

function RouteCard({ city }: { city: CityID }) {
  const { t, href } = useI18n();
  const { done, total, progress } = useRouteProgress(city);
  const next = useNextStep(city);
  const percent = Math.round(progress * 100);
  return (
    <Card className="space-y-3">
      <CardHeading icon={ListChecks} title={t("Маршрут легализации")} action={<SmallLink href={href("/roadmap")}>{t("Открыть")}</SmallLink>} />
      <div className="flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums">{percent}%</span>
        <span className="text-[13px] text-slate">{t("%lld из %lld шагов завершено", done, total)}</span>
      </div>
      <ProgressBar value={done} total={total} color="var(--brand)" label={t("Маршрут легализации")} />
      {next ? (
        <div className="space-y-1.5 rounded-xl bg-canvas p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Следующий шаг")}</p>
          <p className="text-[14px] font-semibold">{t(next.title)}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
            <Link href={href("/roadmap")} className="inline-flex items-center gap-1 text-brand hover:underline">{t("Отметить в маршруте")}<ArrowRight size={14} aria-hidden /></Link>
            <a href={next.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">{t("Официальный источник")}<ArrowUpRight size={14} aria-hidden /></a>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-[14px] font-semibold text-emerald"><PartyPopper size={17} aria-hidden />{t("Все шаги маршрута выполнены")}</p>
      )}
    </Card>
  );
}

function DeadlinesCard() {
  const { t, lang, href } = useI18n();
  const text = useDeadlineText();
  const [deadlines] = useSwiftArray<LegalDeadline>(DEADLINES_KEY);
  const open = deadlines.filter((deadline) => !deadline.isCompleted && typeof deadline.dueDate === "number")
    .sort((a, b) => a.dueDate - b.dueDate);
  // Overdue items stay visible (they need action), then the nearest upcoming ones.
  const shown = open.slice(0, 5);
  return (
    <Card className="space-y-3">
      <CardHeading icon={CalendarClock} title={t("Ближайшие сроки")} color="var(--amber)" action={<SmallLink href={href("/calendar")}>{t("Календарь")}</SmallLink>} />
      {shown.length === 0 ? (
        <EmptyCTA text={t(deadlines.length ? "Все сроки отмечены выполненными. Добавьте новые, когда появятся." : "Сроков пока нет. Постройте график по дате въезда — напомним об уведомлении, регистрации и окончании документа.")}
          href={href("/calendar")} label={t("Добавить сроки")} icon={CalendarPlus} />
      ) : (
        <ul className="space-y-2">
          {shown.map((deadline) => {
            const date = fromSwiftDate(deadline.dueDate);
            const days = daysUntil(date);
            const tone = toneFor(days, 7, 30);
            return (
              <li key={deadline.id} className="flex items-center gap-2.5 rounded-xl bg-canvas p-2.5">
                <span className={`size-2.5 shrink-0 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{text.title(deadline)}</p>
                  <p className="text-[12px] text-slate">{formatDate(date, lang, "medium")}</p>
                </div>
                <DaysBadge days={days} tone={tone} />
              </li>
            );
          })}
          {open.length > shown.length && <li className="text-[12px] text-slate">{t("И ещё: %lld", open.length - shown.length)}</li>}
        </ul>
      )}
    </Card>
  );
}

type DocumentItem = { id: string; title: string; expiry: Date; source: "vault" | "reminder" };

function DocumentsCard() {
  const { t, lang, href } = useI18n();
  const { user } = useAuth();
  const [reminders] = useSwiftArray<DocumentReminder>(REMINDERS_KEY);
  const [vault, setVault] = useState<VaultDocument[]>([]);
  const userID = user?.id ?? null;
  useEffect(() => {
    if (!userID) { setVault([]); return; }
    let cancelled = false;
    fetchDocuments(userID).then((documents) => { if (!cancelled) setVault(documents); }).catch(() => {});
    return () => { cancelled = true; };
  }, [userID]);

  const items: DocumentItem[] = [
    ...vault.flatMap((document) => (document.expiry ? [{ id: `vault-${document.id}`, title: document.name, expiry: document.expiry, source: "vault" as const }] : [])),
    ...reminders.flatMap((reminder) => (typeof reminder.expiry === "number"
      ? [{ id: `reminder-${reminder.id}`, title: reminder.title, expiry: fromSwiftDate(reminder.expiry), source: "reminder" as const }] : [])),
  ].sort((a, b) => a.expiry.getTime() - b.expiry.getTime());
  const shown = items.slice(0, 5);
  const withoutExpiry = vault.filter((document) => !document.expiry).length;
  // Vault dates are calendar days stored at UTC midnight; compare as local calendar days.
  const localDay = (date: Date, source: DocumentItem["source"]) =>
    source === "vault" ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) : date;

  return (
    <Card className="space-y-3">
      <CardHeading icon={FileText} title={t("Документы и сроки действия")} color="var(--emerald)" action={<SmallLink href={href("/documents")}>{t("Сейф")}</SmallLink>} />
      {shown.length === 0 ? (
        <EmptyCTA text={t(user ? "Добавьте паспорт, визу или РВП с датой окончания — покажем, сколько дней осталось." : "Отметьте сроки паспорта, визы или РВП в проверке документов — покажем, сколько дней осталось.")}
          href={href(user ? "/documents" : "/scan")} label={t("Добавить документ")} icon={FilePlus} />
      ) : (
        <ul className="space-y-2">
          {shown.map((item) => {
            const date = localDay(item.expiry, item.source);
            const days = daysUntil(date);
            const tone = toneFor(days, 30, 90);
            return (
              <li key={item.id} className="flex items-center gap-2.5 rounded-xl bg-canvas p-2.5">
                <span className={`size-2.5 shrink-0 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{item.title}</p>
                  <p className="text-[12px] text-slate">{t("Действует до %@", formatDate(date, lang, "medium"))}</p>
                </div>
                <DaysBadge days={days} tone={tone} />
              </li>
            );
          })}
          {items.length > shown.length && <li className="text-[12px] text-slate">{t("И ещё: %lld", items.length - shown.length)}</li>}
        </ul>
      )}
      {withoutExpiry > 0 && <p className="text-[12px] text-slate">{t("Без даты окончания: %lld", withoutExpiry)}</p>}
    </Card>
  );
}

function PresenceCard({ presence }: { presence: { periods: number; days: number } | null }) {
  const { t, href } = useI18n();
  const days = presence?.days ?? 0;
  const reached = days >= PRESENCE_THRESHOLD;
  return (
    <Card className="space-y-3">
      <CardHeading icon={Hourglass} title={t("Дни пребывания в Казахстане")} action={<SmallLink href={href("/tools/presence")}>{t("Открыть")}</SmallLink>} />
      {!presence || presence.periods === 0 ? (
        <EmptyCTA text={t("Добавьте поездки — посчитаем дни в РК за последние 12 месяцев (порог налогового резидентства — 183 дня).")}
          href={href("/tools/presence")} label={t("Добавить поездки")} icon={CalendarPlus} />
      ) : (
        <>
          <p className="flex items-baseline gap-1.5"><span className="text-4xl font-bold tabular-nums">{days}</span><span className="text-[13px] font-semibold text-slate">{t("/ 183 дней")}</span></p>
          <ProgressBar value={Math.min(days, PRESENCE_THRESHOLD)} total={PRESENCE_THRESHOLD} color={reached ? "var(--emerald)" : "var(--brand)"} label={t("Дни пребывания в Казахстане")} />
          <p className="text-[12px] text-slate">{t("За последние 12 месяцев, включая дни въезда и выезда. Это счётчик, а не заключение о резидентстве.")}</p>
        </>
      )}
    </Card>
  );
}

function PremiumCard() {
  const { t, href } = useI18n();
  const { user } = useAuth();
  const { isPremium, canPurchase, ready } = usePremiumAccess();
  if (!ready || (!isPremium && !canPurchase)) return null;
  return (
    <Card className="space-y-3">
      <CardHeading icon={Crown} title="Premium" color="var(--amber)" />
      {isPremium ? (
        <p className="flex items-center gap-2 text-[14px] font-semibold text-emerald"><CheckCircle2 size={17} aria-hidden />{t("Premium активен")}</p>
      ) : (
        <EmptyCTA text={t(user ? "Сейчас у вас бесплатный план. Premium добавляет безлимитные вопросы MigraAI и расширенные проверки документов." : "Войдите, чтобы увидеть статус подписки.")}
          href={href(user ? "/premium" : "/login")} label={t(user ? "Подробнее о Premium" : "Войти")} icon={Crown} />
      )}
      {isPremium && <SmallLink href={href("/profile")}>{t("Управление подпиской")}</SmallLink>}
    </Card>
  );
}
