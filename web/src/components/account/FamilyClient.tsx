"use client";

import { Baby, CheckCircle2, ChevronDown, ChevronUp, Circle, Clock, ListChecks, Loader2, Plus, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, inputClass, Page, PageHeader, SectionTitle } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { friendlyError } from "./api";
import { AlertDialog, ConfirmDialog, Modal } from "./Modal";

type FamilyMember = { id: string; display_name: string; relationship: string; birth_year: number | null };
type FamilyProcedureItem = { id: string; member_id: string; category: string; title: string; status: string };

const RELATIONSHIP: Record<string, string> = { partner: "Партнёр", child: "Ребёнок", parent: "Родитель" };
const PROCEDURE: Record<string, string> = { residency: "Документы и статус пребывания", healthcare: "Прикрепление к поликлинике", education: "Школа или детский сад" };
const STATUS: Record<string, string> = { in_progress: "В процессе", completed: "Готово" };

/** Returns the user's family group id, creating the group on first use (iOS `familyGroupID`). */
async function familyGroupID(userID: string): Promise<string> {
  const client = supabase();
  const { data, error } = await client.from("family_groups").select("id").eq("owner_id", userID).limit(1);
  if (error) throw error;
  if (data?.[0]) return data[0].id as string;
  const created = await client.from("family_groups").insert({ owner_id: userID }).select("id").single();
  if (created.error) throw created.error;
  return created.data.id as string;
}

