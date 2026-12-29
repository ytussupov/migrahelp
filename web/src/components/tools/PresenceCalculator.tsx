"use client";

import { Info, PlusCircle, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, inputClass, Notice, PageHeader } from "@/components/ui";
import { PRESENCE_KEY, PRESENCE_THRESHOLD } from "@/data/tools";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useStoredValue } from "@/lib/useStoredValue";
import { newSwiftUUID } from "./shared";

/** iOS stores `[PresencePeriod]` with ISO-8601 dates (start of day in Asia/Almaty) as a JSON string. */
type StoredPeriod = { id: string; arrival: string; departure: string };
type Period = { id: string; arrival: number; departure: number }; // day numbers (UTC days since 1970 of the Almaty calendar date)

const ZONE = "Asia/Almaty";
const DAY = 86_400_000;
const almatyParts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** Almaty calendar day of an instant. */
function dayOf(instant: Date): number {
  const parts = Object.fromEntries(almatyParts.formatToParts(instant).map((part) => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY;
}
/** Start of an Almaty day as Swift ISO-8601 (no fractional seconds). */
function isoStartOf(day: number): string {
  const guess = day * DAY;
  const parts = Object.fromEntries(almatyParts.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
  const wall = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return new Date(guess - (wall - guess)).toISOString().replace(/\.\d{3}Z$/, "Z");
}
const dayToInput = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const inputToDay = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value + "T00:00:00Z") / DAY : null);
/** Adds months like Foundation (clamps to the last day of the month). */
function addMonths(day: number, months: number) {
  const date = new Date(day * DAY);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(date.getUTCDate(), last)) / DAY;
}

function PresenceHeader() {
  const { t } = useI18n();
  return <PageHeader eyebrow={t("183 дня · РК")} title={t("Калькулятор пребывания")} subtitle={t("Учитываются даты въезда и выезда, включая оба дня.")} />;
}

export function PresenceCalculator() {
  const [today, setToday] = useState<number | null>(null);
  // Dates depend on the current Almaty day, so the calculator renders after hydration (the header is prerendered).
  useEffect(() => { setToday(dayOf(new Date())); }, []);
  return today === null ? <PresenceHeader /> : <PresenceView today={today} />;
}

