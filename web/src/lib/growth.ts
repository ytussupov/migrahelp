"use client";

import type { User } from "@supabase/supabase-js";
import { track } from "@vercel/analytics";
import { postNotice } from "@/components/account/notice";
import { attributionSource, clearPendingReferral, pendingReferral } from "./attribution";
import { SITE_URL } from "./site";
import { supabase } from "./supabase";

/** Free 7-day trial and referral program (RPCs from migration 202612070001_trial_referrals.sql). */

export const PREMIUM_CHANGED_EVENT = "migrahelp:premium-changed";

export type TrialStatus = { eligible: boolean; used: boolean; trialEnd: Date | null; premium: boolean };

export async function fetchTrialStatus(): Promise<TrialStatus> {
  const { data, error } = await supabase().rpc("premium_trial_status");
  if (error) throw error;
  const row = (data ?? {}) as { eligible?: boolean; used?: boolean; trial_end?: string | null; premium?: boolean };
  return { eligible: !!row.eligible, used: !!row.used, trialEnd: row.trial_end ? new Date(row.trial_end) : null, premium: !!row.premium };
}

/** Starts the trial; returns its end, or a translation key explaining why it could not start. */
export async function startTrial(): Promise<{ ok: true; trialEnd: Date } | { ok: false; reason: string }> {
  const { data, error } = await supabase().rpc("start_premium_trial");
  if (error) throw error;
  const row = (data ?? {}) as { ok?: boolean; reason?: string; trial_end?: string };
  if (!row.ok || !row.trial_end) {
    const reason = row.reason === "already_premium" ? "Premium уже активен."
      : row.reason === "already_used" ? "Пробный период уже был использован в этом аккаунте." : "Не удалось включить пробный период. Попробуйте позже.";
    return { ok: false, reason };
  }
  track("trial_started", { source: attributionSource() });
  window.dispatchEvent(new Event(PREMIUM_CHANGED_EVENT));
  return { ok: true, trialEnd: new Date(row.trial_end) };
}

/** Paid Premium (any provider except the free trial / referral weeks) and the end of free Premium time, if any. */
export async function fetchPremiumBreakdown(userID: string): Promise<{ paidPlan: string | null; freeUntil: Date | null; trial: boolean }> {
  const { data, error } = await supabase().from("subscriptions").select("plan_id,provider,status,current_period_end")
    .eq("owner_id", userID).in("status", ["active", "trialing"]);
  if (error) throw error;
  const now = Date.now();
  let paidPlan: string | null = null;
  let freeUntil: Date | null = null;
  let trial = false;
  for (const row of data ?? []) {
    const end = row.current_period_end ? Date.parse(row.current_period_end as string) : null;
    if (end !== null && end <= now) continue;
    if (row.provider === "trial" || row.provider === "referral") {
      if (end !== null && (!freeUntil || end > freeUntil.getTime())) freeUntil = new Date(end);
      if (row.provider === "trial") trial = true;
    } else if (row.plan_id !== "free") {
      paidPlan = row.plan_id as string;
    }
  }
  return { paidPlan, freeUntil, trial };
}

export async function fetchMyReferralCode(): Promise<string> {
  const { data, error } = await supabase().rpc("my_referral_code");
  if (error) throw error;
  return data as string;
}

export async function fetchReferralStats(): Promise<{ invited: number; daysEarned: number; maxDays: number }> {
  const { data, error } = await supabase().rpc("my_referral_stats");
  if (error) throw error;
  const row = (data ?? {}) as { invited?: number; days_earned?: number; max_days?: number };
  return { invited: Number(row.invited ?? 0), daysEarned: Number(row.days_earned ?? 0), maxDays: Number(row.max_days ?? 364) };
}

export const referralLink = (code: string) => `${SITE_URL}/r/${code}`;

/** Accounts created this recently count as new (signup), older ones as a login. */
const NEW_ACCOUNT_MS = 15 * 60_000;
const TRACKED_KEY = "migrahelp.signup.tracked";

function markSignupTracked(userID: string): boolean {
  try {
    const list = (localStorage.getItem(TRACKED_KEY) ?? "").split(",").filter(Boolean);
    if (list.includes(userID)) return false;
    localStorage.setItem(TRACKED_KEY, [...list.slice(-9), userID].join(","));
  } catch { /* storage blocked: still track once now */ }
  return true;
}

/** Email signup: the account was just created (a confirmation email may still be pending). */
export function trackSignup(userID: string | undefined, method: string) {
  if (userID && !markSignupTracked(userID)) return;
  track("signup", { method, source: attributionSource() });
}

/** After a session appears: "signup" for a freshly created account (once per account), otherwise "login". */
export function trackAuth(user: User | null | undefined, method: string) {
  if (!user) return;
  const created = Date.parse(user.created_at ?? "");
  if (Number.isFinite(created) && Date.now() - created < NEW_ACCOUNT_MS && markSignupTracked(user.id)) {
    track("signup", { method, source: attributionSource() });
  } else {
    track("login", { method });
  }
}

let redeeming = false;

/**
 * Redeems an invite code saved from /r/<code> or `?ref=` once a session exists. Only new accounts (< 3 days) can
 * redeem; the server enforces every rule, the client just avoids pointless calls. Network errors keep the code.
 */
export async function redeemPendingReferral(user: User | null | undefined) {
  if (!user || redeeming) return;
  const code = pendingReferral();
  if (!code) return;
  const created = Date.parse(user.created_at ?? "");
  if (Number.isFinite(created) && Date.now() - created > 3 * 86_400_000) { clearPendingReferral(); return; }
  redeeming = true;
  try {
    const { data, error } = await supabase().rpc("redeem_referral", { p_code: code });
    if (error) return;
    clearPendingReferral();
    if ((data as { ok?: boolean } | null)?.ok) {
      track("referral_redeemed", { source: attributionSource() });
      postNotice("Приглашение принято: вам начислено 7 дней Premium.");
      window.dispatchEvent(new Event(PREMIUM_CHANGED_EVENT));
    }
  } catch { /* offline: retry on the next session change */ } finally {
    redeeming = false;
  }
}
