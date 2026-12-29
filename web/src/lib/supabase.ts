import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public client values (the same publishable key the iOS app ships with). Data is protected by RLS.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://bkuoztsipjzicrwqszbl.supabase.co";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_4TyGFTQMfxXvtbtf0fZKOg_-lvwly6Y";

let browserClient: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    });
  }
  return browserClient;
}

/** Calls an Edge Function with the signed-in user's token; throws the server's friendly `error` text. */
export async function callFunction<T>(name: string, body?: unknown, init?: RequestInit): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...init,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    // `code` (e.g. "pdf_needs_openai") lets callers react to specific server errors; the message stays the same.
    throw Object.assign(new Error(typeof payload.error === "string" ? payload.error : `Ошибка сервера (${response.status}).`), {
      code: typeof payload.code === "string" ? payload.code : undefined,
    });
  }
  return payload as T;
}