function PresenceView({ today }: { today: number }) {
  const { t, lang } = useI18n();
  const locale = HTML_LANG[lang];
  const [encoded, setEncoded] = useStoredValue<StoredPeriod[]>(PRESENCE_KEY, []);
  const [arrival, setArrival] = useState(dayToInput(today));
  const [departure, setDeparture] = useState(dayToInput(today));
  const [windowEnd, setWindowEnd] = useState(dayToInput(today));
  const [error, setError] = useState<string | null>(null);

  const periods: Period[] = useMemo(() => (Array.isArray(encoded) ? encoded : []).flatMap((item) => {
    const a = Date.parse(item.arrival), d = Date.parse(item.departure);
    return Number.isNaN(a) || Number.isNaN(d) ? [] : [{ id: item.id, arrival: dayOf(new Date(a)), departure: dayOf(new Date(d)) }];
  }).sort((x, y) => x.arrival - y.arrival), [encoded]);

  const end = inputToDay(windowEnd) ?? today;
  const daysInWindow = useMemo(() => {
    const windowStart = addMonths(end, -12) + 1;
    const present = new Set<number>();
    for (const period of periods) {
      for (let day = Math.max(period.arrival, windowStart); day <= Math.min(period.departure, end); day++) present.add(day);
    }
    return present.size;
  }, [periods, end]);

  const monthly = useMemo(() => {
    const start = new Date(addMonths(end, -11) * DAY);
    return Array.from({ length: 12 }, (_, offset) => {
      const first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1) / DAY;
      const last = Math.min(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset + 1, 0) / DAY, end);
      const days = periods.reduce((total, period) => {
        const from = Math.max(period.arrival, first), to = Math.min(period.departure, last);
        return from <= to ? total + to - from + 1 : total;
      }, 0);
      return { first, days };
    });
  }, [periods, end]);
  const chartMax = Math.max(31, ...monthly.map((month) => month.days));
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const dayLabel = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const yearStart = dayToInput(Date.UTC(new Date(today * DAY).getUTCFullYear(), 0, 1) / DAY);

  const save = (values: Period[]) => setEncoded(values.map((period) => ({ id: period.id, arrival: isoStartOf(period.arrival), departure: isoStartOf(period.departure) })));

  const addPeriod = () => {
    const a = inputToDay(arrival), d = inputToDay(departure);
    if (a === null || d === null || a > d || d > today) { setError("Выберите корректный период, который уже начался и не заканчивается в будущем."); return; }
    const sorted = [...periods, { id: newSwiftUUID(), arrival: a, departure: d }].sort((x, y) => x.arrival - y.arrival);
    if (sorted.some((period, index) => index > 0 && sorted[index - 1].departure >= period.arrival)) {
      setError("Периоды пересекаются. Объедините соседние поездки, чтобы дни не задваивались.");
      return;
    }
    setError(null);
    save(sorted);
  };

  const reached = daysInWindow >= PRESENCE_THRESHOLD;
  return (
    <>
      <PresenceHeader />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <p className="flex items-baseline gap-1.5"><span className="text-5xl font-bold tabular-nums">{daysInWindow}</span><span className="text-sm font-semibold text-slate">{t("/ 183 дней")}</span></p>
          <label className="flex items-center justify-between gap-3 text-[13px]">{t("Последний день периода")}
            <input type="date" min={yearStart} max={dayToInput(today)} value={windowEnd} onChange={(event) => setWindowEnd(event.target.value)} className={inputClass + " h-9 w-auto"} />
          </label>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={PRESENCE_THRESHOLD} aria-valuenow={Math.min(daysInWindow, PRESENCE_THRESHOLD)}>
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(daysInWindow / PRESENCE_THRESHOLD, 1) * 100}%`, background: reached ? "var(--emerald)" : "var(--brand)" }} />
          </div>
          <p className="text-[13px] font-semibold">
            {reached ? t("Порог дней достигнут. Проверьте остальные условия налогового резидентства.") : t("До порога по дням: %lld", PRESENCE_THRESHOLD - daysInWindow)}
          </p>
        </Card>

        <Card className="space-y-3">
          <p className="text-base font-bold">{t("Добавить поездку")}</p>
          <label className="flex items-center justify-between gap-3 text-[14px]">{t("Дата въезда")}
            <input type="date" max={dayToInput(today)} value={arrival} onChange={(event) => setArrival(event.target.value)} className={inputClass + " h-9 w-auto"} />
          </label>
          <label className="flex items-center justify-between gap-3 text-[14px]">{t("Дата выезда")}
            <input type="date" min={arrival} max={dayToInput(today)} value={departure} onChange={(event) => setDeparture(event.target.value)} className={inputClass + " h-9 w-auto"} />
          </label>
          <Button onClick={addPeriod} className="w-full"><PlusCircle size={17} />{t("Сохранить период")}</Button>
          {error && <div role="alert"><Notice tone="red"><p className="font-semibold">{t("Проверьте даты")}</p>{t(error)}</Notice></div>}
        </Card>
      </div>

      <Card className="space-y-3">
        <p className="text-base font-bold">{t("Дни по месяцам")}</p>
        <div className="flex h-40 items-end gap-1.5" role="img"
          aria-label={monthly.map((month) => `${monthLabel.format(new Date(month.first * DAY))}: ${month.days}`).join(", ")}>
          {monthly.map((month) => (
            <div key={month.first} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {month.days > 0 && <span className="text-[10px] font-semibold tabular-nums text-slate">{month.days}</span>}
              <div className="w-full rounded-t-[4px]" style={{ height: `${(month.days / chartMax) * 100}%`, background: "linear-gradient(to top, var(--brand), color-mix(in srgb, var(--brand) 70%, white))" }} />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 text-center text-[10px] text-slate" aria-hidden>
          {monthly.map((month, index) => <span key={month.first} className="flex-1 truncate">{index % 2 === 0 ? monthLabel.format(new Date(month.first * DAY)) : ""}</span>)}
        </div>
      </Card>

      <Card className="space-y-2 text-[12px] text-slate">
        <p className="flex gap-2 font-semibold text-amber"><Info size={16} className="shrink-0" />{t("Это счётчик дней, не заключение о резидентстве и не расчёт налога.")}</p>
        <p>{t("Статья 222 Налогового кодекса РК (2026) предусматривает критерий 183 дней в последовательном 12-месячном периоде (включая дни въезда и выезда), а также отдельный критерий центра жизненных интересов. Укажите последний день любого проверяемого периода в текущем налоговом году. Международные договоры и конкретный вид дохода могут повлиять на результат. Сверьте календарь с налоговым консультантом или КГД.")}</p>
        <a href="https://adilet.zan.kz/rus/docs/K2500000214" target="_blank" rel="noopener noreferrer" className="block font-medium text-brand hover:underline">{t("Статья 222 НК РК · Әділет")}</a>
        <a href="https://www.gov.kz/memleket/entities/kgd-sko/press/news/details/1293708?lang=ru" target="_blank" rel="noopener noreferrer" className="block font-medium text-brand hover:underline">{t("Пояснение КГД о резидентстве")}</a>
      </Card>

      {periods.length > 0 && (
        <Card className="space-y-2">
          <p className="text-[15px] font-bold">{t("Поездки")}</p>
          <ul className="divide-y divide-line">
            {periods.map((period) => (
              <li key={period.id} className="flex items-center justify-between py-2 text-[13px]">
                {dayLabel.format(new Date(period.arrival * DAY))} — {dayLabel.format(new Date(period.departure * DAY))}
                <button type="button" onClick={() => save(periods.filter((item) => item.id !== period.id))} aria-label={t("Удалить")} className="text-red-600"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
