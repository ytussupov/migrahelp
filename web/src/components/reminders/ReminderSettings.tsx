"use client";

import { track } from "@vercel/analytics";
import { Bell, BellOff, CalendarDays, CheckCircle2, FileClock, Mail, Send, Smartphone } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { callFunction, supabase } from "@/lib/supabase";

const LEAD_OPTIONS = [30, 14, 7, 3, 1, 0];
const DEFAULT_LEADS = [7, 3, 1];
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Prefs = { email_enabled: boolean; push_enabled: boolean; lead_days: number[] };
type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(value: string) {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

function isIOSBrowserTab() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

const timeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };

export function ReminderSettings() {
  const { t, lang, href } = useI18n();
  const { user, ready } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>({ email_enabled: true, push_enabled: false, lead_days: DEFAULT_LEADS });
  const [loaded, setLoaded] = useState(false);
  const [pushState, setPushState] = useState<PushState>("off");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "brand" | "red" | "amber"; text: string } | null>(null);
  const [unsubscribed, setUnsubscribed] = useState(false);

  // One-click unsubscribe from the email footer works without signing in (signed token).
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("unsubscribe");
    if (!token) return;
    callFunction<{ unsubscribed: boolean }>("send-reminders", { action: "unsubscribe", token })
      .then(() => { setUnsubscribed(true); setPrefs((current) => ({ ...current, email_enabled: false })); track("reminders_unsubscribed"); })
      .catch(() => setMessage({ tone: "red", text: "Ссылка для отписки недействительна. Войдите и отключите письма в настройках." }));
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const detectPush = useCallback(async (): Promise<PushState> => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      return isIOSBrowserTab() ? "needs-install" : "unsupported";
    }
    if (Notification.permission === "denied") return "denied";
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    return subscription ? "on" : "off";
  }, []);

  useEffect(() => {
    void detectPush().then(setPushState).catch(() => setPushState("unsupported"));
  }, [detectPush]);

  useEffect(() => {
    if (!user) { setLoaded(false); return; }
    supabase().from("notification_prefs").select("email_enabled,push_enabled,lead_days").eq("owner_id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data) setPrefs({ email_enabled: data.email_enabled, push_enabled: data.push_enabled, lead_days: data.lead_days?.length ? data.lead_days : DEFAULT_LEADS });
        setLoaded(true);
      });
  }, [user]);

  const save = async (next: Partial<Prefs>) => {
    if (!user) return false;
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    const { error } = await supabase().from("notification_prefs").upsert({
      owner_id: user.id, ...merged, locale: lang, timezone: timeZone(), updated_at: new Date().toISOString(),
    }, { onConflict: "owner_id" });
    if (error) { setMessage({ tone: "red", text: "Не удалось сохранить настройки. Попробуйте ещё раз." }); return false; }
    return true;
  };

  const enablePush = async () => {
    if (!user) return;
    if (!VAPID_PUBLIC_KEY) { setMessage({ tone: "amber", text: "Push-уведомления пока не настроены на сайте." }); return; }
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setPushState(permission === "denied" ? "denied" : "off"); return; }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
      const keys = subscription.toJSON().keys ?? {};
      const { error } = await supabase().rpc("register_push_subscription", {
        p_endpoint: subscription.endpoint, p_p256dh: keys.p256dh ?? "", p_auth: keys.auth ?? "", p_user_agent: navigator.userAgent.slice(0, 300),
      });
      if (error) throw error;
      await save({ push_enabled: true });
      setPushState("on");
      setMessage({ tone: "brand", text: "Push-уведомления включены на этом устройстве." });
      track("reminders_push_enabled");
    } catch {
      setMessage({ tone: "red", text: "Не удалось включить push-уведомления. Проверьте разрешения браузера и попробуйте ещё раз." });
    } finally {
      setBusy(false);
    }
  };

  const disablePush = async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await supabase().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
        await subscription.unsubscribe();
      }
      const { count } = await supabase().from("push_subscriptions").select("id", { count: "exact", head: true });
      if (!count) await save({ push_enabled: false });
      setPushState("off");
    } finally {
      setBusy(false);
    }
  };

  const toggleLead = (day: number) => {
    const next = prefs.lead_days.includes(day) ? prefs.lead_days.filter((item) => item !== day) : [...prefs.lead_days, day];
    if (!next.length) return;
    void save({ lead_days: next.sort((a, b) => b - a) });
  };

  const sendTest = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await callFunction<{ email: boolean; push: number }>("send-reminders", { action: "test" });
      setMessage(result.email || result.push
        ? { tone: "brand", text: "Тестовое напоминание отправлено. Проверьте почту и уведомления." }
        : { tone: "amber", text: "Нечего отправить: включите письма или push-уведомления." });
    } catch (error) {
      setMessage({ tone: "red", text: error instanceof Error ? error.message : "Не удалось отправить тест." });
    } finally {
      setBusy(false);
    }
  };

  const leadLabel = (day: number) => (day === 0 ? t("В день срока") : t("За %lld дн.", day));
  const email = user?.email && !user.email.endsWith(".invalid") ? user.email : null;
  const toggleClass = "size-5 shrink-0 accent-[var(--brand)]";

  return (
    <>
      <PageHeader eyebrow={t("Сроки и напоминания")} title={t("Напоминания о сроках")}
        subtitle={t("Получайте напоминания о сроках регистрации, визы и документов на email и телефон — даже когда сайт и приложение закрыты.")} />

      {unsubscribed && <Notice tone="brand">{t("Вы отписались от email-напоминаний. Включить их снова можно на этой странице.")}</Notice>}
      {message && <Notice tone={message.tone}>{t(message.text)}</Notice>}

      {!ready ? null : !user ? (
        <Card className="space-y-3">
          <p className="text-[15px] font-semibold">{t("Войдите, чтобы получать напоминания")}</p>
          <p className="text-[13px] text-slate">{t("Напоминания строятся по срокам из календаря легализации и проверки документов, сохранённым в вашем аккаунте на iPhone или на сайте.")}</p>
          <Link href={`${href("/login")}?next=${encodeURIComponent(href("/reminders"))}`} className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">{t("Войти")}</Link>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4">
            <SectionTitle>{t("Каналы")}</SectionTitle>
            <Card className="space-y-4">
              <label className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 gap-3">
                  <Mail size={20} className="mt-0.5 shrink-0 text-brand" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">{t("Email")}</span>
                    <span className="block break-all text-[13px] text-slate">{email ?? t("В аккаунте нет email — письма отправить некуда.")}</span>
                  </span>
                </span>
                <input type="checkbox" className={toggleClass} disabled={!loaded || !email} checked={prefs.email_enabled && !!email}
                  onChange={(event) => void save({ email_enabled: event.target.checked })} />
              </label>

              <div className="flex items-start justify-between gap-3 border-t border-line pt-4">
                <span className="flex min-w-0 gap-3">
                  <Smartphone size={20} className="mt-0.5 shrink-0 text-brand" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">{t("Push-уведомления в браузере")}</span>
                    <span className="block text-[13px] text-slate">
                      {pushState === "on" ? t("Включены на этом устройстве.")
                        : pushState === "denied" ? t("Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и обновите страницу.")
                        : pushState === "needs-install" ? t("На iPhone добавьте сайт на экран «Домой» (Поделиться → На экран «Домой»), откройте его оттуда и включите уведомления.")
                        : pushState === "unsupported" ? t("Этот браузер не поддерживает push-уведомления.")
                        : t("Придут на это устройство, даже если вкладка закрыта.")}
                    </span>
                  </span>
                </span>
                {pushState === "on" ? (
                  <button type="button" disabled={busy} onClick={() => void disablePush()} className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-red-600 disabled:opacity-40"><BellOff size={15} />{t("Выключить")}</button>
                ) : pushState === "off" ? (
                  <button type="button" disabled={busy || !loaded} onClick={() => void enablePush()} className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand disabled:opacity-40"><Bell size={15} />{t("Включить")}</button>
                ) : null}
              </div>
            </Card>

            <SectionTitle>{t("Когда напоминать")}</SectionTitle>
            <Card className="space-y-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("Когда напоминать")}>
                {LEAD_OPTIONS.map((day) => {
                  const active = prefs.lead_days.includes(day);
                  return (
                    <button key={day} type="button" aria-pressed={active} disabled={!loaded} onClick={() => toggleLead(day)}
                      className={`flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition disabled:opacity-40 ${active ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}>
                      {active && <CheckCircle2 size={14} />}{leadLabel(day)}
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] text-slate">{t("Напоминания отправляются раз в день, около 08:00 по времени Казахстана. Если срок добавлен поздно, придёт одно напоминание о ближайшем этапе.")}</p>
            </Card>

            <Button variant="soft" disabled={busy || !loaded} onClick={() => void sendTest()} className="w-full"><Send size={17} />{t("Отправить тестовое напоминание")}</Button>
          </div>

          <div className="space-y-4">
            <SectionTitle>{t("О чём напоминаем")}</SectionTitle>
            <Link href={href("/calendar")} className="flex items-center gap-3 rounded-2xl bg-card p-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
              <CalendarDays size={20} className="shrink-0 text-brand" />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold">{t("Календарь легализации")}</span>
                <span className="block text-[13px] text-slate">{t("Уведомление о прибытии, регистрация, окончание визы и статуса")}</span>
              </span>
            </Link>
            <Link href={href("/scan")} className="flex items-center gap-3 rounded-2xl bg-card p-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
              <FileClock size={20} className="shrink-0 text-brand" />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold">{t("Проверка документов")}</span>
                <span className="block text-[13px] text-slate">{t("Сроки действия паспорта, ВНЖ и других документов")}</span>
              </span>
            </Link>
            <Notice>{t("Сроки синхронизируются с аккаунтом, когда вы вошли на iPhone или на сайте. Выполненные сроки не напоминаются. MigraHelp не подаёт документы за вас — проверяйте даты в официальных источниках.")}</Notice>
          </div>
        </div>
      )}
    </>
  );
}