/** iOS FamilyRelocationView: family members and their residency / healthcare / education steps. */
export function FamilyClient() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const userID = user?.id ?? null;
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [procedures, setProcedures] = useState<FamilyProcedureItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<FamilyMember | null>(null);

  const refresh = useCallback(async () => {
    if (!userID) { setMembers([]); setProcedures([]); return; }
    setLoading(true);
    try {
      const groupID = await familyGroupID(userID);
      const [m, p] = await Promise.all([
        supabase().from("family_members").select("id,display_name,relationship,birth_year").eq("group_id", groupID).eq("owner_id", userID).order("created_at", { ascending: true }),
        supabase().from("family_procedure_items").select("id,member_id,category,title,status").eq("owner_id", userID).order("category", { ascending: true }),
      ]);
      if (m.error) throw m.error;
      if (p.error) throw p.error;
      setMembers(m.data as FamilyMember[]);
      setProcedures(p.data as FamilyProcedureItem[]);
    } catch (caught) { setError(friendlyError(caught)); } finally { setLoading(false); }
  }, [userID]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function advance(item: FamilyProcedureItem) {
    const next = item.status === "not_started" ? "in_progress" : item.status === "in_progress" ? "completed" : "not_started";
    setProcedures((list) => list.map((entry) => (entry.id === item.id ? { ...entry, status: next } : entry)));
    const { error } = await supabase().from("family_procedure_items").update({ status: next }).eq("id", item.id).eq("owner_id", userID ?? "");
    if (error) { setError(friendlyError(error)); void refresh(); }
  }

  async function remove(member: FamilyMember) {
    const { error } = await supabase().from("family_members").delete().eq("id", member.id).eq("owner_id", userID ?? "");
    setToDelete(null);
    if (error) setError(friendlyError(error)); else void refresh();
  }

  async function addMember(name: string, relationship: string, birthYear: number | null) {
    if (!userID) throw new Error("Войдите в аккаунт, чтобы продолжить.");
    const groupID = await familyGroupID(userID);
    const { error } = await supabase().from("family_members").insert({
      group_id: groupID, owner_id: userID, display_name: name.trim().slice(0, 80), relationship, birth_year: birthYear,
    });
    if (error) throw error;
    await refresh();
  }

  const completed = procedures.filter((item) => item.status === "completed").length;
  const progress = procedures.length ? completed / procedures.length : 0;

  return (
    <Page>
      <Link href={href("/profile")} className="text-[14px] font-semibold text-brand">← {t("Профиль")}</Link>
      <PageHeader eyebrow={t("План переезда")} title={t("Семейный профиль")}
        subtitle={t("Храните семейный план отдельно от личных документов. Для родственников используются имя или псевдоним и год рождения — не вводите номера документов и медицинские сведения.")} />

      {ready && !userID ? (
        <Card className="space-y-3 text-center">
          <Users size={28} className="mx-auto text-brand" />
          <p className="text-[14px] text-slate">{t("Войдите в аккаунт, чтобы продолжить.")}</p>
          <Link href={`${href("/login")}?next=${encodeURIComponent(href("/profile/family"))}`} className="inline-flex h-11 items-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">{t("Войти")}</Link>
        </Card>
      ) : (
        <>
          <Card className="flex items-center gap-3">
            <ListChecks size={22} className="text-brand" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{t("Общий прогресс семьи")}</p>
              <p className="text-[12px] font-semibold text-slate">{completed} / {procedures.length}</p>
              <p className="text-[11px] text-slate">{t("Семейных шагов завершено")}</p>
            </div>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-emerald transition-all" style={{ width: `${progress * 100}%` }} />
            </div>
          </Card>

          <SectionTitle action={<button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand"><Plus size={15} />{t("Добавить")}</button>}>
            {t("Члены семьи")}
          </SectionTitle>

          {loading && !members.length ? (
            <Loader2 className="mx-auto animate-spin text-slate" />
          ) : !members.length ? (
            <Card className="space-y-2 py-7 text-center">
              <Users size={28} className="mx-auto text-brand" />
              <p className="text-[15px] font-semibold">{t("Добавьте участника семьи")}</p>
              <p className="text-[13px] text-slate">{t("Для каждого появятся отдельные шаги по документам, медицине и обучению детей.")}</p>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {members.map((member) => (
                <MemberCard key={member.id} member={member} items={procedures.filter((item) => item.member_id === member.id)}
                  onAdvance={advance} onDelete={() => setToDelete(member)} />
              ))}
            </div>
          )}

          <p className="flex gap-2 text-[12px] text-slate"><ShieldCheck size={15} className="shrink-0" />{t("Шаги — ориентир для планирования. Актуальные требования и сроки проверяйте у государственных органов.")}</p>
        </>
      )}

      {adding && <AddMemberDialog onClose={() => setAdding(false)} onAdd={addMember} />}
      <ConfirmDialog open={!!toDelete} title={t("Удалить участника и его шаги?")} message={t("Это удалит только семейный трекер, не документы в сейфе.")}
        confirmTitle={t("Удалить")} onConfirm={() => toDelete && remove(toDelete)} onClose={() => setToDelete(null)} />
      <AlertDialog open={!!error} title={t("Семейный профиль")} message={error ? t(error) : ""} onClose={() => setError(null)} />
    </Page>
  );
}

function MemberCard({ member, items, onAdvance, onDelete }: {
  member: FamilyMember; items: FamilyProcedureItem[]; onAdvance: (item: FamilyProcedureItem) => void; onDelete: () => void;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const Icon = member.relationship === "child" ? Baby : UserRound;
  return (
    <Card className="space-y-2.5">
      <div className="flex items-center gap-2.5">
        <span className="grid size-[38px] place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{member.display_name}</p>
          <p className="text-[12px] text-slate">{t(RELATIONSHIP[member.relationship] ?? "Родственник")}{member.birth_year ? ` · ${member.birth_year}` : ""}</p>
        </div>
        <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-label={member.display_name} className="grid size-8 place-items-center text-slate">
          {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
        </button>
        <button type="button" onClick={onDelete} aria-label={t("Удалить")} className="grid size-8 place-items-center text-slate hover:text-red-600"><Trash2 size={16} /></button>
      </div>
      {expanded && items.map((item) => {
        const StatusIcon = item.status === "completed" ? CheckCircle2 : item.status === "in_progress" ? Clock : Circle;
        const color = item.status === "completed" ? "var(--emerald)" : item.status === "in_progress" ? "var(--brand)" : "var(--slate)";
        return (
          <button key={item.id} type="button" onClick={() => onAdvance(item)} className="flex w-full items-start gap-2.5 rounded-xl bg-canvas p-2.5 text-left">
            <StatusIcon size={16} className="mt-0.5 shrink-0" style={{ color }} />
            <span>
              <span className="block text-[13px] font-medium">{t(PROCEDURE[item.category] ?? "Семейная процедура")}</span>
              <span className="block text-[11px] text-slate">{t(STATUS[item.status] ?? "Не начато")}</span>
            </span>
          </button>
        );
      })}
    </Card>
  );
}

function AddMemberDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, relationship: string, birthYear: number | null) => Promise<void> }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("child");
  const [birthYear, setBirthYear] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const year = birthYear ? Number(birthYear) : null;
    if (birthYear && (!Number.isInteger(year) || year! < 1900 || year! > new Date().getFullYear())) {
      setError("Укажите корректный год рождения или оставьте поле пустым."); return;
    }
    setSaving(true); setError(null);
    try { await onAdd(name, relationship, year); onClose(); }
    catch (caught) { setError(friendlyError(caught)); } finally { setSaving(false); }
  }

  const label = "mb-1.5 block text-[12px] font-semibold text-slate";
  return (
    <Modal open onClose={onClose} title={t("Добавить участника")}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate">{t("Данные участника")}</p>
        <div><label htmlFor="member-name" className={label}>{t("Имя или псевдоним")}</label>
          <input id="member-name" autoFocus value={name} maxLength={80} autoComplete="off" onChange={(event) => setName(event.target.value)} className={inputClass} /></div>
        <div><label htmlFor="member-relation" className={label}>{t("Кем приходится")}</label>
          <select id="member-relation" value={relationship} onChange={(event) => setRelationship(event.target.value)} className={inputClass}>
            <option value="child">{t("Ребёнок")}</option><option value="partner">{t("Партнёр")}</option>
            <option value="parent">{t("Родитель")}</option><option value="other">{t("Другой родственник")}</option>
          </select></div>
        <div><label htmlFor="member-year" className={label}>{t("Год рождения (необязательно)")}</label>
          <input id="member-year" inputMode="numeric" value={birthYear} onChange={(event) => setBirthYear(event.target.value.replace(/\D/g, "").slice(0, 4))} className={inputClass} /></div>
        <p className="text-[12px] text-slate">{t("Не вводите дату рождения целиком, номера документов или сведения о здоровье.")}</p>
        {error && <p role="alert" className="text-[13px] text-red-600">{t(error)}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="soft" onClick={onClose}>{t("Отмена")}</Button>
          <Button type="submit" disabled={!name.trim() || saving}>{t(saving ? "Сохраняем…" : "Добавить")}</Button>
        </div>
      </form>
    </Modal>
  );
}
