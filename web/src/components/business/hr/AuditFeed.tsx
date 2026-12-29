"use client";

import { FilePen, FilePlus2, FileX2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Button, Notice } from "@/components/ui";
import { docTypeTitle, ORG_ROLES, type OrgRole } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { orgError, TASK_STATUSES, type OrgAuditEntry, type OrgMember } from "../orgData";
import type { Translate } from "./hrData";

const PAGE_SIZE = 30;

const FIELD_LABELS: Record<string, string> = {
  full_name: "ФИО", citizenship: "Гражданство", position_or_program: "Должность", department: "Отдел", email: "Email", phone: "Телефон",
  hire_date: "Дата приёма", status: "Статус", notes: "Заметки", linked_user_id: "Связанный аккаунт", doc_type: "Тип документа",
  number_last4: "Номер (последние 4)", issued_at: "Дата выдачи", expires_at: "Действует до", title: "Название", due_date: "Срок",
  assignee_id: "Исполнитель", person_id: "Сотрудник", document_id: "Документ", role: "Роль",
};

export function describeAudit(t: Translate, entry: OrgAuditEntry): string {
  const s = entry.summary ?? {};
  const name = s.name ?? "—";
  switch (`${entry.entity}:${entry.action}`) {
    case "person:insert": return t("Добавлен сотрудник «%@»", name);
    case "person:update": return t("Изменены данные сотрудника «%@»", name);
    case "person:delete": return t("Удалён сотрудник «%@»", name);
    case "document:insert": return t("Добавлен документ «%@» — %@", t(docTypeTitle(s.doc_type ?? "")), name);
    case "document:update": return t("Изменён документ «%@» — %@", t(docTypeTitle(s.doc_type ?? "")), name);
    case "document:delete": return t("Удалён документ «%@» — %@", t(docTypeTitle(s.doc_type ?? "")), name);
    case "task:insert": return t("Создана задача «%@»", s.title ?? "—");
    case "task:update": {
      const status = TASK_STATUSES.find((x) => x.id === s.status);
      return s.fields?.includes("status") && status ? t("Задача «%@»: %@", s.title ?? "—", t(status.title)) : t("Изменена задача «%@»", s.title ?? "—");
    }
    case "task:delete": return t("Удалена задача «%@»", s.title ?? "—");
    case "member:insert": return t("В команду добавлен %@ (%@)", s.email ?? "—", t(ORG_ROLES[(s.role ?? "viewer") as OrgRole] ?? ""));
    case "member:update": return t("Роль участника %@: %@", s.email ?? "—", t(ORG_ROLES[(s.role ?? "viewer") as OrgRole] ?? ""));
    case "member:delete": return t("Участник %@ удалён из команды", s.email ?? "—");
    default: return `${entry.entity} ${entry.action}`;
  }
}

/** Paginated change log; with `personID` shows only entries about that employee (incl. their documents and tasks). */
export function AuditFeed({ orgID, members, personID, compact = false }: { orgID: string; members: OrgMember[]; personID?: string; compact?: boolean }) {
  const { t, lang } = useI18n();
  const [entries, setEntries] = useState<OrgAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (offset: number) => {
    setLoading(true); setError(null);
    let query = supabase().from("org_audit").select("id,org_id,actor_id,actor_email,action,entity,entity_id,summary,created_at")
      .eq("org_id", orgID).order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + PAGE_SIZE - 1);
    if (personID) query = query.or(`entity_id.eq.${personID},summary->>person_id.eq.${personID}`);
    const { data, error: queryError } = await query;
    setLoading(false);
    if (queryError) { setError(t(orgError(queryError, friendlyError))); return; }
    const rows = (data ?? []) as OrgAuditEntry[];
    setEntries((list) => (offset ? [...list, ...rows] : rows));
    setMore(rows.length === PAGE_SIZE);
  }, [orgID, personID, t]);

  useEffect(() => { void load(0); }, [load]);

  const actor = (entry: OrgAuditEntry) => entry.actor_email ?? members.find((m) => m.user_id === entry.actor_id)?.email ?? (entry.actor_id ? t("Участник") : t("Система"));
  const when = (iso: string) => new Date(iso).toLocaleString(lang === "ru" ? "ru-RU" : lang, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-2">
      {error && <Notice tone="red">{error}</Notice>}
      {!loading && !entries.length && !error && <p className="py-4 text-center text-[13px] text-slate">{t("Изменений пока нет")}</p>}
      <ul className="space-y-1.5">
        {entries.map((entry) => {
          const Icon = entry.action === "insert" ? FilePlus2 : entry.action === "delete" ? FileX2 : FilePen;
          const color = entry.action === "insert" ? "var(--emerald)" : entry.action === "delete" ? "#dc2626" : "var(--brand)";
          return (
            <li key={entry.id} className={`flex gap-3 rounded-xl ${compact ? "border border-line p-2.5" : "bg-card p-3"}`}>
              <Icon size={16} className="mt-0.5 shrink-0" style={{ color }} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px]">{describeAudit(t, entry)}</p>
                {!!entry.summary?.fields?.length && (
                  <p className="text-[12px] text-slate">{t("Поля")}: {entry.summary.fields.map((f) => t(FIELD_LABELS[f] ?? f)).join(", ")}</p>
                )}
                <p className="text-[12px] text-slate">{when(entry.created_at)} · {actor(entry)}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {loading && <div className="flex justify-center py-3"><Loader2 className="animate-spin text-slate" /></div>}
      {more && !loading && <Button variant="soft" className="h-9 w-full" onClick={() => void load(entries.length)}>{t("Показать ещё")}</Button>}
    </div>
  );
}
