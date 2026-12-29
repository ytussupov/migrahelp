"use client";

import { useEffect, useState } from "react";
import { premiumSellable, useAppConfig } from "./appConfig";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

/**
 * Whether the account has an active Premium row in `subscriptions` (any provider: App Store, CloudPayments, Stripe).
 * Same rule as the server (reserve_ai_request, generate-letter) and iOS: status active/trialing and not yet ended.
 */
export async function fetchHasPremium(userID: string): Promise<boolean> {
  const { data, error } = await supabase().from("subscriptions").select("plan_id,current_period_end")
    .eq("owner_id", userID).in("status", ["active", "trialing"]);
  if (error) throw error;
  return (data ?? []).some((row) => row.plan_id === "premium" && (!row.current_period_end || Date.parse(row.current_period_end) > Date.now()));
}

/** The account's website (CloudPayments) subscription, if any. */
export type WebSubscription = {
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** Paid and not yet ended (also true for a cancelled subscription until its period ends). */
  isActive: boolean;
};

export async function fetchWebSubscription(userID: string): Promise<WebSubscription | null> {
  const { data, error } = await supabase().from("subscriptions")
    .select("status,current_period_end,cancel_at_period_end")
    .eq("owner_id", userID).eq("provider", "cloudpayments").maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const end = data.current_period_end ? new Date(data.current_period_end as string) : null;
  const status = data.status as string;
  return {
    status,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: !!data.cancel_at_period_end,
    isActive: ["active", "trialing"].includes(status) && (!end || end.getTime() > Date.now()),
  };
}

/** "2 990 ₸" in the interface language. */
export function formatPrice(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/**
 * The single premium-gating rule of the website (tools `usePremiumLock`, modules `usePremiumGate`): a feature is
 * locked only when Premium can be bought (app-config `web_purchases || app_store_purchases`, as generate-letter on
 * the server) and the signed-in account has no active premium subscription from any provider.
 */
export function usePremiumAccess(): { canPurchase: boolean; isPremium: boolean; isLocked: boolean; ready: boolean } {
  const { user, ready: authReady } = useAuth();
  const config = useAppConfig();
  const canPurchase = premiumSellable(config.features);
  const userID = user?.id ?? null;
  const [premium, setPremium] = useState<{ userID: string | null; value: boolean } | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!userID) { setPremium({ userID: null, value: false }); return; }
    let cancelled = false;
    fetchHasPremium(userID)
      .then((value) => { if (!cancelled) setPremium({ userID, value }); })
      .catch(() => { if (!cancelled) setPremium({ userID, value: false }); });
    return () => { cancelled = true; };
  }, [userID, authReady]);

  const isPremium = premium?.userID === userID && !!premium?.value;
  const ready = config.isLoaded && authReady && premium?.userID === userID;
  // Never shows a lock before the account's subscriptions are known (no flash for Premium users).
  return { canPurchase, isPremium, isLocked: ready && canPurchase && !isPremium, ready };
}
