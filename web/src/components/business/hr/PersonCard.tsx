"use client";

import { CheckCircle2, Circle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { friendlyError } from "@/components/account/api";
import { ConfirmDialog, Modal } from "@/components/account/Modal";
import { Button, inputClass } from "@/components/ui";
import { docTypeTitle, PERSON_STATUSES } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { OrgDocumentForm } from "../OrgDocumentForm";
import { daysLeft, orgError, PERSON_COLUMNS, TASK_STATUSES, TONE_COLOR, toneFor, type Organization, type OrgDocument, type OrgPerson } from "../orgData";
import { AuditFeed } from "./AuditFeed";
import { expiryLabel, isOverdueTask, type OrgData } from "./hrData";
import { TaskEditor } from "./TaskEditor";

type Section = "profile" | "documents" | "tasks" | "notes" | "history";

/** Employee card: profile, documents, tasks, notes and change history. `person === null` → new employee. */
export function PersonCard({ org, person, data, canEdit, onSaved, onDeleted }: {
  org: Organization; person: OrgPerson | null; data: OrgData; canEdit: boolean;
  onSaved: (person: OrgPerson) => void; onDeleted: () => void;
}) {
  const { t } = useI18n();
  const [section, setSection] = useState<Section>(person ? "documents" : "profile");
  const sections: [Section, string][] = person
    ? [["documents", "Документы"], ["profile", "Профиль"], ["tasks", "Задачи"], ["notes", "Заметки"], ["history", "История"]]
    : [["profile", "Профиль"]];

  return (
    <div className="space-y-5">
      {person && (
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist">
          {sections.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)}
              className={`h-9 shrink-0 rounded-lg px-3 text-[14px] font-semibold ${section === id ? "bg-brand text-white" : "bg-card text-slate"}`}>{t(label)}</button>
          ))}
        </div>
      )}
      {section === "profile" && <ProfileForm org={org} person={person} canEdit={canEdit} onSaved={onSaved} onDeleted={onDeleted} />}
      {person && section === "documents" && <DocumentsSection org={org} person={person} data={data} canEdit={canEdit} />}
      {person && section === "tasks" && <PersonTasks org={org} person={person} data={data} canEdit={canEdit} />}
      {person && section === "notes" && <NotesSection org={org} person={person} canEdit={canEdit} onSaved={onSaved} />}
      {person && section === "history" && <AuditFeed orgID={org.id} members={data.members} personID={person.id} compact />}
    </div>
  );
}

