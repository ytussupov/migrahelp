"use client";

import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { Card, SectionTitle } from "@/components/ui";
import { docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { daysLeft, seatLimit, TONE_COLOR, toneFor, type Organization } from "../orgData";
import type { ExpiryFilter } from "./EmployeesTab";
import { matchesExpiry } from "./EmployeesTab";
import { expiryLabel, isOpenTask, isOverdueTask, type OrgData, todayISO } from "./hrData";

export function OverviewTab({ org, data, onPeople, onTasks, onDeadlines, onOpenPerson }: {
  org: Organization; data: OrgData; onPeople: (filter: ExpiryFilter) => void; onTasks: () => void; onDeadlines: () => void; onOpenPerson: (id: string) => void;
}) {
  const { t } = useI18n();
  const { people, documents, tasks, docsByPerson, personByID } = data;

  const counts = useMemo(() => {
    const count = (filter: ExpiryFilter) => people.filter((p) => matchesExpiry(filter, docsByPerson.get(p.id) ?? [])).length;
    return {
      expired: count("expired"), d7: count("d7"), d30: count("d30"), nodocs: count("nodocs"),
      openTasks: tasks.filter(isOpenTask).length, overdueTasks: tasks.filter(isOverdueTask).length,
    };
  }, [people, docsByPerson, tasks]);

  const upcoming = useMemo(() => {
    const today = todayISO();
    return documents.filter((d) => d.expires_at && d.expires_at >= today)
      .sort((a, b) => (a.expires_at ?? "").localeCompare(b.expires_at ?? "")).slice(0, 10);
  }, [documents]);

  const limit = seatLimit(org);
  const used = Math.min(100, Math.round((people.length / Math.max(1, limit)) * 100));

  const tiles: { label: string; hint: string; value: number; color: string; onClick: () => void }[] = [
    { label: "Сотрудников", hint: "всего в списке", value: people.length, color: "var(--brand)", onClick: () => onPeople("all") },
    { label: "Просрочено", hint: "сотрудников с просроченными документами", value: counts.expired, color: TONE_COLOR.red, onClick: () => onPeople("expired") },
    { label: "≤ 7 дней", hint: "документ истекает в течение недели", value: counts.d7, color: TONE_COLOR.red, onClick: () => onPeople("d7") },
    { label: "≤ 30 дней", hint: "документ истекает в течение месяца", value: counts.d30, color: TONE_COLOR.amber, onClick: () => onPeople("d30") },
    { label: "Без документов", hint: "нет ни одного документа", value: counts.nodocs, color: "var(--slate)", onClick: () => onPeople("nodocs") },
    { label: "Открытых задач", hint: counts.overdueTasks ? "из них просрочено: %@" : "по всем сотрудникам", value: counts.openTasks, color: "var(--brand)", onClick: onTasks },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => (
          <button key={tile.label} type="button" onClick={tile.onClick}
            className="rounded-2xl bg-card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md" style={{ boxShadow: `inset 4px 0 0 ${tile.color}` }}>
            <p className="text-[13px] font-semibold text-slate">{t(tile.label)}</p>
            <p className="text-3xl font-bold" style={{ color: tile.value && tile.color !== "var(--slate)" ? tile.color : undefined }}>{tile.value}</p>
            <p className="text-[11px] leading-tight text-slate">{t(tile.hint, counts.overdueTasks)}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="space-y-2 lg:col-span-2">
          <SectionTitle action={<button type="button" onClick={onDeadlines} className="text-[14px] font-semibold text-brand">{t("Все сроки")} →</button>}>{t("Ближайшие сроки")}</SectionTitle>
          {!upcoming.length ? (
            <Card><p className="text-[14px] text-slate">{t("Нет документов с будущими сроками. Добавьте документы сотрудникам, чтобы видеть сроки здесь.")}</p></Card>
          ) : (
            <ul className="space-y-1.5">
              {upcoming.map((doc) => {
                const days = daysLeft(doc.expires_at);
                const person = personByID.get(doc.person_id);
                return (
                  <li key={doc.id}>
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
                      <ChevronRight size={16} className="shrink-0 text-slate" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="space-y-2">
          <SectionTitle>{t("Места по тарифу")}</SectionTitle>
          <Card className="space-y-2">
            <p className="text-2xl font-bold">{people.length}<span className="text-[15px] font-semibold text-slate"> / {limit}</span></p>
            <div className="h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
              <div className="h-full rounded-full" style={{ width: `${used}%`, background: used >= 100 ? TONE_COLOR.red : used >= 80 ? "var(--amber)" : "var(--brand)" }} />
            </div>
            <p className="text-[13px] text-slate">{org.plan === "pro" ? "Pro" : t("Тариф Free")} · {t("свободно: %@", Math.max(0, limit - people.length))}</p>
          </Card>
        </section>
      </div>
    </div>
  );
}
