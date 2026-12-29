"use client";

import { ArrowDownUp, Download, FileUp, Plus, Search, Trash2, UserRound, X } from "lucide-react";
import { useMemo, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { ConfirmDialog, Modal } from "@/components/account/Modal";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import { docTypeTitle, PERSON_STATUSES, personStatusTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { daysLeft, downloadText, orgError, seatLimit, TONE_COLOR, toneFor, type Organization, type OrgDocument } from "../orgData";
import { expiryLabel, exportPeopleCSV, fileSlug, type OrgData, todayISO } from "./hrData";
import { ImportWizard } from "./ImportWizard";

export type ExpiryFilter = "all" | "expired" | "d7" | "d30" | "ok" | "nodocs";
type SortKey = "name" | "expiry" | "department" | "hire";

export function matchesExpiry(filter: ExpiryFilter, docs: OrgDocument[]): boolean {
  if (filter === "all") return true;
  if (filter === "nodocs") return docs.length === 0;
  const days = docs.map((d) => daysLeft(d.expires_at)).filter((d): d is number => d !== null);
  if (filter === "expired") return days.some((d) => d < 0);
  if (filter === "d7") return days.some((d) => d >= 0 && d <= 7);
  if (filter === "d30") return days.some((d) => d >= 0 && d <= 30);
  return docs.length > 0 && !days.some((d) => d <= 30);
}

const uniq = (values: (string | null)[]) => [...new Set(values.map((v) => v?.trim()).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));

export function EmployeesTab({ org, data, canEdit, initialExpiry, onOpenPerson }: {
  org: Organization; data: OrgData; canEdit: boolean; initialExpiry: ExpiryFilter; onOpenPerson: (id: string | "new") => void;
}) {
  const { t } = useI18n();
  const { people, docsByPerson } = data;
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [citizenship, setCitizenship] = useState("all");
  const [status, setStatus] = useState("all");
  const [expiry, setExpiry] = useState<ExpiryFilter>(initialExpiry);
  const [sort, setSort] = useState<SortKey>("name");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkDepartment, setBulkDepartment] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const departments = useMemo(() => uniq(people.map((p) => p.department)), [people]);
  const citizenships = useMemo(() => uniq(people.map((p) => p.citizenship)), [people]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = people.map((person) => {
      const docs = docsByPerson.get(person.id) ?? [];
      const nearest = docs.map((doc) => ({ doc, days: daysLeft(doc.expires_at) })).filter((x): x is { doc: OrgDocument; days: number } => x.days !== null)
        .sort((a, b) => a.days - b.days)[0] ?? null;
      return { person, docs, nearest };
    }).filter(({ person, docs }) =>
      (department === "all" || (department === "-" ? !person.department : person.department?.trim() === department)) &&
      (citizenship === "all" || person.citizenship?.trim() === citizenship) &&
      (status === "all" || person.status === status) &&
      matchesExpiry(expiry, docs) &&
      (!needle || [person.full_name, person.position_or_program, person.department, person.email, person.citizenship].some((v) => v?.toLowerCase().includes(needle))));
    const cmp = (a: string | null | undefined, b: string | null | undefined) => (a ?? "￿").localeCompare(b ?? "￿");
    list.sort((a, b) => {
      if (sort === "expiry") return (a.nearest?.days ?? Infinity) - (b.nearest?.days ?? Infinity) || cmp(a.person.full_name, b.person.full_name);
      if (sort === "department") return cmp(a.person.department, b.person.department) || cmp(a.person.full_name, b.person.full_name);
      if (sort === "hire") return cmp(b.person.hire_date ?? "", a.person.hire_date ?? "") || cmp(a.person.full_name, b.person.full_name);
      return cmp(a.person.full_name, b.person.full_name);
    });
    return list;
  }, [people, docsByPerson, query, department, citizenship, status, expiry, sort]);

  const visibleIDs = rows.map((r) => r.person.id);
  const allSelected = visibleIDs.length > 0 && visibleIDs.every((id) => selected.has(id));
  const selectedIDs = [...selected].filter((id) => data.personByID.has(id));
  const limit = seatLimit(org);
  const full = people.length >= limit;
  const filtered = query || department !== "all" || citizenship !== "all" || status !== "all" || expiry !== "all";

  function toggle(id: string) {
    setSelected((set) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }

  async function bulk(kind: "status" | "department" | "delete") {
    if (!selectedIDs.length) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      for (let i = 0; i < selectedIDs.length; i += 200) {
        const chunk = selectedIDs.slice(i, i + 200);
        const table = supabase().from("org_people");
        const { error: bulkError } = kind === "delete"
          ? await table.delete().eq("org_id", org.id).in("id", chunk)
          : await table.update(kind === "status" ? { status: bulkStatus } : { department: bulkDepartment.trim().slice(0, 80) || null }).eq("org_id", org.id).in("id", chunk);
        if (bulkError) throw bulkError;
      }
      setMessage(t("Готово: изменено записей — %@", selectedIDs.length));
      setSelected(new Set()); setBulkStatus(""); setBulkDepartment("");
    } catch (caught) { setError(t(orgError(caught, friendlyError))); } finally {
      setBusy(false); setConfirmDelete(false); void data.refresh();
    }
  }

  function exportCSV() {
    const list = rows.map((r) => r.person);
    downloadText(`migrahelp-${fileSlug(org.name)}-${todayISO()}.csv`, exportPeopleCSV(t, list, docsByPerson, personStatusTitle));
  }

  const resetFilters = () => { setQuery(""); setDepartment("all"); setCitizenship("all"); setStatus("all"); setExpiry("all"); };

  return (
    <div className="space-y-4">
      {error && <Notice tone="red">{error}</Notice>}
      {message && <Notice tone="brand">{message}</Notice>}

      <div className="flex flex-wrap gap-2">
        {canEdit && <Button className="h-10" disabled={full} onClick={() => onOpenPerson("new")}><Plus size={16} />{t("Добавить сотрудника")}</Button>}
        {canEdit && <Button variant="soft" className="h-10" onClick={() => setImporting(true)}><FileUp size={16} />{t("Импорт")}</Button>}
        <Button variant="soft" className="h-10" onClick={exportCSV} disabled={!rows.length}><Download size={16} />{filtered ? t("Экспорт (по фильтрам)") : t("Экспорт в Excel (CSV)")}</Button>
        <p className="ml-auto self-center text-[13px] text-slate">{t("Мест: %@ из %@", people.length, limit)}</p>
      </div>
      {full && canEdit && <Notice>{t("Достигнут лимит людей для вашего тарифа. Чтобы добавить больше, перейдите на Pro.")}</Notice>}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative sm:col-span-2 lg:col-span-2">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Поиск: имя, должность, отдел")} className={`${inputClass} pl-9`} />
        </label>
        <select aria-label={t("Отдел")} value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
          <option value="all">{t("Все отделы")}</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          <option value="-">{t("Без отдела")}</option>
        </select>
        <select aria-label={t("Гражданство")} value={citizenship} onChange={(e) => setCitizenship(e.target.value)} className={inputClass}>
          <option value="all">{t("Любое гражданство")}</option>
          {citizenships.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label={t("Статус")} value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
          <option value="all">{t("Все статусы")}</option>
          {PERSON_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.title)}</option>)}
        </select>
        <select aria-label={t("Сроки документов")} value={expiry} onChange={(e) => setExpiry(e.target.value as ExpiryFilter)} className={inputClass}>
          <option value="all">{t("Все сроки")}</option>
          <option value="expired">{t("Есть просроченные")}</option>
          <option value="d7">{t("Истекает за 7 дней")}</option>
          <option value="d30">{t("Истекает за 30 дней")}</option>
          <option value="ok">{t("В порядке")}</option>
          <option value="nodocs">{t("Без документов")}</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate">
        <ArrowDownUp size={14} />
        <select aria-label={t("Сортировка")} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${inputClass} h-9 w-auto`}>
          <option value="name">{t("По имени")}</option>
          <option value="expiry">{t("По ближайшему сроку")}</option>
          <option value="department">{t("По отделу")}</option>
          <option value="hire">{t("По дате приёма")}</option>
        </select>
        <span>{t("Найдено: %@", rows.length)}</span>
        {filtered && <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1 font-semibold text-brand"><X size={14} />{t("Сбросить фильтры")}</button>}
      </div>

      {canEdit && selectedIDs.length > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-brand/30 bg-card p-3 shadow-lg">
          <span className="text-[14px] font-semibold">{t("Выбрано: %@", selectedIDs.length)}</span>
          <div className="flex gap-1">
            <select aria-label={t("Изменить статус")} value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className={`${inputClass} h-9 w-auto`}>
              <option value="">{t("Статус…")}</option>
              {PERSON_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.title)}</option>)}
            </select>
            <Button variant="soft" className="h-9" disabled={!bulkStatus || busy} onClick={() => void bulk("status")}>{t("Применить")}</Button>
          </div>
          <div className="flex gap-1">
            <input list="org-departments" maxLength={80} value={bulkDepartment} onChange={(e) => setBulkDepartment(e.target.value)} placeholder={t("Отдел…")} className={`${inputClass} h-9 w-36`} />
            <datalist id="org-departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
            <Button variant="soft" className="h-9" disabled={busy} onClick={() => void bulk("department")}>{t("Применить")}</Button>
          </div>
          <Button variant="danger" className="h-9" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={15} />{t("Удалить")}</Button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-[13px] font-semibold text-brand">{t("Снять выделение")}</button>
        </div>
      )}

      {data.loading ? null : !people.length ? (
        <Card className="space-y-2 text-center">
          <UserRound size={28} className="mx-auto text-brand" />
          <p className="text-[15px] font-semibold">{t("Пока никого нет")}</p>
          <p className="text-[13px] text-slate">{t("Добавьте сотрудников вручную или импортируйте список из Excel или CSV.")}</p>
        </Card>
      ) : !rows.length ? (
        <p className="py-6 text-center text-[14px] text-slate">{t("Ничего не найдено")}</p>
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="space-y-2 md:hidden">
            {rows.map(({ person, docs, nearest }) => {
              const tone = toneFor(nearest?.days ?? null);
              return (
                <li key={person.id} className="flex items-center gap-2 rounded-2xl bg-card p-3">
                  {canEdit && <input type="checkbox" aria-label={t("Выбрать")} checked={selected.has(person.id)} onChange={() => toggle(person.id)} className="size-5 shrink-0 accent-[var(--brand)]" />}
                  <button type="button" onClick={() => onOpenPerson(person.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: TONE_COLOR[tone] }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{person.full_name}</p>
                      <p className="truncate text-[13px] text-slate">{[person.department, person.position_or_program, person.citizenship].filter(Boolean).join(" · ") || t(personStatusTitle(person.status))}</p>
                      <p className="text-[12px]" style={{ color: TONE_COLOR[tone] }}>
                        {nearest ? `${t(docTypeTitle(nearest.doc.doc_type))}: ${expiryLabel(t, nearest.days)}` : docs.length ? t("Документов: %@", docs.length) : t("Без документов")}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          {/* Laptops: table */}
          <div className="hidden overflow-x-auto rounded-2xl bg-card md:block">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-line text-[12px] uppercase tracking-wide text-slate">
                <tr>
                  {canEdit && <th className="w-10 px-3 py-3"><input type="checkbox" aria-label={t("Выбрать всех")} checked={allSelected}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(visibleIDs))} className="size-4 accent-[var(--brand)]" /></th>}
                  <th className="px-3 py-3 font-semibold">{t("ФИО")}</th>
                  <th className="px-3 py-3 font-semibold">{t("Отдел")}</th>
                  <th className="px-3 py-3 font-semibold">{t("Должность")}</th>
                  <th className="px-3 py-3 font-semibold">{t("Гражданство")}</th>
                  <th className="px-3 py-3 font-semibold">{t("Статус")}</th>
                  <th className="px-3 py-3 font-semibold">{t("Ближайший срок")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ person, docs, nearest }) => {
                  const tone = toneFor(nearest?.days ?? null);
                  return (
                    <tr key={person.id} className={`cursor-pointer border-b border-line last:border-0 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] ${selected.has(person.id) ? "bg-brand-soft" : ""}`}
                      onClick={() => onOpenPerson(person.id)}>
                      {canEdit && <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={t("Выбрать")} checked={selected.has(person.id)} onChange={() => toggle(person.id)} className="size-4 accent-[var(--brand)]" /></td>}
                      <td className="px-3 py-2.5 font-semibold"><span className="mr-2 inline-block size-2.5 rounded-full align-middle" style={{ background: TONE_COLOR[tone] }} />{person.full_name}</td>
                      <td className="px-3 py-2.5">{person.department ?? "—"}</td>
                      <td className="px-3 py-2.5">{person.position_or_program ?? "—"}</td>
                      <td className="px-3 py-2.5">{person.citizenship ?? "—"}</td>
                      <td className="px-3 py-2.5">{t(personStatusTitle(person.status))}</td>
                      <td className="px-3 py-2.5" style={{ color: TONE_COLOR[tone] }}>
                        {nearest ? <>{t(docTypeTitle(nearest.doc.doc_type))} · {nearest.doc.expires_at} <span className="text-[12px]">({expiryLabel(t, nearest.days)})</span></> : docs.length ? "—" : <span className="text-slate">{t("Без документов")}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog open={confirmDelete} title={t("Удалить выбранных сотрудников (%@)?", selectedIDs.length)}
        message={t("Сотрудники и все их документы будут удалены из организации. Это действие нельзя отменить.")}
        confirmTitle={t("Удалить")} busy={busy} onConfirm={() => void bulk("delete")} onClose={() => setConfirmDelete(false)} />

      <Modal wide open={importing} onClose={() => setImporting(false)} title={t("Импорт сотрудников")}>
        {importing && <ImportWizard org={org} data={data} onClose={() => setImporting(false)} />}
      </Modal>
    </div>
  );
}