function ProfileForm({ org, person, canEdit, onSaved, onDeleted }: {
  org: Organization; person: OrgPerson | null; canEdit: boolean; onSaved: (person: OrgPerson) => void; onDeleted: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    full_name: person?.full_name ?? "", citizenship: person?.citizenship ?? "", position_or_program: person?.position_or_program ?? "",
    department: person?.department ?? "", email: person?.email ?? "", phone: person?.phone ?? "", hire_date: person?.hire_date ?? "",
    status: person?.status ?? "active",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.full_name.trim()) return;
    setBusy(true); setError(null);
    const values = {
      full_name: form.full_name.trim().slice(0, 120), citizenship: form.citizenship.trim().slice(0, 60) || null,
      position_or_program: form.position_or_program.trim().slice(0, 120) || null, department: form.department.trim().slice(0, 80) || null,
      email: form.email.trim().slice(0, 254) || null, phone: form.phone.trim().slice(0, 30) || null, hire_date: form.hire_date || null,
      status: form.status,
    };
    const request = person
      ? supabase().from("org_people").update(values).eq("id", person.id).eq("org_id", org.id).select(PERSON_COLUMNS).single()
      : supabase().from("org_people").insert({ ...values, org_id: org.id }).select(PERSON_COLUMNS).single();
    const { data, error: saveError } = await request;
    setBusy(false);
    if (saveError) { setError(t(orgError(saveError, friendlyError))); return; }
    setSaved(true);
    onSaved(data as unknown as OrgPerson);
  }

  async function remove() {
    if (!person) return;
    setBusy(true);
    const { error: deleteError } = await supabase().from("org_people").delete().eq("id", person.id).eq("org_id", org.id);
    setBusy(false); setConfirmDelete(false);
    if (deleteError) setError(t(orgError(deleteError, friendlyError))); else onDeleted();
  }

  const label = "space-y-1";
  const caption = "text-[13px] font-semibold text-slate";
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <fieldset disabled={!canEdit} className="contents">
        <label className={`${label} sm:col-span-2`}><span className={caption}>{t("ФИО")}</span>
          <input required maxLength={120} value={form.full_name} onChange={set("full_name")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Гражданство")}</span>
          <input maxLength={60} value={form.citizenship} onChange={set("citizenship")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Должность / программа")}</span>
          <input maxLength={120} value={form.position_or_program} onChange={set("position_or_program")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Отдел")}</span>
          <input maxLength={80} value={form.department} onChange={set("department")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Дата приёма")}</span>
          <input type="date" value={form.hire_date} onChange={set("hire_date")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Email (необязательно)")}</span>
          <input type="email" maxLength={254} value={form.email} onChange={set("email")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Телефон")}</span>
          <input type="tel" maxLength={30} value={form.phone} onChange={set("phone")} className={inputClass} /></label>
        <label className={label}><span className={caption}>{t("Статус")}</span>
          <select value={form.status} onChange={set("status")} className={inputClass}>
            {PERSON_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.title)}</option>)}
            {!PERSON_STATUSES.some((s) => s.id === form.status) && <option value={form.status}>{form.status}</option>}
          </select></label>
      </fieldset>
      {error && <p className="text-[13px] text-red-600 sm:col-span-2">{error}</p>}
      {saved && <p className="text-[13px] text-emerald sm:col-span-2">{t("Сохранено")}</p>}
      {canEdit && (
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={busy || !form.full_name.trim()}>{busy && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}</Button>
          {person && <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={16} />{t("Удалить")}</Button>}
        </div>
      )}
      <ConfirmDialog open={confirmDelete} title={t("Удалить человека?")} message={t("Человек и все его документы будут удалены из организации.")}
        confirmTitle={t("Удалить")} busy={busy} onConfirm={() => void remove()} onClose={() => setConfirmDelete(false)} />
    </form>
  );
}

function DocumentsSection({ org, person, data, canEdit }: { org: Organization; person: OrgPerson; data: OrgData; canEdit: boolean }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<OrgDocument | "new" | null>(null);
  const [toDelete, setToDelete] = useState<OrgDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const documents = data.docsByPerson.get(person.id) ?? [];

  async function remove(doc: OrgDocument) {
    setToDelete(null);
    const { error: deleteError } = await supabase().from("org_documents").delete().eq("id", doc.id).eq("org_id", org.id);
    if (deleteError) setError(t(orgError(deleteError, friendlyError))); else void data.refresh();
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-bold">{t("Документы")}</h3>
        {canEdit && editing === null && <Button variant="soft" className="h-9" onClick={() => setEditing("new")}><Plus size={15} />{t("Добавить документ")}</Button>}
      </div>
      {editing !== null && (
        <OrgDocumentForm org={org} personID={person.id} doc={editing === "new" ? null : editing}
          onDone={(changed) => { setEditing(null); if (changed) void data.refresh(); }} />
      )}
      {error && <p className="text-[13px] text-red-600">{error}</p>}
      {!documents.length && editing === null && <p className="text-[13px] text-slate">{t("Документов пока нет.")}</p>}
      <ul className="space-y-2">
        {documents.map((doc) => {
          const days = daysLeft(doc.expires_at);
          const tone = toneFor(days);
          return (
            <li key={doc.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: TONE_COLOR[tone] }} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold">{t(docTypeTitle(doc.doc_type))}{doc.number_last4 && <span className="font-normal text-slate"> · ••{doc.number_last4}</span>}</p>
                <p className="text-[12px] text-slate">
                  {doc.issued_at && `${t("Выдан")}: ${doc.issued_at} · `}
                  {doc.expires_at ? <span style={{ color: TONE_COLOR[tone] }}>{t("Действует до")}: {doc.expires_at} ({expiryLabel(t, days)})</span> : t("Без срока")}
                </p>
                {doc.notes && <p className="text-[12px] text-slate">{doc.notes}</p>}
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-1">
                  <button type="button" aria-label={t("Изменить")} onClick={() => setEditing(doc)} className="grid size-9 place-items-center rounded-lg text-brand hover:bg-brand-soft"><Pencil size={15} /></button>
                  <button type="button" aria-label={t("Удалить")} onClick={() => setToDelete(doc)} className="grid size-9 place-items-center rounded-lg text-red-600 hover:bg-red-600/10"><Trash2 size={15} /></button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog open={toDelete !== null} title={t("Удалить документ?")} message={toDelete ? t(docTypeTitle(toDelete.doc_type)) : undefined}
        confirmTitle={t("Удалить")} onConfirm={() => { if (toDelete) void remove(toDelete); }} onClose={() => setToDelete(null)} />
    </section>
  );
}

function PersonTasks({ org, person, data, canEdit }: { org: Organization; person: OrgPerson; data: OrgData; canEdit: boolean }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const tasks = data.tasks.filter((task) => task.person_id === person.id)
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const current = editing && editing !== "new" ? tasks.find((task) => task.id === editing) ?? null : null;

  async function toggle(id: string, done: boolean) {
    await supabase().from("org_tasks").update({ status: done ? "done" : "open" }).eq("id", id).eq("org_id", org.id);
    void data.refresh();
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-bold">{t("Задачи")}</h3>
        {canEdit && <Button variant="soft" className="h-9" onClick={() => setEditing("new")}><Plus size={15} />{t("Новая задача")}</Button>}
      </div>
      {!tasks.length && <p className="text-[13px] text-slate">{t("Задач пока нет")}</p>}
      <ul className="space-y-2">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <button type="button" disabled={!canEdit} aria-label={task.status === "done" ? t("Вернуть в работу") : t("Отметить выполненной")}
              onClick={() => void toggle(task.id, task.status !== "done")} className="shrink-0 text-brand disabled:opacity-50">
              {task.status === "done" ? <CheckCircle2 size={20} className="text-emerald" /> : <Circle size={20} />}
            </button>
            <button type="button" disabled={!canEdit} onClick={() => setEditing(task.id)} className="min-w-0 flex-1 text-left">
              <p className={`text-[14px] font-semibold ${task.status === "done" ? "text-slate line-through" : ""}`}>{task.title}</p>
              <p className={`text-[12px] ${isOverdueTask(task) ? "text-red-600" : "text-slate"}`}>
                {t(TASK_STATUSES.find((s) => s.id === task.status)?.title ?? "")}{task.due_date && ` · ${t("Срок")}: ${task.due_date}`}
              </p>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? t("Новая задача") : t("Задача")}>
        {editing !== null && (
          <TaskEditor key={editing} orgID={org.id} task={current} people={data.people} documents={data.documents} members={data.members}
            defaultPersonID={person.id} onDone={(changed) => { setEditing(null); if (changed) void data.refresh(); }} />
        )}
      </Modal>
    </section>
  );
}

function NotesSection({ org, person, canEdit, onSaved }: { org: Organization; person: OrgPerson; canEdit: boolean; onSaved: (person: OrgPerson) => void }) {
  const { t } = useI18n();
  const [notes, setNotes] = useState(person.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function save() {
    setBusy(true); setStatus(null);
    const { data, error } = await supabase().from("org_people").update({ notes: notes.trim().slice(0, 1000) || null })
      .eq("id", person.id).eq("org_id", org.id).select(PERSON_COLUMNS).single();
    setBusy(false);
    if (error) { setStatus(t(orgError(error, friendlyError))); return; }
    setStatus(t("Сохранено"));
    onSaved(data as unknown as OrgPerson);
  }

  return (
    <section className="space-y-3">
      <h3 className="text-[16px] font-bold">{t("Заметки")}</h3>
      <textarea maxLength={1000} rows={6} value={notes} disabled={!canEdit} onChange={(e) => { setNotes(e.target.value); setStatus(null); }}
        placeholder={t("Например: ждём справку от работодателя")} className={`${inputClass} h-auto py-2.5`} />
      <p className="text-[12px] text-slate">{t("Не храните в заметках номера паспортов и других документов.")} {notes.length}/1000</p>
      {canEdit && <Button disabled={busy} onClick={() => void save()}>{busy && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}</Button>}
      {status && <p className="text-[13px] text-slate">{status}</p>}
    </section>
  );
}
