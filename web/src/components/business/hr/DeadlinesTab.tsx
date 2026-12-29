"use client";

import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, List } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Card, inputClass } from "@/components/ui";
import { DOC_TYPES, docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { daysLeft, downloadText, TONE_COLOR, toneFor, type Organization, type OrgDocument } from "../orgData";
import { addDays, buildICS, expiryLabel, fileSlug, isoDate, type OrgData, todayISO } from "./hrData";

type View = "calendar" | "list";

/** Monday of the week that contains `iso`. */
function weekStart(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const shift = (date.getDay() + 6) % 7;
  return isoDate(new Date(y, m - 1, d - shift));
}

export function DeadlinesTab({ org, data, onOpenPerson }: { org: Organization; data: OrgData; onOpenPerson: (id: string) => void }) {
  const { t, lang } = useI18n();
  const locale = lang === "zh" ? "zh-CN" : lang === "hi" ? "hi-IN" : lang;
  const [view, setView] = useState<View>("calendar");
  const [docType, setDocType] = useState("all");
  const [includeLeft, setIncludeLeft] = useState(false);
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const today = todayISO();

  const docs = useMemo(() => data.documents.filter((d) => {
    if (!d.expires_at) return false;
    if (docType !== "all" && d.doc_type !== docType) return false;
    const person = data.personByID.get(d.person_id);
    return includeLeft || person?.status !== "left";
  }).sort((a, b) => (a.expires_at ?? "").localeCompare(b.expires_at ?? "")), [data.documents, data.personByID, docType, includeLeft]);

  const byDay = useMemo(() => {
    const map = new Map<string, OrgDocument[]>();
    for (const doc of docs) map.set(doc.expires_at!, [...(map.get(doc.expires_at!) ?? []), doc]);
    return map;
  }, [docs]);

  const cells = useMemo(() => {
    const first = isoDate(month);
    const start = weekStart(first);
    const last = isoDate(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    const end = addDays(weekStart(last), 6);
    const out: string[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) out.push(day);
    return out;
  }, [month]);

  const weeks = useMemo(() => {
    const groups = new Map<string, OrgDocument[]>();
    const overdue: OrgDocument[] = [];
    for (const doc of docs) {
      if (doc.expires_at! < today) { overdue.push(doc); continue; }
      const key = weekStart(doc.expires_at!);
      groups.set(key, [...(groups.get(key) ?? []), doc]);
    }
    return { overdue, groups: [...groups.entries()] };
  }, [docs, today]);

  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "short" })), [locale]);
  const monthTitle = month.toLocaleDateString(locale, { month: "long", year: "numeric" });
  const fmt = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "short" }); };

  function exportICS() {
    const events = docs.filter((d) => d.expires_at! >= today).map((doc) => {
      const person = data.personByID.get(doc.person_id);
      const name = person?.full_name ?? "—";
      return {
        uid: doc.id, date: doc.expires_at!,
        summary: `${t("Истекает")}: ${t(docTypeTitle(doc.doc_type))} — ${name}`,
        description: [org.name, person?.department, doc.number_last4 ? `••${doc.number_last4}` : null, "MigraHelp"].filter(Boolean).join(" · "),
      };
    });
    downloadText(`migrahelp-${fileSlug(org.name)}-deadlines.ics`, buildICS(`${org.name} — ${t("Сроки документов")}`, events), "text/calendar;charset=utf-8");
  }


  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-card p-1" role="tablist">
          {([["calendar", CalendarDays, "Календарь"], ["list", List, "По неделям"]] as const).map(([id, Icon, label]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold ${view === id ? "bg-brand text-white" : "text-slate"}`}><Icon size={15} />{t(label)}</button>
          ))}
        </div>
        <select aria-label={t("Тип документа")} value={docType} onChange={(e) => setDocType(e.target.value)} className={`${inputClass} h-10 w-auto max-w-full`}>
          <option value="all">{t("Все документы")}</option>
          {DOC_TYPES.map((d) => <option key={d.id} value={d.id}>{t(d.title)}</option>)}
        </select>
        <label className="flex items-center gap-2 text-[13px] text-slate"><input type="checkbox" checked={includeLeft} onChange={(e) => setIncludeLeft(e.target.checked)} className="size-4 accent-[var(--brand)]" />{t("Включая выбывших")}</label>
        <Button variant="soft" className="h-10 sm:ml-auto" disabled={!docs.some((d) => d.expires_at! >= today)} onClick={exportICS}><CalendarPlus size={16} />{t("В календарь (.ics)")}</Button>
      </div>
      <p className="text-[12px] text-slate">{t("Файл .ics открывается в Google Календаре, Outlook и Apple Календаре: каждое окончание срока — отдельное событие с напоминанием за 14 дней.")}</p>

      {!docs.length ? (
        <Card><p className="text-[14px] text-slate">{t("Нет документов со сроком")}</p></Card>
      ) : view === "calendar" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card className="space-y-3 p-3 md:p-4">
            <div className="flex items-center justify-between">
              <button type="button" aria-label={t("Предыдущий месяц")} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid size-9 place-items-center rounded-lg hover:bg-brand-soft"><ChevronLeft size={18} /></button>
              <p className="text-[16px] font-bold capitalize">{monthTitle}</p>
              <button type="button" aria-label={t("Следующий месяц")} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="grid size-9 place-items-center rounded-lg hover:bg-brand-soft"><ChevronRight size={18} /></button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-slate">{weekdays.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day) => {
                const items = byDay.get(day) ?? [];
                const inMonth = Number(day.slice(5, 7)) === month.getMonth() + 1;
                const worst = items.length ? toneFor(Math.min(...items.map((d) => daysLeft(d.expires_at) ?? 9999))) : null;
                return (
                  <button key={day} type="button" onClick={() => setSelectedDay(day === selectedDay ? null : day)}
                    className={`flex aspect-square min-h-10 flex-col items-center justify-center rounded-lg text-[13px] md:aspect-auto md:h-16 ${inMonth ? "" : "opacity-35"} ${selectedDay === day ? "ring-2 ring-brand" : ""} ${day === today ? "font-bold text-brand" : ""} ${items.length ? "bg-brand-soft" : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"}`}>
                    <span>{Number(day.slice(8))}</span>
                    {items.length > 0 && <span className="mt-0.5 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: TONE_COLOR[worst ?? "none"] }}>{items.length}</span>}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => { const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDay(today); }} className="text-[13px] font-semibold text-brand">{t("Сегодня")}</button>
          </Card>
          <section className="space-y-2">
            <p className="text-[15px] font-bold">{selectedDay ? fmt(selectedDay) : t("Истекает в этом месяце")}</p>
            {(() => {
              const list = selectedDay ? byDay.get(selectedDay) ?? [] : docs.filter((d) => d.expires_at!.slice(0, 7) === isoDate(month).slice(0, 7));
              return list.length ? <ul className="space-y-1.5">{list.map((doc) => <DocRow key={doc.id} doc={doc} data={data} onOpenPerson={onOpenPerson} />)}</ul>
                : <p className="text-[13px] text-slate">{t("Нет сроков")}</p>;
            })()}
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {weeks.overdue.length > 0 && (
            <section className="space-y-2">
              <p className="text-[15px] font-bold text-red-600">{t("Просрочено")} · {weeks.overdue.length}</p>
              <ul className="space-y-1.5">{weeks.overdue.map((doc) => <DocRow key={doc.id} doc={doc} data={data} onOpenPerson={onOpenPerson} />)}</ul>
            </section>
          )}
          {weeks.groups.map(([start, list]) => (
            <section key={start} className="space-y-2">
              <p className="text-[15px] font-bold">
                {start === weekStart(today) ? t("Эта неделя") : start === addDays(weekStart(today), 7) ? t("Следующая неделя") : `${fmt(start)} — ${fmt(addDays(start, 6))}`}
                <span className="font-normal text-slate"> · {list.length}</span>
              </p>
              <ul className="space-y-1.5">{list.map((doc) => <DocRow key={doc.id} doc={doc} data={data} onOpenPerson={onOpenPerson} />)}</ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function DocRow({ doc, data, onOpenPerson }: { doc: OrgDocument; data: OrgData; onOpenPerson: (id: string) => void }) {
  const { t } = useI18n();
  const days = daysLeft(doc.expires_at);
  const person = data.personByID.get(doc.person_id);
  return (
    <li>
      <button type="button" onClick={() => onOpenPerson(doc.person_id)} className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04]">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: TONE_COLOR[toneFor(days)] }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{person?.full_name ?? "—"}</p>
          <p className="truncate text-[12px] text-slate">{t(docTypeTitle(doc.doc_type))}{person?.department ? ` · ${person.department}` : ""}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[13px] font-semibold">{doc.expires_at}</p>
          <p className="text-[12px]" style={{ color: TONE_COLOR[toneFor(days)] }}>{expiryLabel(t, days)}</p>
        </div>
      </button>
    </li>
  );
}
