"use client";

import { supabase } from "./supabase";

/**
 * Website Premium by manual Kaspi transfer (migration 202612090001_manual_payments.sql): the payer gets a short
 * code, transfers the price with the code in the comment, taps "I paid"; the owner confirms on /admin/payments,
 * which extends the account's provider = 'manual' subscription by 30 days (no auto-renew).
 */
export type ManualPaymentStatus = "pending" | "confirmed" | "rejected" | "expired";
export type ManualPaymentRow = {
  id: string; code: string; amountKZT: number; months: number; status: ManualPaymentStatus;
  payerName: string | null; createdAt: Date; paidClaimedAt: Date | null; decidedAt: Date | null;
};
export type AdminManualPaymentRow = ManualPaymentRow & {
  ownerID: string; email: string | null; phone: string | null; premiumUntil: Date | null;
};

type RawRow = Record<string, unknown>;
const date = (value: unknown) => (typeof value === "string" && value ? new Date(value) : null);

function parseRow(raw: RawRow): ManualPaymentRow {
  return {
    id: String(raw.id), code: String(raw.code), amountKZT: Number(raw.amount_kzt), months: Number(raw.months ?? 1),
    status: raw.status as ManualPaymentStatus, payerName: typeof raw.payer_name === "string" ? raw.payer_name : null,
    createdAt: date(raw.created_at) ?? new Date(), paidClaimedAt: date(raw.paid_claimed_at), decidedAt: date(raw.decided_at),
  };
}

const REASONS: Record<string, string> = {
  not_signed_in: "Войдите в аккаунт, чтобы оплатить Premium.",
  not_configured: "Оплата переводом сейчас недоступна. Попробуйте позже.",
  too_many_pending: "У вас уже есть платежи на проверке. Дождитесь подтверждения.",
  daily_limit: "Слишком много попыток за сутки. Попробуйте завтра.",
  not_found: "Этот платёж уже нельзя подтвердить. Создайте новый.",
  already_decided: "Этот платёж уже нельзя подтвердить. Создайте новый.",
  too_old: "Этот платёж уже нельзя подтвердить. Создайте новый.",
};
const GENERIC = "Не удалось выполнить действие. Попробуйте позже.";

export type ManualResult = { ok: true; payment: ManualPaymentRow } | { ok: false; reason: string };

function toResult(data: unknown): ManualResult {
  const row = (data ?? {}) as { ok?: boolean; reason?: string; payment?: RawRow };
  if (row.ok && row.payment) return { ok: true, payment: parseRow(row.payment) };
  return { ok: false, reason: REASONS[row.reason ?? ""] ?? GENERIC };
}

/** The caller's most recent manual payment (any status), or null. */
export async function fetchLatestManualPayment(userID: string): Promise<ManualPaymentRow | null> {
  const { data, error } = await supabase().from("manual_payments")
    .select("id,code,amount_kzt,months,status,payer_name,created_at,paid_claimed_at,decided_at")
    .eq("owner_id", userID).order("created_at", { ascending: false }).limit(1);
  if (error) throw error;
  return data && data[0] ? parseRow(data[0] as RawRow) : null;
}

/** End of the account's active Premium paid by Kaspi transfer, or null. */
export async function fetchManualPremiumUntil(userID: string): Promise<Date | null> {
  const { data, error } = await supabase().from("subscriptions").select("current_period_end")
    .eq("owner_id", userID).eq("provider", "manual").eq("status", "active").limit(1);
  if (error) throw error;
  const end = date(data?.[0]?.current_period_end);
  return end && end.getTime() > Date.now() ? end : null;
}

export async function createManualPayment(): Promise<ManualResult> {
  const { data, error } = await supabase().rpc("create_manual_payment");
  if (error) return { ok: false, reason: GENERIC };
  return toResult(data);
}

export async function claimManualPayment(id: string, payerName: string): Promise<ManualResult> {
  const { data, error } = await supabase().rpc("claim_manual_payment", { p_id: id, p_payer_name: payerName.trim() || null });
  if (error) return { ok: false, reason: GENERIC };
  return toResult(data);
}

// Admin (public.app_admins).

export async function fetchIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase().rpc("is_admin");
  if (error) return false;
  return data === true;
}

export async function adminListManualPayments(status: ManualPaymentStatus): Promise<AdminManualPaymentRow[]> {
  const { data, error } = await supabase().rpc("admin_list_manual_payments", { p_status: status });
  if (error) throw error;
  return ((data ?? []) as RawRow[]).map((raw) => ({
    ...parseRow(raw),
    ownerID: String(raw.owner_id),
    email: typeof raw.email === "string" && raw.email ? raw.email : null,
    phone: typeof raw.phone === "string" && raw.phone ? raw.phone : null,
    premiumUntil: date(raw.premium_until),
  }));
}

export async function adminDecideManualPayment(id: string, approve: boolean): Promise<{ ok: boolean; premiumUntil: Date | null; reason?: string }> {
  const { data, error } = await supabase().rpc("admin_decide_manual_payment", { p_id: id, p_approve: approve });
  if (error) throw error;
  const row = (data ?? {}) as { ok?: boolean; reason?: string; premium_until?: string };
  return { ok: !!row.ok, premiumUntil: date(row.premium_until), reason: row.reason };
}

/** "4400 4300 1234 5678" — card digits grouped by four for reading; copy the raw digits. */
export const formatCardNumber = (digits: string) => digits.replace(/(\d{4})(?=\d)/g, "$1 ");
