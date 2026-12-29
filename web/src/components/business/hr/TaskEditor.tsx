"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Button, inputClass } from "@/components/ui";
import { docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { orgError, TASK_STATUSES, type OrgDocument, type OrgMember, type OrgPerson, type OrgTask, type TaskStatus } from "../orgData";

/** Create / edit a task. Assignee must be a member of the organization (checked by the database too). */
export function TaskEditor({ orgID, task, people, documents, members, defaultPersonID, onDone }: {
  orgID: string; task: OrgTask | null; people: OrgPerson[]; documents: OrgDocument[]; members: OrgMember[];
  defaultPersonID?: string; onDone: (changed: boolean) => void;
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState(task?.title ?? "");
  const [due, setDue] = useState(task?.due_date ?? "");
  const [personID, setPersonID] = useState(task?.person_id ?? defaultPersonID ?? "");
  const [documentID, setDocumentID] = useState(task?.document_id ?? "");
  const [assignee, setAssignee] = useState(task?.assignee_id ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "open");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const personDocs = documents.filter((d) => d.person_id === personID);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true); setError(null);
    const values = {
      title: title.trim().slice(0, 200), due_date: due || null, person_id: personID || null,
      document_id: personID && documentID ? documentID : null, assignee_id: assignee || null, status,
    };
    const { error: saveError } = task
      ? await supabase().from("org_tasks").update(values).eq("id", task.id).eq("org_id", orgID)
      : await supabase().from("org_tasks").insert({ ...values, org_id: orgID });
    setBusy(false);
    if (saveError) { setError(t(orgError(saveError, friendlyError))); return; }
    onDone(true);
  }

  async function remove() {
    if (!task) return;
    setBusy(true);
    const { error: deleteError } = await supabase().from("org_tasks").delete().eq("id", task.id).eq("org_id", orgID);
    setBusy(false);
    if (deleteError) setError(t(orgError(deleteError, friendlyError))); else onDone(true);
  }

  const caption = "text-[13px] font-semibold text-slate";
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 sm:col-span-2"><span className={caption}>{t("Задача")}</span>
        <input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder={t("Например: собрать справку с места работы")} /></label>
      <label className="space-y-1"><span className={caption}>{t("Срок")}</span>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1"><span className={caption}>{t("Статус")}</span>
        <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className={inputClass}>
          {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.title)}</option>)}
        </select></label>
      <label className="space-y-1"><span className={caption}>{t("Сотрудник")}</span>
        <select value={personID} onChange={(e) => { setPersonID(e.target.value); setDocumentID(""); }} className={inputClass}>
          <option value="">{t("Не выбран")}</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select></label>
      <label className="space-y-1"><span className={caption}>{t("Документ")}</span>
        <select value={documentID} onChange={(e) => setDocumentID(e.target.value)} disabled={!personID} className={inputClass}>
          <option value="">{t("Не выбран")}</option>
          {personDocs.map((d) => <option key={d.id} value={d.id}>{t(docTypeTitle(d.doc_type))}{d.expires_at ? ` · ${d.expires_at}` : ""}</option>)}
        </select></label>
      <label className="space-y-1 sm:col-span-2"><span className={caption}>{t("Исполнитель")}</span>
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputClass}>
          <option value="">{t("Не назначен")}</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.email ?? m.user_id.slice(0, 8)}</option>)}
        </select></label>
      {error && <p className="text-[13px] text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy || !title.trim()}>{busy && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}</Button>
        <Button variant="soft" onClick={() => onDone(false)}>{t("Отмена")}</Button>
        {task && <Button variant="danger" className="ml-auto" disabled={busy} onClick={() => void remove()}><Trash2 size={16} />{t("Удалить")}</Button>}
      </div>
    </form>
  );
}
