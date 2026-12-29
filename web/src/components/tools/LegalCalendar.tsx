"use client";

import { Bell, CalendarDays, CalendarPlus, CheckCircle2, ChevronLeft, ChevronRight, Circle, Download, FileClock, Info, ShieldCheck, Trash2, UserRoundCheck } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { ReminderCta } from "@/components/reminders/ReminderCta";
import { Button, Card, inputClass, PageHeader, SectionTitle } from "@/components/ui";
import { DEADLINE_LEAD_DAYS, DEADLINES_KEY, EXPIRY_TITLE_PREFIX, PLAN_TEXT, PLANNER_DOCUMENT_TYPES, type LegalDeadline } from "@/data/tools";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { addDays, daysUntil, downloadICS, formatDate, fromInputDate, fromSwiftDate, newSwiftUUID, sameDay, Sheet, startOfDay, toInputDate, toSwiftDate, useSwiftArray, useToday } from "./shared";

/** Same rule as iOS: Russian source strings are stored; the expiry title carries the document type after a prefix. */
export function useDeadlineText() {
  const { t } = useI18n();
  const title = useCallback((deadline: LegalDeadline) =>
    deadline.title.startsWith(EXPIRY_TITLE_PREFIX)
      ? `${t("Окончание срока:")} ${t(deadline.title.slice(EXPIRY_TITLE_PREFIX.length))}`
      : t(deadline.title), [t]);
  return { title, detail: (deadline: LegalDeadline) => t(deadline.detail) };
}

/** iOS `Calendar.firstWeekday` for the interface language (1 = Sunday … 7 = Saturday in Swift terms). */
function firstWeekday(locale: string): number {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const day = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    if (day) return day % 7; // ISO 1…7 (Mon…Sun) → JS 0…6 (Sun…Sat)
  } catch { /* older browsers */ }
  return locale.startsWith("en") || locale.startsWith("hi") ? 0 : 1;
}

function thirdWeekday(after: Date) {
  let current = after;
  let count = 0;
  while (count < 3) {
    current = addDays(current, 1);
    if (current.getDay() !== 0 && current.getDay() !== 6) count += 1;
  }
  return current;
}

function CalendarHeader() {
  const { t } = useI18n();
  return (
    <PageHeader eyebrow={t("Сроки и напоминания")} title={t("Календарь легализации")}
      subtitle={t("Добавляйте личные сроки и проверяйте применимость каждого требования. Даты и напоминания хранятся только на этом устройстве.")} />
  );
}

export function LegalCalendar() {
  const today = useToday();
  // The month grid depends on today's date, so it renders after hydration (the header is prerendered).
  return today ? <CalendarView today={today} /> : <CalendarHeader />;
}

