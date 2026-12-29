"use client";

import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "@/lib/supabase";

/** Same contracts as SupabaseService.swift (plan usage, vault documents, chat history, AI feedback). */

export type PlanUsage = { planID: string; requestsUsed: number; monthlyLimit: number };
export const FREE_USAGE: PlanUsage = { planID: "free", requestsUsed: 0, monthlyLimit: 5 };

export async function fetchPlanUsage(userID: string): Promise<PlanUsage> {
  const client = supabase();
  const now = new Date().toISOString();
  const { data: subs } = await client.from("subscriptions").select("plan_id").eq("owner_id", userID)
    .in("status", ["active", "trialing"]).or(`current_period_end.is.null,current_period_end.gt.${now}`)
    .order("current_period_end", { ascending: false, nullsFirst: true }).limit(1);
  const planID = (subs?.[0]?.plan_id as string | undefined) ?? "free";
  const monthStart = `${now.slice(0, 7)}-01`;
  const [plan, usage] = await Promise.all([
    client.from("plans").select("monthly_request_limit").eq("id", planID).limit(1),
    client.from("ai_monthly_usage").select("requests_used").eq("owner_id", userID).eq("month_start", monthStart).limit(1),
  ]);
  return {
    planID,
    monthlyLimit: (plan.data?.[0]?.monthly_request_limit as number | null | undefined) ?? 5,
    requestsUsed: (usage.data?.[0]?.requests_used as number | undefined) ?? 0,
  };
}

export type VaultDocument = { id: string; name: string; kind: string; createdAt: string; expiry: Date | null };

export async function fetchDocuments(userID: string): Promise<VaultDocument[]> {
  const { data, error } = await supabase().from("documents")
    .select("id,owner_id,storage_path,document_type,display_name,expires_at,created_at")
    .eq("owner_id", userID).order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string, name: row.display_name as string, kind: row.document_type as string, createdAt: row.created_at as string,
    expiry: row.expires_at ? new Date(`${row.expires_at}T00:00:00Z`) : null,
  }));
}

export type ConversationSummary = { id: string; title: string; updated_at: string };
export type StoredChatMessage = { id: string; role: string; content: string; created_at: string };

export async function fetchConversations(userID: string): Promise<ConversationSummary[]> {
  const { data, error } = await supabase().from("conversations").select("id,title,updated_at")
    .eq("owner_id", userID).order("updated_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []) as ConversationSummary[];
}

export async function fetchConversationMessages(userID: string, id: string): Promise<StoredChatMessage[]> {
  const client = supabase();
  const { data: owned } = await client.from("conversations").select("id").eq("id", id).eq("owner_id", userID).limit(1);
  if (!owned?.length) throw new Error("Диалог не найден.");
  const { data, error } = await client.from("chat_messages").select("id,role,content,created_at")
    .eq("conversation_id", id).order("created_at", { ascending: true }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as StoredChatMessage[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reportAIMessage(userID: string, conversationID: string | null, content: string, reason: string) {
  const row: Record<string, string> = { owner_id: userID, reason, message_excerpt: content.slice(0, 4000), status: "open" };
  if (conversationID && UUID.test(conversationID)) row.conversation_id = conversationID;
  const { error } = await supabase().from("ai_feedback").insert(row);
  if (error) throw new Error(error.message);
}

/** Public app configuration (AI provider for the consent screen, server features), cached like AppConfig.swift. */
export type AIProvider = { id: string; name: string; company: string };
export type AppConfigPayload = { ai: AIProvider | null; features: Record<string, boolean> };
const CONFIG_CACHE = "migrahelp.app-config.raw.v1"; // lib/appConfig.ts caches a different shape under "migrahelp.app-config.v1"

export function cachedAppConfig(): AppConfigPayload | null {
  try { return JSON.parse(localStorage.getItem(CONFIG_CACHE) ?? "null") as AppConfigPayload | null; } catch { return null; }
}

export async function loadAppConfig(): Promise<AppConfigPayload | null> {
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/app-config`, { headers: { apikey: SUPABASE_ANON_KEY } });
    if (!response.ok) return cachedAppConfig();
    const payload = (await response.json()) as AppConfigPayload;
    try { localStorage.setItem(CONFIG_CACHE, JSON.stringify(payload)); } catch { /* private mode */ }
    return payload;
  } catch { return cachedAppConfig(); }
}

export function providerLabel(provider: AIProvider | null | undefined, fallback: string) {
  if (!provider) return fallback;
  return provider.name === provider.company ? provider.name : `${provider.name} (${provider.company})`;
}

/** Turns Supabase / Edge Function error bodies into the same short messages as SupabaseService.friendlyMessage. */
export function friendlyMessage(body: string, status: number): string {
  let object: Record<string, unknown> = {};
  try { object = JSON.parse(body) as Record<string, unknown>; } catch { /* plain text */ }
  const pick = (...keys: string[]) => keys.map((key) => object[key]).find((value): value is string => typeof value === "string") ?? "";
  const message = pick("error_description", "msg", "message", "error");
  if (message.toLowerCase().includes("rate limit") || status === 429) {
    return message.toLowerCase().includes("monthly ai") ? "Лимит AI-запросов на этот месяц исчерпан. В Premium — безлимитный ИИ-помощник." : "Слишком много попыток. Подождите минуту и повторите.";
  }
  if (status === 401 || status === 403) return "Сессия истекла. Войдите снова.";
  if (status >= 500) return message || "Сервер временно недоступен. Попробуйте позже.";
  return message || `Ошибка сервера (${status}).`;
}
