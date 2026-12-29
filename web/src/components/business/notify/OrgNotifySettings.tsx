"use client";

import { Bell, Check, Loader2, Mail, Plus, Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { BrowserPushCard } from "@/components/notify/BrowserPushCard";
import { Button, Card, inputClass, Notice, SectionTitle } from "@/components/ui";
import { ORG_ROLES, type OrgRole } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { callFunction, supabase } from "@/lib/supabase";

type Member = { user_id: string; email: string | null; role: OrgRole; subscribed: boolean; is_me: boolean };
type Settings = {
  enabled: boolean; thresholds: number[]; weekly_digest: boolean; digest_weekday: number; extra_emails: string[]; members: Member[];
};

const THRESHOLD_OPTIONS = [90, 60, 45, 30, 14, 7, 3, 1];
const WEEKDAYS = [
  { id: 1, title: "Понедельник" }, { id: 2, title: "Вторник" }, { id: 3, title: "Среда" }, { id: 4, title: "Четверг" },
  { id: 5, title: "Пятница" }, { id: 6, title: "Суббота" }, { id: 7, title: "Воскресенье" },
];
const MAX_EXTRA = 5;
const EMAIL_RE = /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/;

/** HR email notifications about expiring employee documents (settings are org-wide; any member manages their own subscription). */
export function OrgNotifySettings({ orgId, role }: { orgId: string; role: "owner" | "admin" | "viewer" }) {
  const { t } = useI18n();
  const isAdmin = role !== "viewer";
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [testing, setTesting] = useState(false);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const { data, error: rpcError } = await supabase().rpc("get_org_notify_settings", { p_org_id: orgId });
    if (rpcError) setError(t(friendlyError(rpcError)));
    else { setSettings(data as Settings); setDirty(false); }
    setLoading(false);
  }, [orgId, t]);

  useEffect(() => { void load(); }, [load]);

  const patch = (next: Partial<Settings>) => { setSettings((current) => (current ? { ...current, ...next } : current)); setDirty(true); setMessage(null); };

  function toggleThreshold(value: number) {
    if (!settings) return;
    const has = settings.thresholds.includes(value);
    if (has && settings.thresholds.length === 1) return; // keep at least one stage
    patch({ thresholds: has ? settings.thresholds.filter((n) => n !== value) : [...settings.thresholds, value].sort((a, b) => b - a) });
  }

  function addEmail(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    const address = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(address) || address.length > 254) { setError(t("Проверьте адрес email.")); return; }
    if (settings.extra_emails.includes(address)) { setNewEmail(""); return; }
    if (settings.extra_emails.length >= MAX_EXTRA) { setError(t("Можно добавить не больше 5 дополнительных адресов.")); return; }
    setError(null); setNewEmail("");
    patch({ extra_emails: [...settings.extra_emails, address] });
  }

  async function save() {
    if (!settings) return;
    setSaving(true); setError(null); setMessage(null);
    const { error: rpcError } = await supabase().rpc("update_org_notify_settings", {
      p_org_id: orgId, p_enabled: settings.enabled, p_thresholds: settings.thresholds, p_weekly_digest: settings.weekly_digest,
      p_digest_weekday: settings.digest_weekday, p_extra_emails: settings.extra_emails,
    });
    setSaving(false);
    if (rpcError) {
      setError(rpcError.message.includes("extra emails") ? t("Проверьте адрес email.") : t(friendlyError(rpcError)));
      return;
    }
    setDirty(false); setMessage(t("Настройки уведомлений сохранены."));
  }

  async function toggleMine(member: Member) {
    setToggling(true); setError(null); setMessage(null);
    const { error: rpcError } = await supabase().rpc("set_org_notify_subscription", { p_org_id: orgId, p_enabled: !member.subscribed });
    setToggling(false);
    if (rpcError) { setError(t(friendlyError(rpcError))); return; }
    setSettings((current) => current && { ...current, members: current.members.map((m) => (m.user_id === member.user_id ? { ...m, subscribed: !m.subscribed } : m)) });
  }

  async function sendTest() {
    setTesting(true); setError(null); setMessage(null);
    try {
      const result = await callFunction<{ sent: boolean; to: string }>("org-reminders", { test: true, org_id: orgId });
      setMessage(t("Тестовое письмо отправлено на %@.", result.to));
    } catch (caught) {
      setError(t(caught instanceof Error ? caught.message : "Не удалось отправить письмо. Попробуйте позже."));
    } finally { setTesting(false); }
  }

  if (loading && !settings) return <Card className="flex items-center justify-center py-8"><Loader2 className="animate-spin text-slate" size={20} /></Card>;
  if (!settings) return error ? <Notice tone="red">{error}</Notice> : null;

  const me = settings.members.find((m) => m.is_me);
  const chip = (active: boolean) => `inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-semibold transition ${active ? "bg-brand text-white" : "bg-brand-soft text-brand"} disabled:opacity-60`;

  return (
    <div className="min-w-0 space-y-4">
      <SectionTitle>{t("Уведомления о сроках")}</SectionTitle>

      {me && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Mail size={20} className="shrink-0 text-brand" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">{t("Мои письма")}</p>
              <p className="truncate text-[13px] text-slate">{me.subscribed ? t("Вы получаете уведомления на %@", me.email ?? "—") : t("Вы не получаете уведомления этой организации")}</p>
            </div>
          </div>
          <Button variant={me.subscribed ? "soft" : "primary"} disabled={toggling} onClick={() => void toggleMine(me)}>
            {toggling ? <Loader2 size={16} className="animate-spin" /> : me.subscribed ? <X size={16} /> : <Bell size={16} />}
            {me.subscribed ? t("Отписаться") : t("Подписаться")}
          </Button>
        </Card>
      )}

      {me?.subscribed && (
        <BrowserPushCard source="org_notify" description="Уведомление о документах, у которых подошёл срок, придёт на это устройство, даже если вкладка закрыта." />
      )}

      <Card className="space-y-5">
        <label className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold">{t("Email-уведомления включены")}</span>
            <span className="block text-[13px] text-slate">{t("Одно письмо в день со списком документов, у которых подошёл срок.")}</span>
          </span>
          <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]" checked={settings.enabled} disabled={!isAdmin}
            onChange={(e) => patch({ enabled: e.target.checked })} />
        </label>

        <div className="space-y-2">
          <p className="text-[14px] font-semibold">{t("Когда напоминать (дней до окончания)")}</p>
          <div className="flex flex-wrap gap-2">
            {THRESHOLD_OPTIONS.map((value) => {
              const active = settings.thresholds.includes(value);
              return (
                <button key={value} type="button" className={chip(active)} disabled={!isAdmin} aria-pressed={active} onClick={() => toggleThreshold(value)}>
                  {active && <Check size={14} />}{value}
                </button>
              );
            })}
          </div>
          <p className="text-[12px] text-slate">{t("Об уже истёкших документах мы тоже напомним — один раз.")}</p>
        </div>

        <div className="space-y-2">
          <label className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{t("Еженедельная сводка")}</span>
              <span className="block text-[13px] text-slate">{t("Итоги, просроченные документы и всё, что истекает в ближайшие 30 дней.")}</span>
            </span>
            <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]" checked={settings.weekly_digest} disabled={!isAdmin}
              onChange={(e) => patch({ weekly_digest: e.target.checked })} />
          </label>
          {settings.weekly_digest && (
            <select className={`${inputClass} max-w-xs`} value={settings.digest_weekday} disabled={!isAdmin}
              onChange={(e) => patch({ digest_weekday: Number(e.target.value) })} aria-label={t("День недели")}>
              {WEEKDAYS.map((day) => <option key={day.id} value={day.id}>{t(day.title)}</option>)}
            </select>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[14px] font-semibold">{t("Дополнительные адреса")}</p>
          <p className="text-[13px] text-slate">{t("Например, общий ящик отдела кадров. До 5 адресов.")}</p>
          {settings.extra_emails.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {settings.extra_emails.map((address) => (
                <li key={address} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-[13px] text-brand">
                  <span className="truncate">{address}</span>
                  {isAdmin && (
                    <button type="button" aria-label={t("Удалить")} onClick={() => patch({ extra_emails: settings.extra_emails.filter((e) => e !== address) })}>
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isAdmin && settings.extra_emails.length < MAX_EXTRA && (
            <form onSubmit={addEmail} className="flex gap-2">
              <input type="email" inputMode="email" autoComplete="off" className={`${inputClass} min-w-0 flex-1`} placeholder="hr@company.kz"
                value={newEmail} onChange={(e) => setNewEmail(e.target.value)} maxLength={254} />
              <Button type="submit" variant="soft" disabled={!newEmail.trim()}><Plus size={16} />{t("Добавить")}</Button>
            </form>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[14px] font-semibold">{t("Получатели из команды")}</p>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {settings.members.map((member) => (
              <li key={member.user_id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px]">{member.email ?? "—"}{member.is_me && <span className="text-slate"> · {t("вы")}</span>}</p>
                  <p className="text-[12px] text-slate">{t(ORG_ROLES[member.role])}</p>
                </div>
                <span className={`shrink-0 text-[12px] font-semibold ${member.subscribed ? "text-emerald" : "text-slate"}`}>
                  {member.subscribed ? t("получает") : t("не получает")}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[12px] text-slate">{t("По умолчанию письма получают владелец и администраторы. Каждый участник может подписаться или отписаться сам.")}</p>
        </div>

        {error && <Notice tone="red">{error}</Notice>}
        {message && <Notice tone="brand">{message}</Notice>}

        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <Button disabled={!dirty || saving} onClick={() => void save()}>
              {saving && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}
            </Button>
          )}
          {isAdmin && (
            <Button variant="soft" disabled={testing} onClick={() => void sendTest()}>
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}{t("Отправить тестовое письмо")}
            </Button>
          )}
        </div>
        {!isAdmin && <p className="text-[12px] text-slate">{t("Настройки организации меняют владелец и администраторы.")}</p>}
      </Card>

      <Notice tone="brand">{t("Письма приходят с адреса уведомлений MigraHelp; проверьте папку Спам.")}</Notice>
    </div>
  );
}
