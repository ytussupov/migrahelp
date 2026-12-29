"use client";

import { CheckCircle2, Crown, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { track } from "@vercel/analytics";
import { useEffect, useRef, useState } from "react";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useAppConfig } from "@/lib/appConfig";
import { useAuth } from "@/lib/auth";
import { PremiumTrialOffer } from "@/components/growth/PremiumTrial";
import { fetchPremiumBreakdown, PREMIUM_CHANGED_EVENT } from "@/lib/growth";
import { payMonthlySubscription } from "@/lib/cloudPayments";
import { formatPrice } from "@/lib/premium";
import { callFunction } from "@/lib/supabase";
import { friendlyError } from "./api";
import { ManualKaspiPayment } from "./ManualKaspiPayment";

/** Paid plan only: the free trial / referral weeks still let the visitor buy the subscription. */
const fetchPaidPlan = (userID: string) => fetchPremiumBreakdown(userID).then((value) => value.paidPlan ?? "free");

const STRIPE_PRICE_LABEL = process.env.NEXT_PUBLIC_PREMIUM_PRICE_LABEL ?? "";
const POLL_INTERVAL = 2000;
const POLL_LIMIT = 30;

/** Monthly price label: the CloudPayments price from app-config, else the Stripe label from the build env. */
export function usePremiumPriceLabel(): string {
  const { lang } = useI18n();
  const { features, webPremium, manualPayment } = useAppConfig();
  if (features.webPurchases && webPremium) return formatPrice(webPremium.amount, webPremium.currency, HTML_LANG[lang]);
  if (!features.webPurchases && !features.stripeCheckout && features.manualPayments && manualPayment) {
    return formatPrice(manualPayment.amount, manualPayment.currency, HTML_LANG[lang]);
  }
  return features.webPurchases ? "" : STRIPE_PRICE_LABEL;
}

/**
 * Website Premium purchase. CloudPayments (widget, monthly recurrent) when app-config `web_purchases` is on;
 * Stripe Checkout (Edge Function `create-checkout`) only when Stripe is configured and CloudPayments is not.
 * Manual Kaspi transfer (app-config `manual_payment`, confirmed by the owner) is shown alongside, or as the
 * primary option when neither card processor is configured.
 */