function CalendarView({ today }: { today: Date }) {
  const { t, lang } = useI18n();
  const locale = HTML_LANG[lang];
  const text = useDeadlineText();
  const [deadlines, setDeadlines] = useSwiftArray<LegalDeadline>(DEADLINES_KEY);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(today);
  const [plannerOpen, setPlannerOpen] = useState(false);

  const persist = (next: LegalDeadline[]) => setDeadlines([...next].sort((a, b) => a.dueDate - b.dueDate));
  const due = (deadline: LegalDeadline) => fromSwiftDate(deadline.dueDate);
  const deadlinesOn = (day: Date) => deadlines.filter((deadline) => sameDay(due(deadline), day)).sort((a, b) => a.dueDate - b.dueDate);

  const weekStart = firstWeekday(locale);
  const weekdays = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
    // 2023-01-01 was a Sunday.
    return Array.from({ length: 7 }, (_, index) => format.format(new Date(2023, 0, 1 + ((weekStart + index) % 7))));
  }, [locale, weekStart]);
  const monthDays = useMemo(() => {
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const offset = (month.getDay() - weekStart + 7) % 7;
    return [...Array<Date | null>(offset).fill(null), ...Array.from({ length: count }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1))];
  }, [month, weekStart]);
  const monthTitle = (() => {
    const value = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);
    return value.charAt(0).toLocaleUpperCase(locale) + value.slice(1);
  })();

  const selected = deadlinesOn(selectedDay);
  const upcoming = deadlines.filter((deadline) => !deadline.isCompleted && startOfDay(due(deadline)) >= today).sort((a, b) => a.dueDate - b.dueDate);
  const items = selected.length ? selected : upcoming.slice(0, 8);

  const shiftMonth = (count: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + count, 1);
    setMonth(next);
    setSelectedDay(next);
  };

  const exportDeadlines = (list: LegalDeadline[], filename: string) => downloadICS(filename, list.map((deadline) => ({
    uid: deadline.id, title: text.title(deadline), date: due(deadline), notes: text.detail(deadline), url: deadline.sourceURL, alarmDays: DEADLINE_LEAD_DAYS,
  })), t("Откройте календарь MigraHelp и проверьте ближайший срок."));

  const createPlan = (entry: Date, documentType: string, moreThanThirty: boolean, expiry: Date | null) => {
    const added: LegalDeadline[] = [{
      id: newSwiftUUID(), title: PLAN_TEXT.noticeTitle, dueDate: toSwiftDate(thirdWeekday(entry)),
      detail: PLAN_TEXT.noticeDetail, sourceURL: PLAN_TEXT.noticeURL, isCompleted: false,
    }];
    if (moreThanThirty) added.push({
      id: newSwiftUUID(), title: PLAN_TEXT.registrationTitle, dueDate: toSwiftDate(addDays(entry, 30)),
      detail: PLAN_TEXT.registrationDetail, sourceURL: PLAN_TEXT.registrationURL, isCompleted: false,
    });
    if (expiry) added.push({
      id: newSwiftUUID(), title: EXPIRY_TITLE_PREFIX + documentType, dueDate: toSwiftDate(startOfDay(expiry)),
      detail: PLAN_TEXT.expiryDetail, isCompleted: false,
    });
    persist([...deadlines, ...added]);
    setPlannerOpen(false);
    const first = fromSwiftDate(added[0].dueDate);
    setMonth(new Date(first.getFullYear(), first.getMonth(), 1));
    setSelectedDay(today);
  };

  return (
    <>
      <CalendarHeader />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => shiftMonth(-1)} aria-label={t("Предыдущий месяц")} className="grid size-9 place-items-center rounded-full hover:bg-brand-soft"><ChevronLeft size={18} /></button>
              <p className="text-base font-bold" aria-live="polite">{monthTitle}</p>
              <button type="button" onClick={() => shiftMonth(1)} aria-label={t("Следующий месяц")} className="grid size-9 place-items-center rounded-full hover:bg-brand-soft"><ChevronRight size={18} /></button>
            </div>
            <div className="mt-3 grid grid-cols-7 text-center text-[10px] font-bold uppercase text-slate" aria-hidden>
              {weekdays.map((day, index) => <span key={index}>{day}</span>)}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {monthDays.map((day, index) => {
                if (!day) return <span key={index} className="h-10" />;
                const hasDeadline = deadlinesOn(day).length > 0;
                const isSelected = sameDay(day, selectedDay);
                return (
                  <button key={index} type="button" onClick={() => setSelectedDay(day)} aria-pressed={isSelected}
                    aria-label={formatDate(day, lang, "full") + (hasDeadline ? ", " + t("есть срок") : "")}
                    className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-[10px] text-[13px] ${isSelected ? "bg-brand-soft font-bold" : "hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"} ${sameDay(day, today) ? "text-brand" : ""}`}>
                    {day.getDate()}
                    <span className={`size-1 rounded-full ${hasDeadline ? "bg-brand" : "bg-transparent"}`} />
                  </button>
                );
              })}
            </div>
          </Card>
          <div className="flex gap-3 text-[11px] font-medium text-slate">
            {["30 дней", "14 дней", "3 дня"].map((label) => <span key={label} className="flex items-center gap-1"><Bell size={12} />{t(label)}</span>)}
          </div>
          <ReminderCta />
          <Card className="flex gap-2 text-[12px] text-slate">
            <Info size={17} className="shrink-0 text-amber" />
            <p>{t("Напоминания локальные и добровольные. MigraHelp не подаёт уведомления в госорганы и не гарантирует юридическую применимость расчётной даты.")}</p>
          </Card>
        </div>

        <div className="space-y-4">
          <SectionTitle action={<button type="button" onClick={() => setPlannerOpen(true)} className="text-[15px] font-semibold text-brand">{t("Добавить")}</button>}>
            {t(selected.length ? "Сроки на выбранную дату" : "Ближайшие сроки")}
          </SectionTitle>
          {items.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 py-6 text-center">
              <CalendarDays size={26} className="text-slate" />
              <p className="text-[15px] font-semibold">{t("Сроков пока нет")}</p>
              <p className="text-[13px] text-slate">{t("Создайте персональный маршрут или добавьте дату вручную.")}</p>
            </Card>
          ) : (
            <ul className="space-y-2.5">
              {items.map((deadline) => (
                <DeadlineRow key={deadline.id} deadline={deadline}
                  toggle={() => persist(deadlines.map((item) => (item.id === deadline.id ? { ...item, isCompleted: !item.isCompleted } : item)))}
                  remove={() => persist(deadlines.filter((item) => item.id !== deadline.id))}
                  addToCalendar={() => exportDeadlines([deadline], "migrahelp-deadline.ics")} />
              ))}
            </ul>
          )}
          <Button onClick={() => setPlannerOpen(true)} className="w-full"><CalendarPlus size={18} />{t("Построить график по датам въезда и документов")}</Button>
          {upcoming.length > 1 && (
            <Button variant="soft" onClick={() => exportDeadlines(upcoming, "migrahelp-deadlines.ics")} className="w-full"><Download size={17} />{t("Скачать все сроки (.ics)")}</Button>
          )}
        </div>
      </div>

      <Sheet title={t("Новый график")} open={plannerOpen} onClose={() => setPlannerOpen(false)} closeLabel={t("Закрыть")}>
        <PlannerForm onCreate={createPlan} />
      </Sheet>
    </>
  );
}

function DeadlineRow({ deadline, toggle, remove, addToCalendar }: { deadline: LegalDeadline; toggle: () => void; remove: () => void; addToCalendar: () => void }) {
  const { t, lang } = useI18n();
  const text = useDeadlineText();
  const date = fromSwiftDate(deadline.dueDate);
  const days = daysUntil(date);
  return (
    <li className={`rounded-[15px] bg-card p-3.5 ${deadline.isCompleted ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-2.5">
        <button type="button" onClick={toggle} aria-label={t(deadline.isCompleted ? "Отметить незавершённым" : "Отметить выполненным")}
          className={deadline.isCompleted ? "text-emerald" : "text-brand"}>
          {deadline.isCompleted ? <CheckCircle2 size={21} /> : <Circle size={21} />}
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[14px] font-semibold">{text.title(deadline)}</p>
          <p className="text-[12px] text-slate">{formatDate(date, lang, "full")}</p>
          <p className="text-[12px] text-slate">{text.detail(deadline)}</p>
          {deadline.sourceURL && <a href={deadline.sourceURL} target="_blank" rel="noopener noreferrer" className="text-[12px] font-medium text-brand hover:underline">{t("Официальный источник")}</a>}
        </div>
        {!deadline.isCompleted && (
          <span className={`shrink-0 rounded-full bg-brand-soft px-2 py-1 text-[10px] font-bold ${days <= 3 ? "text-red-600" : "text-brand"}`}>
            {days < 0 ? t("Просрочено") : days === 0 ? t("Сегодня") : t("через %lld дн.", days)}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-8 text-[12px] font-semibold">
        <button type="button" onClick={addToCalendar} className="flex items-center gap-1 text-brand"><CalendarPlus size={14} />{t("Скачать событие календаря (.ics)")}</button>
        <button type="button" onClick={remove} className="flex items-center gap-1 text-red-600"><Trash2 size={14} />{t("Удалить")}</button>
      </div>
    </li>
  );
}

function PlannerForm({ onCreate }: { onCreate: (entry: Date, type: string, moreThanThirty: boolean, expiry: Date | null) => void }) {
  const { t, lang } = useI18n();
  const today = startOfDay(new Date());
  const [documentType, setDocumentType] = useState(PLANNER_DOCUMENT_TYPES[0]);
  const [entry, setEntry] = useState(toInputDate(today));
  const [moreThanThirty, setMoreThanThirty] = useState(false);
  const [hasExpiry, setHasExpiry] = useState(false);
  const [expiry, setExpiry] = useState(toInputDate(new Date(today.getFullYear(), today.getMonth() + 6, today.getDate())));
  const entryDate = fromInputDate(entry);
  const expiryDate = fromInputDate(expiry);
  const valid = !!entryDate && (!hasExpiry || (!!expiryDate && expiryDate >= entryDate));
  const group = "space-y-3 rounded-2xl bg-card p-4";
  const caption = "text-[11px] font-bold uppercase tracking-[0.08em] text-slate";
  const toggle = "flex items-center justify-between gap-3 text-[15px]";

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (valid) onCreate(entryDate!, documentType, moreThanThirty, hasExpiry ? expiryDate : null); }}>
      <p className={caption}>{t("Основные данные")}</p>
      <div className={group}>
        <label className="block space-y-1 text-[13px] text-slate">{t("Тип документа / статуса")}
          <select value={documentType} onChange={(event) => setDocumentType(event.target.value)} className={inputClass + " text-ink"}>
            {PLANNER_DOCUMENT_TYPES.map((type) => <option key={type} value={type}>{t(type)}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-[13px] text-slate">{t("Дата въезда")}
          <input type="date" required value={entry} onChange={(event) => setEntry(event.target.value)} className={inputClass + " text-ink"} />
        </label>
        <label className={toggle}>{t("Планирую пребывание более 30 дней")}
          <input type="checkbox" checked={moreThanThirty} onChange={(event) => setMoreThanThirty(event.target.checked)} className="size-5 accent-[var(--brand)]" />
        </label>
        {moreThanThirty && <p className="text-[13px] text-amber">{t("Регистрация может требоваться, но возможны исключения по гражданству, договору и основанию въезда. Подтвердите обязанность и срок в официальном источнике.")}</p>}
      </div>

      <p className={caption}>{t("Дата окончания документа")}</p>
      <div className={group}>
        <label className={toggle}>{t("Добавить срок действия")}
          <input type="checkbox" checked={hasExpiry} onChange={(event) => setHasExpiry(event.target.checked)} className="size-5 accent-[var(--brand)]" />
        </label>
        {hasExpiry && (
          <label className="block space-y-1 text-[13px] text-slate">{t("Действителен до")}
            <input type="date" min={entry} value={expiry} onChange={(event) => setExpiry(event.target.value)} className={inputClass + " text-ink"} />
          </label>
        )}
      </div>

      <p className={caption}>{t("Предварительные напоминания")}</p>
      <ul className={group + " text-[14px]"}>
        <li className="flex gap-2"><UserRoundCheck size={17} className="shrink-0 text-brand" />{t("Проверить уведомление принимающей стороны · 3 рабочих дня после въезда")}</li>
        {moreThanThirty && <li className="flex gap-2"><ShieldCheck size={17} className="shrink-0 text-brand" />{t("Проверить регистрацию · ориентир 30-й день")}</li>}
        {hasExpiry && expiryDate && <li className="flex gap-2"><FileClock size={17} className="shrink-0 text-brand" />{t("Срок документа · %@", formatDate(expiryDate, lang, "medium"))}</li>}
      </ul>

      <Button type="submit" disabled={!valid} className="w-full">{t("Создать график")}</Button>
      <p className="text-[12px] text-slate">{t("Даты являются напоминаниями для проверки. Расчёт рабочих дней не исключает государственные праздники. MigraHelp не подаёт заявления за пользователя.")}</p>
    </form>
  );
}
