"use client";

import { CheckCircle2, Circle, ListChecks, Loader2, Plus, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Modal } from "@/components/account/Modal";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import { DOC_TYPES } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { orgError, TASK_STATUSES, type Organization, type OrgTask } from "../orgData";
import { isOpenTask, isOverdueTask, type OrgData } from "./hrData";
import { TaskEditor } from "./TaskEditor";

type Filter = "all" | "mine" | "overdue" | "done";

export function TasksTab({ org, data, canEdit, userID, onOpenPerson }: {
  org: Organization; data: OrgData; canEdit: boolean; userID: string; onOpenPerson: (id: string) => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<OrgTask | "new" | null>(null);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => data.tasks.filter((task) => {
    if (filter === "done") return task.status === "done";
    if (!isOpenTask(task)) return false;
    if (filter === "mine") return task.assignee_id === userID;
    if (filter === "overdue") return isOverdueTask(task);
    return true;
  }).sort((a, b) => (filter === "done"
    ? (b.done_at ?? "").localeCompare(a.done_at ?? "")
    : (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.title.localeCompare(b.title))), [data.tasks, filter, userID]);

  const counts = {
    all: data.tasks.filter(isOpenTask).length,
    mine: data.tasks.filter((task) => isOpenTask(task) && task.assignee_id === userID).length,
    overdue: data.tasks.filter(isOverdueTask).length,
    done: data.tasks.filter((task) => task.status === "done").length,
  };

  async function setStatus(task: OrgTask, status: OrgTask["status"]) {
    const { error: updateError } = await supabase().from("org_tasks").update({ status }).eq("id", task.id).eq("org_id", org.id);
    if (updateError) setError(t(orgError(updateError, friendlyError))); else void data.refresh();
  }

  async function createFromExpiring() {
    setBusy(true); setError(null); setMessage(null);
    const labels = Object.fromEntries(DOC_TYPES.map((d) => [d.id, t(d.id === "registration" ? "Регистрация" : d.title)]));
    const { data: created, error: rpcError } = await supabase().rpc("org_create_expiry_tasks", {
      p_org_id: org.id, p_days: Math.max(1, Math.min(365, days || 30)), p_prefix: t("Продлить"), p_type_labels: labels,
    });
    setBusy(false);
    if (rpcError) { setError(t(orgError(rpcError, friendlyError))); return; }
    setMessage(Number(created) ? t("Создано задач: %@", Number(created)) : t("Новых задач нет: у всех истекающих документов уже есть открытые задачи."));
    void data.refresh();
  }

  const memberEmail = (id: string | null) => (id ? data.members.find((m) => m.user_id === id)?.email ?? t("Участник") : null);

  return (
    <div className="space-y-4">
      {error && <Notice tone="red">{error}</Notice>}
      {message && <Notice tone="brand">{message}</Notice>}

      {canEdit && (
        <Card className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold">{t("Создать задачи по истекающим документам")}</p>
            <p className="text-[13px] text-slate">{t("По одной задаче на каждый документ, который истекает в выбранный срок (включая просроченные), если по нему ещё нет открытой задачи. Срок задачи — за 7 дней до окончания документа.")}</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-[13px] text-slate">{t("в течение")}
              <input type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inputClass} h-10 w-20`} />{t("дн.")}</label>
            <Button className="h-10 shrink-0" disabled={busy} onClick={() => void createFromExpiring()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}{t("Создать")}</Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
          {([["all", "Все"], ["mine", "Мои"], ["overdue", "Просроченные"], ["done", "Выполненные"]] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id}
              className={`h-9 shrink-0 rounded-lg px-3 text-[14px] font-semibold ${filter === id ? "bg-brand text-white" : "bg-card text-slate"}`}>
              {t(label)} <span className="opacity-70">{counts[id]}</span>
            </button>
          ))}
        </div>
        {canEdit && <Button className="ml-auto h-9" onClick={() => setEditing("new")}><Plus size={16} />{t("Новая задача")}</Button>}
      </div>

      {data.loading ? null : !list.length ? (
        <Card className="space-y-2 text-center">
          <ListChecks size={26} className="mx-auto text-brand" />
          <p className="text-[14px] text-slate">{filter === "overdue" ? t("Просроченных задач нет") : t("Задач пока нет")}</p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {list.map((task) => {
            const person = task.person_id ? data.personByID.get(task.person_id) : undefined;
            const overdue = isOverdueTask(task);
            return (
              <li key={task.id} className="flex items-start gap-3 rounded-2xl bg-card p-3">
                <button type="button" disabled={!canEdit} aria-label={task.status === "done" ? t("Вернуть в работу") : t("Отметить выполненной")}
                  onClick={() => void setStatus(task, task.status === "done" ? "open" : "done")} className="mt-0.5 shrink-0 text-brand disabled:opacity-50">
                  {task.status === "done" ? <CheckCircle2 size={22} className="text-emerald" /> : <Circle size={22} />}
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" disabled={!canEdit} onClick={() => setEditing(task)} className="block text-left">
                    <p className={`text-[15px] font-semibold ${task.status === "done" ? "text-slate line-through" : ""}`}>{task.title}</p>
                  </button>
                  <p className="flex flex-wrap gap-x-2 text-[12px] text-slate">
                    <span className={overdue ? "font-semibold text-red-600" : ""}>{task.due_date ? `${t("Срок")}: ${task.due_date}` : t("Без срока")}{overdue && ` · ${t("просрочена")}`}</span>
                    {person && <button type="button" onClick={() => onOpenPerson(person.id)} className="font-semibold text-brand">{person.full_name}</button>}
                    {task.assignee_id && <span>→ {memberEmail(task.assignee_id)}</span>}
                  </p>
                </div>
                {canEdit && task.status !== "done" && (
                  <select aria-label={t("Статус")} value={task.status} onChange={(e) => void setStatus(task, e.target.value as OrgTask["status"])} className={`${inputClass} hidden h-9 w-auto shrink-0 text-[13px] sm:block`}>
                    {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.title)}</option>)}
                  </select>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? t("Новая задача") : t("Задача")}>
        {editing !== null && (
          <TaskEditor key={editing === "new" ? "new" : editing.id} orgID={org.id} task={editing === "new" ? null : editing}
            people={data.people} documents={data.documents} members={data.members}
            onDone={(changed) => { setEditing(null); if (changed) void data.refresh(); }} />
        )}
      </Modal>
    </div>
  );
}