export function PremiumPurchase() {
  const { t, href, lang } = useI18n();
  const router = useRouter();
  const { user, ready } = useAuth();
  const config = useAppConfig();
  const priceLabel = usePremiumPriceLabel();
  const [plan, setPlan] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const cloudPayments = config.features.webPurchases && config.webPremium ? config.webPremium : null;
  const stripe = !cloudPayments && config.features.stripeCheckout;
  const manual = config.features.manualPayments && config.manualPayment ? config.manualPayment : null;
  const cardAvailable = !!cloudPayments || stripe;
  const available = cardAvailable || !!manual;
  const [planTick, setPlanTick] = useState(0);

  useEffect(() => {
    const reload = () => setPlanTick((value) => value + 1);
    window.addEventListener(PREMIUM_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PREMIUM_CHANGED_EVENT, reload);
  }, []);

  useEffect(() => {
    if (!user) { setPlan(null); return; }
    fetchPaidPlan(user.id).then(setPlan).catch(() => setPlan("free"));
  }, [user, planTick]);

  async function buyWithStripe() {
    const { url } = await callFunction<{ url: string }>("create-checkout", { plan_id: "premium" });
    window.location.assign(url);
  }

  async function buyWithCloudPayments() {
    if (!cloudPayments || !user) return;
    const result = await payMonthlySubscription({
      publicID: cloudPayments.publicID, amount: cloudPayments.amount, currency: cloudPayments.currency,
      userID: user.id, email: user.email, description: "MigraHelp Premium", lang,
    });
    if (result.outcome === "cancelled") { setError("Оплата отменена. Деньги не списаны."); return; }
    if (result.outcome === "failed") { setError("Оплата не прошла. Проверьте данные карты или попробуйте другую карту."); return; }
    // The card is charged; Premium appears once the Pay notification reaches the server (usually a few seconds).
    setConfirming(true);
    for (let attempt = 0; attempt < POLL_LIMIT && mounted.current; attempt++) {
      const current = await fetchPaidPlan(user.id).catch(() => "free");
      if (current !== "free") break;
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    }
    if (mounted.current) router.push(`${href("/profile")}?billing=success`);
  }

  async function buy() {
    setBusy(true); setError(null);
    track("premium_checkout_open", { provider: cloudPayments ? "cloudpayments" : "stripe" });
    try {
      if (cloudPayments) await buyWithCloudPayments();
      else await buyWithStripe();
    } catch (caught) {
      const message = friendlyError(caught);
      setError(message.includes("not available") || message.includes("widget unavailable")
        ? "Premium сейчас недоступен. Попробуйте позже." : message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  if (plan && plan !== "free") {
    if (manual) return <ManualKaspiPayment details={manual} primary={false} extend />;
    return (
      <div className="flex items-center gap-2.5 rounded-2xl bg-emerald/10 p-4 text-[15px] font-semibold text-emerald">
        <CheckCircle2 size={19} />{t("Premium активен")}
      </div>
    );
  }

  if (confirming) {
    return (
      <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-card p-4 text-[14px] font-semibold">
        <Loader2 size={18} className="animate-spin text-brand" />{t("Оплата прошла. Активируем Premium…")}
      </div>
    );
  }

  if (config.isLoaded && !available) {
    return <p className="rounded-2xl bg-card p-4 text-center text-[13px] text-slate">{t("Оплата на сайте скоро будет доступна. Premium можно оформить в приложении MigraHelp для iPhone.")}</p>;
  }

  const label = (
    <>
      <span className="flex items-center gap-2 text-[17px] font-bold"><Crown size={17} />{t("Оформить Premium")}</span>
      {priceLabel && <span className="text-[13px] opacity-90">{t("%@ в месяц", priceLabel)}</span>}
    </>
  );

  return (
    <div className="space-y-2.5">
      <PremiumTrialOffer />
      {ready && !user ? (
        <>
          <Link href={`${href("/login")}?mode=signup&next=${encodeURIComponent(href("/premium"))}`}
            className="flex h-[58px] w-full flex-col items-center justify-center rounded-2xl bg-brand text-white">
            {label}
          </Link>
          <p className="text-center text-[12px] text-slate">{t("Чтобы подписка была привязана к вашим данным, сначала войдите или создайте аккаунт.")}</p>
        </>
      ) : !cardAvailable && manual ? (
        <ManualKaspiPayment details={manual} primary />
      ) : (
        <>
        <button type="button" onClick={buy} disabled={busy || !ready || !available}
          className="flex h-[58px] w-full flex-col items-center justify-center rounded-2xl bg-brand text-white transition disabled:opacity-60">
          {busy ? <Loader2 className="animate-spin" /> : label}
        </button>
        {manual && user && <ManualKaspiPayment details={manual} primary={false} />}
        </>
      )}
      {error && <p role="alert" className="text-center text-[13px] text-red-600">{t(error)}</p>}
    </div>
  );
}

/** Billing disclosure under the purchase button, matching the provider actually used on the website. */
export function PremiumBillingNote() {
  const { t } = useI18n();
  const { features, webPremium, manualPayment } = useAppConfig();
  const manualNote = features.manualPayments && manualPayment
    ? <p>{t("Оплата переводом Kaspi подтверждается вручную и даёт Premium на 30 дней без автопродления.")}</p>
    : null;
  if (features.webPurchases && webPremium) {
    return (
      <>
        <p>{t("Платежи обрабатывает CloudPayments. Данные карты не хранятся в MigraHelp.")}</p>
        <p>{t("Подписка продлевается автоматически каждый месяц. Отменить её можно в профиле — Premium останется до конца оплаченного периода. При удалении аккаунта веб-подписка отменяется.")}</p>
        {manualNote}
      </>
    );
  }
  if (features.stripeCheckout) {
    return <>
      <p>{t("На сайте Premium оплачивается картой через Stripe. Подписка продлевается автоматически каждый месяц; при удалении аккаунта веб-подписка отменяется.")}</p>
      {manualNote}
    </>;
  }
  return manualNote;
}
