"use client";

import { supabase } from "@/lib/supabase";

/** Row of `profiles` (same fields as iOS BackendProfile). */
export type BackendProfile = {
  id: string;
  display_name: string | null;
  origin_country: string | null;
  destination_country: string | null;
  city: string | null;
  migration_status: string | null;
  preferred_language: string;
};

export type PlanUsage = { planID: string; requestsUsed: number; monthlyLimit: number };
export const FREE_USAGE: PlanUsage = { planID: "free", requestsUsed: 0, monthlyLimit: 5 };

/**
 * Turns Supabase / Edge Function errors into the same short Russian messages as iOS
 * `SupabaseService.friendlyMessage` (they are translation keys).
 */
export function friendlyError(error: unknown): string {
  const object = (error ?? {}) as { code?: string; message?: string; status?: number; error_description?: string };
  const message = object.error_description ?? object.message ?? (typeof error === "string" ? error : "");
  const status = object.status ?? 0;
  const lower = `${object.code ?? ""} ${message}`.toLowerCase();
  if (lower.includes("invalid_credentials") || lower.includes("invalid login credentials")) return "Неверный email или пароль.";
  if (lower.includes("email_not_confirmed") || lower.includes("email not confirmed")) return "Подтвердите email по ссылке из письма, затем войдите.";
  if (lower.includes("user_already_exists") || lower.includes("already registered")) return "Аккаунт с этим email уже существует. Войдите или восстановите пароль.";
  if (lower.includes("weak_password") || lower.includes("password should")) return "Пароль слишком простой. Используйте не меньше 8 символов, буквы и цифры.";
  if (lower.includes("over_email_send_rate_limit") || lower.includes("rate limit") || status === 429) {
    return lower.includes("monthly ai") ? "Лимит AI-запросов на этот месяц исчерпан. В Premium — безлимитный ИИ-помощник." : "Слишком много попыток. Подождите минуту и повторите.";
  }
  if (lower.includes("otp_expired") || lower.includes("token has expired") || lower.includes("invalid token")) return "Код неверный или устарел. Запросите новое письмо.";
  if (lower.includes("signup_disabled")) return "Регистрация временно недоступна.";
  if (lower.includes("validation_failed") && lower.includes("email")) return "Проверьте адрес электронной почты.";
  if (status === 401 || status === 403) return "Сессия истекла. Войдите снова.";
  if (lower.includes("failed to fetch") || lower.includes("network")) return "Сервер временно недоступен. Попробуйте позже.";
  return message || "Сервер вернул неожиданный ответ.";
}

export async function currentUserID(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Войдите в аккаунт, чтобы продолжить.");
  return id;
}

/** Same query as iOS `fetchActivePlan`: newest active/trialing subscription that has not ended. */
export async function fetchActivePlan(userID: string): Promise<string> {
  const now = new Date().toISOString();
  const { data, error } = await supabase().from("subscriptions").select("plan_id")
    .eq("owner_id", userID).in("status", ["active", "trialing"])
    .or(`current_period_end.is.null,current_period_end.gt.${now}`)
    .order("current_period_end", { ascending: false, nullsFirst: true }).limit(1);
  if (error) throw error;
  return (data?.[0]?.plan_id as string | undefined) ?? "free";
}

/** Plan limit (`plans`) and this month's AI requests (`ai_monthly_usage`), like iOS `fetchPlanUsage`. */
export async function fetchPlanUsage(userID: string): Promise<PlanUsage> {
  const planID = await fetchActivePlan(userID);
  const monthStart = `${new Date().toISOString().slice(0, 7)}-01`;
  const [plan, usage] = await Promise.all([
    supabase().from("plans").select("monthly_request_limit").eq("id", planID).limit(1),
    supabase().from("ai_monthly_usage").select("requests_used").eq("owner_id", userID).eq("month_start", monthStart).limit(1),
  ]);
  if (plan.error) throw plan.error;
  if (usage.error) throw usage.error;
  return {
    planID,
    monthlyLimit: (plan.data?.[0]?.monthly_request_limit as number | null | undefined) ?? 5,
    requestsUsed: (usage.data?.[0]?.requests_used as number | undefined) ?? 0,
  };
}

export async function fetchProfile(userID: string): Promise<BackendProfile | null> {
  const { data, error } = await supabase().from("profiles").select("*").eq("id", userID).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { ...(data as BackendProfile), preferred_language: (data as BackendProfile).preferred_language ?? "ru" };
}

export async function saveProfile(profile: BackendProfile) {
  // Only the columns the client may write (column-level grants); `select("*")` rows also carry created_at / updated_at.
  const { id, display_name, origin_country, destination_country, city, migration_status, preferred_language } = profile;
  const row = { id, display_name, origin_country, destination_country, city, migration_status, preferred_language };
  const { error } = await supabase().from("profiles").upsert(row, { onConflict: "id" });
  if (error) throw error;
}
