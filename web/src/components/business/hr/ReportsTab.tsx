"use client";

import { Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui";
import { docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { daysLeft, type Organization, type OrgDocument } from "../orgData";
import { isOverdueTask, type OrgData } from "./hrData";

// Print only the report: everything else on the page (site header, tabs, buttons) is hidden.
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #org-report, #org-report * { visibility: visible !important; }
  #org-report { position: absolute; left: 0; top: 0; width: 100%; color: #111 !important; background: #fff !important; }
  #org-report .report-box { background: #fff !important; border: 1px solid #ddd !important; box-shadow: none !important; }
  #org-report .muted { color: #555 !important; }
  #org-report table { page-break-inside: auto; }
  #org-report tr { page-break-inside: avoid; }
  #org-report section { break-inside: avoid-page; }
}`;

type Row = { doc: OrgDocument; name: string; department: string; days: number };

export function ReportsTab({ org, data }: { org: Organization; data: OrgData }) {
  const { t, lang } = useI18n();
  const [excludeLeft, setExcludeLeft] = useState(true);
  const locale = lang === "zh" ? "zh-CN" : lang === "hi" ? "hi-IN" : lang;
  const noDept = t("Без отдела");

  const report = useMemo(() => {
    const people = data.people.filter((p) => !excludeLeft || p.status !== "left");
    const ids = new Set(people.map((p) => p.id));
    const rows: Row[] = data.documents.filter((d) => ids.has(d.person_id) && d.expires_at).map((doc) => {
      const person = data.personByID.get(doc.person_id);
      return { doc, name: person?.full_name ?? "—", department: person?.department?.trim() || noDept, days: daysLeft(doc.expires_at) ?? 0 };
    }).sort((a, b) => a.days - b.days);
    const expired = rows.filter((r) => r.days < 0);
    const soon = rows.filter((r) => r.days >= 0 && r.days <= 90);
    const departments = [...new Set(soon.map((r) => r.department))].sort((a, b) => a.localeCompare(b));
    const byDept = departments.map((dept) => {
      const list = soon.filter((r) => r.department === dept);
      return { dept, list, d30: list.filter((r) => r.days <= 30).length, d60: list.filter((r) => r.days > 30 && r.days <= 60).length, d90: list.filter((r) => r.days > 60).length };
    });
    const tasks = data.tasks.filter(isOverdueTask).sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
    return {
      people: people.length, active: people.filter((p) => p.status === "active").length, onboarding: people.filter((p) => p.status === "onboarding").length,
      documents: data.documents.filter((d) => ids.has(d.person_id)).length, noDocs: people.filter((p) => !(data.docsByPerson.get(p.id)?.length)).length,
      expired, d30: soon.filter((r) => r.days <= 30).length, d60: soon.filter((r) => r.days > 30 && r.days <= 60).length, d90: soon.filter((r) => r.days > 60).length,
      byDept, tasks,
    };
  }, [data, excludeLeft, noDept]);

  const now = new Date().toLocaleString(locale, { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const th = "px-2 py-1.5 text-left font-semibold";
  const td = "px-2 py-1.5 border-t border-line";

  const stats: [string, number][] = [
    ["Сотрудников", report.people], ["Активных", report.active], ["Оформляются", report.onboarding], ["Документов", report.documents],
    ["Без документов", report.noDocs], ["Просрочено", report.expired.length], ["Истекает ≤ 30 дней", report.d30],
    ["Истекает 31–60 дней", report.d60], ["Истекает 61–90 дней", report.d90], ["Просроченных задач", report.tasks.length],
  ];

  return (
    <div className="space-y-4">
      <style>{PRINT_CSS}</style>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => window.print()}><Printer size={16} />{t("Печать / PDF")}</Button>
        <label className="flex items-center gap-2 text-[13px] text-slate"><input type="checkbox" checked={excludeLeft} onChange={(e) => setExcludeLeft(e.target.checked)} className="size-4 accent-[var(--brand)]" />{t("Не учитывать выбывших")}</label>
        <p className="text-[12px] text-slate">{t("Чтобы сохранить PDF, выберите в окне печати «Сохранить как PDF».")}</p>
      </div>

      <div id="org-report" className="space-y-6 text-[13px]">
        <header className="report-box rounded-2xl bg-card p-4">
          <p className="muted text-[11px] font-bold uppercase tracking-wider text-slate">{t("Отчёт по документам иностранных сотрудников")}</p>
          <h2 className="text-xl font-bold">{org.name}</h2>
          <p className="muted text-slate">{t("Дата отчёта")}: {now}{org.city ? ` · ${org.city}` : ""}</p>
        </header>

        <section className="space-y-2">
          <h3 className="text-[15px] font-bold">{t("Сводка")}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {stats.map(([label, value]) => (
              <div key={label} className="report-box rounded-xl bg-card p-3">
                <p className="muted text-[11px] text-slate">{t(label)}</p>
                <p className="text-lg font-bold">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-[15px] font-bold">{t("Просроченные документы")} ({report.expired.length})</h3>
          {!report.expired.length ? <p className="muted text-slate">{t("Нет")}</p> : (
            <div className="report-box overflow-x-auto rounded-xl bg-card">
              <table className="w-full">
                <thead className="muted text-slate"><tr><th className={th}>{t("ФИО")}</th><th className={th}>{t("Отдел")}</th><th className={th}>{t("Документ")}</th><th className={th}>{t("Действовал до")}</th><th className={th}>{t("Просрочено, дн.")}</th></tr></thead>
                <tbody>{report.expired.map((r) => (
                  <tr key={r.doc.id}><td className={td}>{r.name}</td><td className={td}>{r.department}</td><td className={td}>{t(docTypeTitle(r.doc.doc_type))}</td><td className={td}>{r.doc.expires_at}</td><td className={`${td} font-semibold text-red-600`}>{-r.days}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-[15px] font-bold">{t("Истекает в ближайшие 90 дней — по отделам")}</h3>
          {!report.byDept.length ? <p className="muted text-slate">{t("Нет")}</p> : (
            <>
              <div className="report-box overflow-x-auto rounded-xl bg-card">
                <table className="w-full">
                  <thead className="muted text-slate"><tr><th className={th}>{t("Отдел")}</th><th className={th}>≤ 30</th><th className={th}>31–60</th><th className={th}>61–90</th></tr></thead>
                  <tbody>{report.byDept.map((d) => (
                    <tr key={d.dept}><td className={td}>{d.dept}</td><td className={`${td} font-semibold`}>{d.d30}</td><td className={td}>{d.d60}</td><td className={td}>{d.d90}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              {report.byDept.map((d) => (
                <div key={d.dept} className="space-y-1">
                  <p className="font-semibold">{d.dept}</p>
                  <div className="report-box overflow-x-auto rounded-xl bg-card">
                    <table className="w-full">
                      <tbody>{d.list.map((r) => (
                        <tr key={r.doc.id}><td className={td}>{r.name}</td><td className={td}>{t(docTypeTitle(r.doc.doc_type))}</td><td className={td}>{r.doc.expires_at}</td><td className={`${td} ${r.days <= 30 ? "font-semibold text-red-600" : ""}`}>{t("через %@ дн.", r.days)}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-[15px] font-bold">{t("Просроченные задачи")} ({report.tasks.length})</h3>
          {!report.tasks.length ? <p className="muted text-slate">{t("Нет")}</p> : (
            <div className="report-box overflow-x-auto rounded-xl bg-card">
              <table className="w-full">
                <thead className="muted text-slate"><tr><th className={th}>{t("Задача")}</th><th className={th}>{t("Сотрудник")}</th><th className={th}>{t("Срок")}</th><th className={th}>{t("Исполнитель")}</th></tr></thead>
                <tbody>{report.tasks.map((task) => (
                  <tr key={task.id}>
                    <td className={td}>{task.title}</td>
                    <td className={td}>{task.person_id ? data.personByID.get(task.person_id)?.full_name ?? "—" : "—"}</td>
                    <td className={`${td} text-red-600`}>{task.due_date}</td>
                    <td className={td}>{task.assignee_id ? data.members.find((m) => m.user_id === task.assignee_id)?.email ?? "—" : "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
        <p className="muted text-[11px] text-slate">{t("Сформировано в MigraHelp для бизнеса. Номера документов не хранятся — только последние 4 символа.")}</p>
      </div>
    </div>
  );
}
