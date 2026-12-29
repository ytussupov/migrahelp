"use client";

import { AlertTriangle, Bell, BellRing, CalendarPlus, CheckCircle2, CircleDashed, ScanLine, ShieldCheck, Trash2, XOctagon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import { REMINDER_LEAD_DAYS, REMINDERS_KEY, VAULT_CHECKLIST, type DocumentReminder } from "@/data/tools";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { daysUntil, downloadICS, formatDate, fromInputDate, fromSwiftDate, newSwiftUUID, PremiumLockedCard, startOfDay, toSwiftDate, usePremiumLock, useSwiftArray } from "./shared";

/**
 * Web version of DocumentScanView: on iPhone the dates are read from a photo on the device; on the web the user enters
 * the expiry date. Reminders use the same synced key, so the iPhone schedules notifications for them; a calendar file
 * is offered as the web alternative.
 */
export function DocumentCheck() {
  const { t, lang, href } = useI18n();
  const { user } = useAuth();
  const premium = usePremiumLock();
  const [reminders, setReminders] = useSwiftArray<DocumentReminder>(REMINDERS_KEY);
  const [title, setTitle] = useState("");
  const [expiryInput, setExpiryInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [vaultNames, setVaultNames] = useState<string[] | null>(null);

  useEffect(() => { setTitle((current) => current || t("Паспорт")); }, [t]);
  useEffect(() => {
    if (!user) { setVaultNames(null); return; }
    supabase().from("documents").select("display_name,document_type").eq("owner_id", user.id)
      .then(({ data }) => setVaultNames((data ?? []).map((doc) => `${doc.display_name ?? ""} ${doc.document_type ?? ""}`.toLowerCase())));
  }, [user]);

  const expiry = fromInputDate(expiryInput);
  const reminderText = t("Скоро истекает срок документа");
  const exportReminders = (list: DocumentReminder[], filename: string) => downloadICS(filename, list.map((reminder) => ({
    uid: reminder.id, title: `${reminder.title}: ${formatDate(fromSwiftDate(reminder.expiry), lang)}`, date: fromSwiftDate(reminder.expiry),
    notes: reminderText, alarmDays: REMINDER_LEAD_DAYS,
  })), reminderText);

  const addReminder = () => {
    if (!expiry) return;
    if (premium.locked) { setNotice("Напоминания о сроках доступны в Premium."); return; }
    const name = title.trim() || t("Документ");
    setReminders([...reminders.filter((item) => item.title !== name), { id: newSwiftUUID(), title: name, expiry: toSwiftDate(startOfDay(expiry)) }]);
    setNotice("Напоминание сохранено. Уведомления за 30, 7 и 1 день придут в приложении MigraHelp на iPhone с тем же аккаунтом. На компьютере скачайте событие календаря (.ics).");
  };

  return (
    <>
      <div className="rounded-[24px] p-5 text-white" style={{ background: "linear-gradient(135deg, var(--brand), #0ea5e9)" }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/80">Premium</p>
        <h1 className="mt-1 text-2xl font-bold md:text-3xl">{t("Проверка документов")}</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-white/90">{t("Укажите дату окончания документа — покажем, сколько осталось, и напомним заранее.")}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <div className="space-y-4">
          {premium.locked ? <PremiumLockedCard feature="photoCheck" icon={ScanLine} /> : (
            <Card className="space-y-3">
              <p className="text-base font-bold">{t("Документ")}</p>
              <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("Название документа")} aria-label={t("Название документа")} className={inputClass} />
              <label className="block space-y-1 text-[13px] text-slate">{t("Действителен до")}
                <input type="date" value={expiryInput} onChange={(event) => { setExpiryInput(event.target.value); setNotice(null); }} className={inputClass + " text-ink"} />
              </label>
              {expiry && <ExpiryStatus expiry={expiry} />}
              {expiry && daysUntil(expiry) > 0 && (
                <>
                  <Button onClick={addReminder} className="w-full !bg-emerald"><BellRing size={17} />{t("Напомнить заранее")}</Button>
                  <p className="text-[12px] text-slate">{t("Напомним за 30, 7 и 1 день до окончания срока.")}</p>
                </>
              )}
              {notice && <div role="status"><Notice tone="brand">{t(notice)}</Notice></div>}
            </Card>
          )}
          <Card className="flex gap-2.5 text-[12px] text-slate">
            <ShieldCheck size={18} className="shrink-0 text-emerald" />
            <p>{t("Дата хранится в вашем аккаунте MigraHelp. Сверяйте её с документом.")}</p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="space-y-2.5">
            <p className="text-base font-bold">{t("Чего не хватает в сейфе")}</p>
            <ul className="space-y-2">
              {VAULT_CHECKLIST.map(([label, needles]) => {
                const present = !!vaultNames?.some((name) => needles.some((needle) => name.includes(needle)));
                return (
                  <li key={label} className="flex items-center gap-2.5 text-[14px]">
                    {present ? <CheckCircle2 size={18} className="text-emerald" /> : <CircleDashed size={18} className="text-slate" />}
                    <span className="min-w-0 flex-1">{t(label)}</span>
                    {!present && <Link href={href("/documents")} className="text-[12px] font-semibold text-amber hover:underline">{t("Добавьте")}</Link>}
                  </li>
                );
              })}
            </ul>
            <p className="text-[12px] text-slate">{t("Проверка по названиям файлов в сейфе. Нужный набор документов зависит от вашего статуса.")}</p>
            {!user && <Link href={href("/profile")} className="inline-block text-[13px] font-semibold text-brand">{t("Войдите, чтобы сверить документы из сейфа")}</Link>}
          </Card>

          {reminders.length > 0 && (
            <Card className="space-y-2">
              <p className="text-base font-bold">{t("Мои напоминания")}</p>
              <ul className="divide-y divide-line">
                {reminders.map((reminder) => (
                  <li key={reminder.id} className="flex items-center gap-3 py-2.5">
                    <Bell size={17} className="shrink-0 text-brand" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold">{reminder.title}</p>
                      <p className="text-[12px] text-slate">{formatDate(fromSwiftDate(reminder.expiry), lang)}</p>
                    </div>
                    <button type="button" onClick={() => exportReminders([reminder], "migrahelp-reminder.ics")} aria-label={t("Скачать событие календаря (.ics)")}
                      title={t("Скачать событие календаря (.ics)")} className="grid size-9 place-items-center rounded-full text-brand hover:bg-brand-soft"><CalendarPlus size={17} /></button>
                    <button type="button" onClick={() => setReminders(reminders.filter((item) => item.id !== reminder.id))} aria-label={t("Удалить напоминание")}
                      className="grid size-9 place-items-center rounded-full text-red-600 hover:bg-red-600/10"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function ExpiryStatus({ expiry }: { expiry: Date }) {
  const { t, lang } = useI18n();
  const days = daysUntil(expiry);
  const tone = days < 0 ? "#dc2626" : days <= 180 ? "var(--amber)" : "var(--emerald)";
  const Icon = days < 0 ? XOctagon : days <= 180 ? AlertTriangle : CheckCircle2;
  return (
    <div className="flex gap-3">
      <Icon size={22} className="shrink-0" style={{ color: tone }} />
      <div>
        <p className="text-[15px] font-semibold">{t("Действует до %@", formatDate(expiry, lang))}</p>
        {days < 0 ? <p className="text-[12px] font-semibold text-red-600">{t("Срок истёк")}</p>
          : days <= 180 ? <p className="text-[12px] text-amber">{t("Осталось дней: %lld. Для многих процедур документ должен действовать ещё несколько месяцев — уточните требования.", days)}</p>
          : <p className="text-[12px] text-slate">{t("Осталось дней: %lld", days)}</p>}
      </div>
    </div>
  );
}
