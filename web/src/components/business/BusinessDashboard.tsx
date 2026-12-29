"use client";

import { Building2, Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Modal } from "@/components/account/Modal";
import { Button, Card, inputClass, Notice, PageHeader } from "@/components/ui";
import { ORG_KINDS, ORG_ROLES, type OrgKind, type OrgRole } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { ORG_COLUMNS, orgError, type Organization } from "./orgData";
import { OrgWorkspace } from "./OrgWorkspace";

type Membership = { role: OrgRole; organization: Organization };
const SELECTED_KEY = "migrahelp.business.org";

/** B2B cabinet: pick / create an organization, then manage its people, documents and team. */
export function BusinessDashboard({ inviteToken }: { inviteToken: string | null }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const { user, ready } = useAuth();
  const userID = user?.id ?? null;
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [selectedID, setSelectedID] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const inviteHandled = useRef(false);

  const refresh = useCallback(async (preferID?: string) => {
    if (!userID) { setMemberships([]); setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error: queryError } = await supabase().from("organization_members")
        .select(`role, organization:organizations(${ORG_COLUMNS})`).eq("user_id", userID);
      if (queryError) throw queryError;
      const list = ((data ?? []) as unknown as { role: OrgRole; organization: Organization | null }[])
        .filter((row): row is Membership => !!row.organization)
        .sort((a, b) => a.organization.name.localeCompare(b.organization.name));
      setMemberships(list);
      let stored: string | null = null;
      try { stored = localStorage.getItem(SELECTED_KEY); } catch { /* storage unavailable */ }
      const wanted = [preferID, stored].find((id) => id && list.some((m) => m.organization.id === id));
      setSelectedID(wanted ?? list[0]?.organization.id ?? null);
    } catch (caught) { setError(t(friendlyError(caught))); } finally { setLoading(false); }
  }, [userID, t]);

  useEffect(() => {
    if (!ready) return;
    if (!userID || !inviteToken || inviteHandled.current) { void refresh(); return; }
    inviteHandled.current = true;
    (async () => {
      const { data, error: rpcError } = await supabase().rpc("accept_org_invite", { p_token: inviteToken });
      if (rpcError) setError(t(orgError(rpcError, friendlyError)));
      else setNotice(t("Вы присоединились к организации."));
      router.replace(href("/business/dashboard"));
      await refresh(typeof data === "string" ? data : undefined);
    })();
  }, [ready, userID, inviteToken, refresh, router, href, t]);

  useEffect(() => {
    if (!selectedID) return;
    try { localStorage.setItem(SELECTED_KEY, selectedID); } catch { /* storage unavailable */ }
  }, [selectedID]);

  const current = memberships.find((m) => m.organization.id === selectedID) ?? null;

  if (ready && !userID) {
    const next = href(inviteToken ? `/business/dashboard?invite=${inviteToken}` : "/business/dashboard");
    return (
      <>
        <PageHeader eyebrow={t("MigraHelp для бизнеса")} title={t("Кабинет организации")} />
        <Card className="space-y-3 text-center">
          <Building2 size={28} className="mx-auto text-brand" />
          <p className="text-[14px] text-slate">{inviteToken ? t("Войдите с email, на который пришло приглашение, чтобы присоединиться к организации.") : t("Войдите в аккаунт, чтобы продолжить.")}</p>
          <Link href={`${href("/login")}?next=${encodeURIComponent(next)}`} className="inline-flex h-11 items-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">{t("Войти")}</Link>
        </Card>
      </>
    );
  }

  return (
    <>
      <Link href={href("/business")} className="text-[14px] font-semibold text-brand">← {t("MigraHelp для бизнеса")}</Link>
      <PageHeader eyebrow={current ? t(ORG_KINDS.find((k) => k.id === current.organization.kind)?.title ?? "") : t("MigraHelp для бизнеса")}
        title={current?.organization.name ?? t("Кабинет организации")}
        subtitle={current ? `${t("Ваша роль")}: ${t(ORG_ROLES[current.role])} · ${current.organization.plan === "pro" ? "Pro" : "Free"}` : undefined} />

      {error && <Notice tone="red">{error}</Notice>}
      {notice && <Notice tone="brand">{notice}</Notice>}
      {current && <Link href={href("/company")} className="block rounded-2xl border border-line bg-card p-4 text-[14px] font-semibold text-brand">{t("Сотрудники могут сами загружать документы: пригласите их ссылкой в «Кабинете компании» →")}</Link>}

      {loading || !ready ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div>
      ) : !current ? (
        <Card className="space-y-4">
          <div className="space-y-1">
            <p className="text-[17px] font-bold">{t("Создайте организацию")}</p>
            <p className="text-[14px] text-slate">{t("Компания, университет или агентство. Вы станете владельцем и сможете пригласить коллег.")}</p>
          </div>
          <CreateOrgForm onCreated={(id) => void refresh(id)} />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {memberships.length > 1 && (
              <select aria-label={t("Организация")} value={current.organization.id} onChange={(event) => setSelectedID(event.target.value)} className={`${inputClass} max-w-xs`}>
                {memberships.map((m) => <option key={m.organization.id} value={m.organization.id}>{m.organization.name}</option>)}
              </select>
            )}
            <Button variant="soft" className="ml-auto h-10" onClick={() => setCreating(true)}><Plus size={16} />{t("Новая организация")}</Button>
          </div>
          <OrgWorkspace key={current.organization.id} org={current.organization} role={current.role} userID={userID ?? ""}
            onLeft={() => void refresh()} onOrgChanged={() => void refresh(current.organization.id)} />
        </>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title={t("Новая организация")}>
        <CreateOrgForm onCreated={(id) => { setCreating(false); void refresh(id); }} />
      </Modal>
    </>
  );
}

function CreateOrgForm({ onCreated }: { onCreated: (id: string) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<OrgKind>("employer");
  const [country, setCountry] = useState("KZ");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError(null);
    const { data, error: rpcError } = await supabase().rpc("create_organization", {
      p_name: name.trim().slice(0, 120), p_kind: kind, p_country: country.trim().slice(0, 60) || "KZ",
      p_city: city.trim().slice(0, 80) || null, p_contact_email: email.trim().slice(0, 254) || null,
    });
    setBusy(false);
    if (rpcError) { setError(t(orgError(rpcError, friendlyError))); return; }
    onCreated(String(data));
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 sm:col-span-2"><span className="text-[13px] font-semibold text-slate">{t("Название")}</span>
        <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1"><span className="text-[13px] font-semibold text-slate">{t("Тип организации")}</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as OrgKind)} className={inputClass}>
          {ORG_KINDS.map((k) => <option key={k.id} value={k.id}>{t(k.title)}</option>)}
        </select></label>
      <label className="space-y-1"><span className="text-[13px] font-semibold text-slate">{t("Страна")}</span>
        <input maxLength={60} value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1"><span className="text-[13px] font-semibold text-slate">{t("Город")}</span>
        <input maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1"><span className="text-[13px] font-semibold text-slate">{t("Контактный email")}</span>
        <input type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></label>
      {error && <p className="text-[13px] text-red-600 sm:col-span-2">{error}</p>}
      <Button type="submit" disabled={busy || !name.trim()} className="sm:col-span-2">{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}{t("Создать организацию")}</Button>
    </form>
  );
}
