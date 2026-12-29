"use client";

import { Check, CheckCircle2, Clock, Copy, CreditCard, ExternalLink, Loader2 } from "lucide-react";
import { track } from "@vercel/analytics";
import { useCallback, useEffect, useState } from "react";
import { inputClass } from "@/components/ui";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import type { ManualPayment } from "@/lib/appConfig";
import { useAuth } from "@/lib/auth";
import { PREMIUM_CHANGED_EVENT } from "@/lib/growth";
import {
  claimManualPayment, createManualPayment, fetchLatestManualPayment, fetchManualPremiumUntil, formatCardNumber,
  type ManualPaymentRow,
} from "@/lib/manualPayments";
import { formatPrice } from "@/lib/premium";

const KASPI_TRANSFERS_URL = "https://kaspi.kz/transfers";
const CLAIMED_POLL_MS = 30_000;
/** A rejected payment is mentioned on the Premium page for a week. */
const REJECTED_NOTICE_MS = 7 * 24 * 3600 * 1000;

function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: the value is visible and selectable */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={`${t("Скопировать")}: ${label}`}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-soft px-3 text-[13px] font-semibold text-brand">
      {copied ? <Check size={15} /> : <Copy size={15} />}{copied ? t("Скопировано") : t("Скопировать")}
    </button>
  );
}

function Field({ label, value, copy, mono }: { label: string; value: string; copy?: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3">
      <div className="min-w-0">
        <p className="text-[12px] text-slate">{label}</p>
        <p className={`select-all break-words text-[17px] font-bold ${mono ? "font-mono tracking-wide" : ""}`}>{value}</p>
      </div>
      {copy !== undefined && <CopyButton value={copy} label={label} />}
    </div>
  );
}

/**
 * Premium by manual transfer to the owner's Kaspi card (or phone): creates/reuses a payment code, shows the
 * transfer details and "I paid"; the owner confirms on /admin/payments. `extend` = the account already has
 * paid Premium: show "Premium active" (with the end date and another 30 days only when it was paid by transfer).
 */
