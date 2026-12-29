"use client";

import { Gift, Loader2, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { fetchTrialStatus, PREMIUM_CHANGED_EVENT, startTrial, type TrialStatus } from "@/lib/growth";

const TRIAL_PARAM = "trial";

/** Trial eligibility of the signed-in account (null while loading or signed out); refreshes after premium changes. */
export function useTrialStatus(): { status: TrialStatus | null; reload: () => void } {
  const { user } = useAuth();
  const userID = user?.id ?? null;
  const [state, setState] = useState<{ userID: string; status: TrialStatus } | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    window.addEventListener(PREMIUM_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PREMIUM_CHANGED_EVENT, reload);
  }, [reload]);

  useEffect(() => {
    if (!userID) return;
    let cancelled = false;
    fetchTrialStatus()
      .then((status) => { if (!cancelled) setState({ userID, status }); })
      .catch(() => { /* RPC unavailable: no trial offer */ });
    return () => { cancelled = true; };
  }, [userID, tick]);

  return { status: state && state.userID === userID ? state.status : null, reload };
}

export function formatTrialDate(date: Date, lang: keyof typeof HTML_LANG) {
  return date.toLocaleDateString(HTML_LANG[lang], { day: "numeric", month: "long" });
}

/**
 * "Try 7 days free" (no card) on the Premium page: signed-out visitors go to sign-up and come back with
 * `?trial=1`, which starts the trial automatically once; an active trial shows its end date.
 */
/** The free 7-day trial is switched off (server refuses it too); flip to re-enable the offer UI. */
export const TRIAL_OFFER_ENABLED = false;

export function PremiumTrialOffer() {
  if (!TRIAL_OFFER_ENABLED) return null;
  return <PremiumTrialOfferInner />;
}

function PremiumTrialOfferInner() {
  const { t, href, lang } = useI18n();
  const { user, ready } = useAuth();
  const { status } = useTrialStatus();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [started, setStarted] = useState<Date | null>(null);
  const autoStarted = useRef(false);

  const start = useCallback(async () => {
    setBusy(true); setMessage(null);
    try {
      const result = await startTrial();
      if (result.ok) setStarted(result.trialEnd); else setMessage(result.reason);
    } catch {
      setMessage("Не удалось включить пробный период. Попробуйте позже.");
    } finally { setBusy(false); }
  }, []);

  // Returning from sign-up via ?trial=1: start the trial the visitor already asked for.
  useEffect(() => {
    if (!status?.eligible || autoStarted.current) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(TRIAL_PARAM) !== "1") return;
    autoStarted.current = true;
    url.searchParams.delete(TRIAL_PARAM);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    void start();
  }, [status, start]);

  const trialEnd = started ?? status?.trialEnd ?? null;
  if (trialEnd) {
    return (
      <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-emerald/10 p-4 text-[14px] font-semibold text-emerald">
        <Timer size={18} className="shrink-0" />{t("Пробный период до %@", formatTrialDate(trialEnd, lang))}
      </div>
    );
  }

  const button = "flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-brand-soft px-4 text-[16px] font-bold text-brand transition hover:opacity-90 disabled:opacity-60";
  if (ready && !user) {
    const next = `${href("/premium")}?${TRIAL_PARAM}=1`;
    return (
      <div className="space-y-1.5">
        <Link href={`${href("/login")}?mode=signup&next=${encodeURIComponent(next)}`} className={button}>
          <Gift size={18} />{t("Попробовать 7 дней бесплатно")}
        </Link>
        <p className="text-center text-[12px] text-slate">{t("Без карты. После 7 дней ничего не спишется — Premium просто выключится.")}</p>
      </div>
    );
  }
  if (!status?.eligible) return message ? <p role="alert" className="text-center text-[13px] text-slate">{t(message)}</p> : null;

  return (
    <div className="space-y-1.5">
      <button type="button" onClick={start} disabled={busy} className={button}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Gift size={18} />}{t("Попробовать 7 дней бесплатно")}
      </button>
      <p className="text-center text-[12px] text-slate">{t("Без карты. После 7 дней ничего не спишется — Premium просто выключится.")}</p>
      {message && <p role="alert" className="text-center text-[13px] text-red-600">{t(message)}</p>}
    </div>
  );
}

/** Compact secondary link for Premium locks elsewhere: shown to signed-out visitors and eligible accounts. */
export function TrialLink() {
  if (!TRIAL_OFFER_ENABLED) return null;
  return <TrialLinkInner />;
}

function TrialLinkInner() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const { status } = useTrialStatus();
  if (!ready || (user && !status?.eligible)) return null;
  return (
    <Link href={`${href("/premium")}?${TRIAL_PARAM}=1`} className="inline-flex items-center justify-center gap-1.5 text-[14px] font-semibold text-brand">
      <Gift size={15} />{t("или попробуйте 7 дней бесплатно")}
    </Link>
  );
}
