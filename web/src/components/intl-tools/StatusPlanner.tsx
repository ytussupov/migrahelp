"use client";

import { CalendarCheck, CheckCircle2, Download } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Button, Card, inputClass, Notice, PageHeader } from "@/components/ui";
import { useDeadlineText } from "@/components/tools/LegalCalendar";
import { downloadICS, formatDate, fromInputDate, fromSwiftDate, newSwiftUUID, startOfDay, toInputDate, toSwiftDate, useSwiftArray } from "@/components/tools/shared";
import { INTL_COUNTRIES, INTL_COUNTRY_TITLE, STATUS_DOCUMENTS, statusReminderDates, UAE_GRACE_CATEGORIES, type IntlCountry } from "@/data/intlTools";
import { DEADLINE_LEAD_DAYS, DEADLINES_KEY, EXPIRY_TITLE_PREFIX, type LegalDeadline } from "@/data/tools";
import { useI18n } from "@/i18n/client";
import { useIntlCountry } from "./useIntlCountry";

/** iOS StatusDeadlinePlannerView: country-specific renewal reminders saved into the legalization calendar. */
export function StatusPlanner() {
  const { t, lang, href } = useI18n();
  const text = useDeadlineText();
  const ids = { country: useId(), document: useId(), expiry: useId(), grace: useId() };
  const [deadlines, setDeadlines] = useSwiftArray<LegalDeadline>(DEADLINES_KEY);
  const [country, setCountryState] = useIntlCountry();
  const [documentID, setDocumentID] = useState<string | null>(null);
  const today = startOfDay(new Date());
  const [expiry, setExpiry] = useState(toInputDate(new Date(today.getFullYear(), today.getMonth() + 6, today.getDate())));
  const [graceDays, setGraceDays] = useState(30);
  const [saved, setSaved] = useState<LegalDeadline[] | null>(null);

  const documents = STATUS_DOCUMENTS[country];
  const document = documents.find((item) => item.id === documentID) ?? documents[0];
  const expiryDate = fromInputDate(expiry);
  const preview: LegalDeadline[] = expiryDate ? statusReminderDates(document, expiryDate, graceDays, today).map(({ step, date }) => ({
    id: newSwiftUUID(), title: step.title ?? EXPIRY_TITLE_PREFIX + document.title, dueDate: toSwiftDate(date),
    detail: step.detail, sourceURL: document.sourceURL, isCompleted: false,
  })) : [];

  const setCountry = (next: IntlCountry) => { setCountryState(next); setDocumentID(null); setSaved(null); };
  const save = () => {
    setDeadlines([...deadlines, ...preview].sort((a, b) => a.dueDate - b.dueDate));
    setSaved(preview);
  };
  const exportSaved = (list: LegalDeadline[]) => downloadICS("migrahelp-status.ics", list.map((deadline) => ({
    uid: deadline.id, title: text.title(deadline), date: fromSwiftDate(deadline.dueDate), notes: text.detail(deadline), url: deadline.sourceURL, alarmDays: DEADLINE_LEAD_DAYS,
  })), t("Откройте календарь MigraHelp и проверьте ближайший срок."));
  const label = "block space-y-1 text-[13px] text-slate";

  return (
    <>
      <PageHeader eyebrow={t("Инструменты")} title={t("Сроки статуса")} subtitle={t("Напоминания о продлении визы, ВНЖ и документов")} />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Документ и срок")}</p>
          <div className="space-y-3 rounded-2xl bg-card p-4">
            <label htmlFor={ids.country} className={label}>{t("Страна")}
              <select id={ids.country} value={country} onChange={(event) => setCountry(event.target.value as IntlCountry)} className={inputClass + " text-ink"}>
                {INTL_COUNTRIES.map((code) => <option key={code} value={code}>{t(INTL_COUNTRY_TITLE[code])}</option>)}
              </select>
            </label>
            <label htmlFor={ids.document} className={label}>{t("Документ")}
              <select id={ids.document} value={document.id} onChange={(event) => { setDocumentID(event.target.value); setSaved(null); }} className={inputClass + " text-ink"}>
                {documents.map((item) => <option key={item.id} value={item.id}>{t(item.title)}</option>)}
              </select>
            </label>
            <label htmlFor={ids.expiry} className={label}>{t("Действителен до")}
              <input id={ids.expiry} type="date" required value={expiry} onChange={(event) => { setExpiry(event.target.value); setSaved(null); }} className={inputClass + " text-ink"} />
            </label>
            {document.usesGracePeriod && (
              <label htmlFor={ids.grace} className={label}>{t("Категория резидентства")}
                <select id={ids.grace} value={graceDays} onChange={(event) => setGraceDays(Number(event.target.value))} className={inputClass + " text-ink"}>
                  {UAE_GRACE_CATEGORIES.map((category) => <option key={category.days} value={category.days}>{t(category.title)}</option>)}
                </select>
              </label>
            )}
          </div>
          <p className="text-[12px] text-slate">{t("Даты хранятся только на этом устройстве и появятся в календаре легализации.")}</p>
          <Notice>{t("Даты являются ориентирами для проверки. Правила меняются — сверяйте сроки с официальным источником. MigraHelp не подаёт заявления за пользователя.")}</Notice>
        </div>

        <div className="space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Напоминания")}</p>
          {preview.length === 0 && <Notice>{t("Все расчётные даты уже прошли. Проверьте срок документа в официальном источнике.")}</Notice>}
          <ul className="space-y-2.5">
            {preview.map((deadline) => (
              <li key={deadline.title} className="space-y-1 rounded-[15px] bg-card p-3.5">
                <p className="text-[14px] font-semibold">{text.title(deadline)}</p>
                <p className="text-[12px] font-medium text-brand">{formatDate(fromSwiftDate(deadline.dueDate), lang, "long")}</p>
                <p className="text-[12px] text-slate">{text.detail(deadline)}</p>
              </li>
            ))}
          </ul>
          {document.sourceURL && (
            <a href={document.sourceURL} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-brand hover:underline">{t("Официальный источник")}</a>
          )}
          <Button onClick={save} disabled={preview.length === 0} className="w-full"><CalendarCheck size={18} />{t("Сохранить в календарь")}</Button>
          {saved && (
            <Card className="space-y-3">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-emerald"><CheckCircle2 size={18} />{t("Добавлено напоминаний: %lld", saved.length)}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] font-semibold">
                <Link href={href("/calendar")} className="text-brand hover:underline">{t("Открыть календарь легализации")}</Link>
                <button type="button" onClick={() => exportSaved(saved)} className="flex items-center gap-1 text-brand"><Download size={14} />{t("Скачать все сроки (.ics)")}</button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