export function ManualKaspiPayment({ details, primary, extend = false }: { details: ManualPayment; primary: boolean; extend?: boolean }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const userID = user?.id ?? null;
  const locale = HTML_LANG[lang];
  const [payment, setPayment] = useState<ManualPaymentRow | null>(null);
  const [until, setUntil] = useState<Date | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payerName, setPayerName] = useState("");

  const load = useCallback(async () => {
    if (!userID) return;
    const [latest, end] = await Promise.all([
      fetchLatestManualPayment(userID).catch(() => null),
      fetchManualPremiumUntil(userID).catch(() => null),
    ]);
    setPayment(latest);
    setUntil(end);
    setLoaded(true);
    return latest;
  }, [userID]);

  useEffect(() => { void load(); }, [load]);

  const claimed = payment?.status === "pending" && !!payment.paidClaimedAt;
  // While the owner checks the transfer, refresh so the confirmation shows up without a reload.
  useEffect(() => {
    if (!claimed) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void load().then((latest) => {
        if (latest?.status === "confirmed") window.dispatchEvent(new Event(PREMIUM_CHANGED_EVENT));
      });
    }, CLAIMED_POLL_MS);
    return () => clearInterval(timer);
  }, [claimed, load]);

  async function start() {
    setBusy(true); setError(null);
    try {
      const result = await createManualPayment();
      if (!result.ok) { setError(result.reason); return; }
      setPayment(result.payment);
      track("manual_payment_created");
    } finally { setBusy(false); }
  }

  async function claim() {
    if (!payment) return;
    setBusy(true); setError(null);
    try {
      const result = await claimManualPayment(payment.id, payerName);
      if (!result.ok) { setError(result.reason); return; }
      setPayment(result.payment);
      track("manual_payment_claimed");
    } finally { setBusy(false); }
  }

  const genericActive = (
    <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-emerald/10 p-4 text-[15px] font-semibold text-emerald">
      <CheckCircle2 size={19} className="shrink-0" />{t("Premium активен")}
    </div>
  );
  if (!userID || !loaded) {
    return extend ? genericActive : <div className="flex h-12 items-center justify-center"><Loader2 className="animate-spin text-slate" size={18} /></div>;
  }

  const dateLabel = (value: Date) => value.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  const activeLine = until && (
    <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-emerald/10 p-4 text-[15px] font-semibold text-emerald">
      <CheckCircle2 size={19} className="shrink-0" />{t("Premium активен до %@", dateLabel(until))}
    </div>
  );

  // Paid by App Store / card: nothing to extend here.
  if (extend && !until && payment?.status !== "pending") return genericActive;

  if (claimed && payment) {
    return (
      <div className="space-y-2.5">
        {activeLine}
        <div role="status" className="space-y-1.5 rounded-2xl bg-card p-4">
          <p className="flex items-center gap-2 text-[15px] font-bold"><Clock size={17} className="shrink-0 text-brand" />{t("Проверяем оплату — обычно до нескольких часов")}</p>
          <p className="text-[13px] text-slate">{t("Код платежа: %@. Premium включится автоматически, как только мы найдём перевод.", payment.code)}</p>
        </div>
      </div>
    );
  }

  const open = payment?.status === "pending" ? payment : null;
  if (!open) {
    const rejected = payment?.status === "rejected" && payment.decidedAt && Date.now() - payment.decidedAt.getTime() < REJECTED_NOTICE_MS;
    const buttonClass = primary && !extend
      ? "flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-[17px] font-bold text-white transition disabled:opacity-60"
      : "flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-brand-soft px-4 text-[16px] font-bold text-brand transition hover:opacity-90 disabled:opacity-60";
    return (
      <div className="space-y-2.5">
        {activeLine}
        {rejected && (
          <p role="alert" className="rounded-2xl bg-red-600/10 p-3.5 text-[13px] text-red-600">
            {t("Платёж %@ не подтверждён: перевод с этим кодом не найден. Если вы перевели деньги, напишите в поддержку.", payment!.code)}
          </p>
        )}
        <button type="button" onClick={start} disabled={busy} className={buttonClass}>
          {busy ? <Loader2 className="animate-spin" /> : <><CreditCard size={18} />{extend ? t("Продлить на 30 дней переводом Kaspi") : t("Оплатить переводом Kaspi")}</>}
        </button>
        {!extend && <p className="text-center text-[12px] text-slate">{t("%@ за 30 дней, без автопродления.", formatPrice(details.amount, details.currency, locale))}</p>}
        {error && <p role="alert" className="text-center text-[13px] text-red-600">{t(error)}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {activeLine}
      <section className="space-y-2.5 rounded-2xl border border-line bg-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[16px] font-bold">{t("Перевод на Kaspi")}</h2>
          <p className="text-[22px] font-bold">{formatPrice(open.amountKZT, "KZT", locale)}</p>
        </div>
        {details.kaspiCard && <Field label={t("Номер карты Kaspi")} value={formatCardNumber(details.kaspiCard)} copy={details.kaspiCard} mono />}
        {details.kaspiPhone && <Field label={details.kaspiCard ? t("Или по номеру телефона Kaspi") : t("Номер телефона Kaspi")} value={details.kaspiPhone} copy={details.kaspiPhone.replace(/[^\d+]/g, "")} />}
        {details.recipient && <Field label={t("Получатель")} value={details.recipient} />}
        <Field label={t("Код платежа")} value={open.code} copy={open.code} mono />
        <p className="rounded-xl bg-amber/10 p-3 text-[13px] font-semibold">{t("Укажите код в комментарии к переводу")}</p>
        <p className="text-[13px] text-slate">
          {details.kaspiCard
            ? t("Kaspi → Переводы → На карту другого банка/Kaspi → вставьте номер карты → в комментарии укажите код")
            : t("Kaspi → Переводы → По номеру телефона → в комментарии укажите код")}
        </p>
        <a href={KASPI_TRANSFERS_URL} target="_blank" rel="noopener noreferrer"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-soft text-[15px] font-semibold text-brand">
          <ExternalLink size={16} />{t("Открыть Kaspi")}
        </a>
        <label className="block space-y-1">
          <span className="text-[12px] text-slate">{t("Имя отправителя в Kaspi (необязательно)")}</span>
          <input className={inputClass} value={payerName} maxLength={80} autoComplete="name"
            onChange={(event) => setPayerName(event.target.value)} placeholder={t("Например, Айгерим С.")} />
        </label>
        <button type="button" onClick={claim} disabled={busy}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[16px] font-bold text-white transition disabled:opacity-60">
          {busy ? <Loader2 className="animate-spin" /> : <><Check size={18} />{t("Я оплатил")}</>}
        </button>
        {error && <p role="alert" className="text-center text-[13px] text-red-600">{t(error)}</p>}
        <p className="text-[12px] text-slate">{t("Premium включится после проверки перевода — обычно до нескольких часов. Автопродления нет: через 30 дней можно оплатить снова. Подписки, оформленные в приложении для iPhone, это не затрагивает.")}</p>
      </section>
    </div>
  );
}
