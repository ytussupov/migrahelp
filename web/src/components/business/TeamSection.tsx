"use client";

import { Check, Copy, Loader2, LogOut, Trash2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { ConfirmDialog } from "@/components/account/Modal";
import { Button, Card, inputClass, Notice, SectionTitle } from "@/components/ui";
import { ORG_ROLES, type OrgRole } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { orgError, type OrgInvite, type OrgMember, type Organization } from "./orgData";

/** Members of the organization and invite links (no email is sent: the admin copies the link). */
export function TeamSection({ org, role, userID, onLeft }: { org: Organization; role: OrgRole; userID: string; onLeft: () => void }) {
  const { t, href } = useI18n();
  const isAdmin = role !== "viewer";
  const isOwner = role === "owner";
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "viewer">("viewer");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<OrgMember | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const m = await supabase().from("organization_members").select("org_id,user_id,role,email,created_at").eq("org_id", org.id).order("created_at");
      if (m.error) throw m.error;
      setMembers(m.data as OrgMember[]);
      if (isAdmin) {
        const i = await supabase().from("org_invites").select("id,org_id,email,role,token,expires_at,accepted_at")
          .eq("org_id", org.id).is("accepted_at", null).order("created_at", { ascending: false });
        if (i.error) throw i.error;
        setInvites(i.data as OrgInvite[]);
      }
    } catch (caught) { setError(t(orgError(caught, friendlyError))); } finally { setLoading(false); }
  }, [org.id, isAdmin, t]);

  useEffect(() => { void refresh(); }, [refresh]);

  const inviteLink = (token: string) => `${window.location.origin}${href(`/business/dashboard?invite=${token}`)}`;

  async function copy(invite: OrgInvite) {
    try { await navigator.clipboard.writeText(inviteLink(invite.token)); setCopied(invite.id); setTimeout(() => setCopied(null), 2000); }
    catch { window.prompt(t("Скопируйте ссылку"), inviteLink(invite.token)); }
  }

  async function createInvite(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) return;
    setBusy(true); setError(null);
    const { data, error: insertError } = await supabase().from("org_invites")
      .insert({ org_id: org.id, email: address.slice(0, 254), role: inviteRole })
      .select("id,org_id,email,role,token,expires_at,accepted_at").single();
    setBusy(false);
    if (insertError) { setError(t(orgError(insertError, friendlyError))); return; }
    setEmail("");
    setInvites((list) => [data as OrgInvite, ...list]);
    void copy(data as OrgInvite);
  }

  async function revoke(invite: OrgInvite) {
    const { error: deleteError } = await supabase().from("org_invites").delete().eq("id", invite.id);
    if (deleteError) setError(t(orgError(deleteError, friendlyError))); else setInvites((list) => list.filter((i) => i.id !== invite.id));
  }

  async function changeRole(member: OrgMember, next: OrgRole) {
    const { error: updateError } = await supabase().from("organization_members").update({ role: next }).eq("org_id", org.id).eq("user_id", member.user_id);
    if (updateError) setError(t(orgError(updateError, friendlyError))); else void refresh();
  }

  async function remove(member: OrgMember) {
    const { error: deleteError } = await supabase().from("organization_members").delete().eq("org_id", org.id).eq("user_id", member.user_id);
    setToRemove(null);
    if (deleteError) { setError(t(orgError(deleteError, friendlyError))); return; }
    if (member.user_id === userID) onLeft(); else void refresh();
  }

  return (
    <div className="space-y-5">
      {error && <Notice tone="red">{error}</Notice>}

      {isAdmin && (
        <Card className="space-y-3">
          <p className="text-[16px] font-bold">{t("Пригласить коллегу")}</p>
          <form onSubmit={createInvite} className="flex flex-col gap-2 sm:flex-row">
            <input type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.kz" className={inputClass} />
            <select aria-label={t("Роль")} value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "admin" | "viewer")} className={`${inputClass} sm:w-48`}>
              <option value="viewer">{t(ORG_ROLES.viewer)}</option>
              <option value="admin">{t(ORG_ROLES.admin)}</option>
            </select>
            <Button type="submit" disabled={busy} className="shrink-0">{busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}{t("Создать ссылку")}</Button>
          </form>
          <p className="text-[12px] text-slate">{t("Ссылка действует 14 дней. Отправьте её коллеге сами — принять приглашение можно, только войдя с этим email. Администратор редактирует людей и документы, наблюдатель только просматривает.")}</p>
        </Card>
      )}

      {isAdmin && invites.length > 0 && (
        <section className="space-y-2">
          <SectionTitle>{t("Ожидают принятия")}</SectionTitle>
          <ul className="space-y-2">
            {invites.map((invite) => {
              const expired = new Date(invite.expires_at).getTime() < Date.now();
              return (
                <li key={invite.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{invite.email}</p>
                    <p className="text-[12px] text-slate">{t(ORG_ROLES[invite.role])} · {expired ? t("Истекло") : `${t("Действует до")}: ${invite.expires_at.slice(0, 10)}`}</p>
                  </div>
                  {!expired && (
                    <Button variant="soft" className="h-9" onClick={() => void copy(invite)}>
                      {copied === invite.id ? <Check size={15} /> : <Copy size={15} />}{copied === invite.id ? t("Скопировано") : t("Копировать ссылку")}
                    </Button>
                  )}
                  <button type="button" aria-label={t("Отозвать")} onClick={() => void revoke(invite)} className="grid size-9 place-items-center rounded-lg text-red-600 hover:bg-red-600/10"><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <SectionTitle>{t("Участники")}</SectionTitle>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="animate-spin text-slate" /></div>
        ) : (
          <ul className="space-y-2">
            {members.map((member) => {
              const self = member.user_id === userID;
              const canRemove = member.role !== "owner" && (self || isAdmin);
              return (
                <li key={member.user_id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{member.email ?? t("Участник")}{self && <span className="text-slate"> ({t("вы")})</span>}</p>
                    {!(isOwner && member.role !== "owner") && <p className="text-[12px] text-slate">{t(ORG_ROLES[member.role])}</p>}
                  </div>
                  {isOwner && member.role !== "owner" && (
                    <select aria-label={t("Роль")} value={member.role} onChange={(e) => void changeRole(member, e.target.value as OrgRole)} className={`${inputClass} h-9 w-auto`}>
                      <option value="viewer">{t(ORG_ROLES.viewer)}</option>
                      <option value="admin">{t(ORG_ROLES.admin)}</option>
                    </select>
                  )}
                  {canRemove && (
                    <button type="button" aria-label={self ? t("Покинуть организацию") : t("Удалить")} onClick={() => setToRemove(member)}
                      className="grid size-9 place-items-center rounded-lg text-red-600 hover:bg-red-600/10">{self ? <LogOut size={15} /> : <Trash2 size={15} />}</button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog open={toRemove !== null}
        title={toRemove?.user_id === userID ? t("Покинуть организацию?") : t("Удалить участника?")}
        message={toRemove?.user_id === userID ? t("Вы потеряете доступ к данным организации.") : t("Участник потеряет доступ к данным организации.")}
        confirmTitle={toRemove?.user_id === userID ? t("Покинуть") : t("Удалить")}
        onConfirm={() => { if (toRemove) void remove(toRemove); }} onClose={() => setToRemove(null)} />
    </div>
  );
}
