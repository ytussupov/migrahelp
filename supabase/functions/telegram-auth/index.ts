import { adminClient, corsPreflight, json, requireMethod, safeHandler } from "../_shared/http.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

type TelegramLogin = Record<string, string | number> & { id: number; auth_date: number; hash: string };
// The widget redirects straight back to the app, so a signed payload older than this is a replay
// (e.g. a payload captured from the migrahelp:// deep link), not a real login.
const TELEGRAM_LOGIN_MAX_AGE_SECONDS = 15 * 60;

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { payload } = await request.json();
  if (!payload || typeof payload !== "object" || !await verifyTelegramPayload(payload as TelegramLogin)) {
    return json({ error: "Telegram login could not be verified." }, 401);
  }
  const identity = payload as TelegramLogin;
  if (!Number.isSafeInteger(identity.id) || Date.now() / 1000 - identity.auth_date > TELEGRAM_LOGIN_MAX_AGE_SECONDS || identity.auth_date > Date.now() / 1000 + 60) {
    return json({ error: "Telegram login has expired. Try again." }, 401);
  }

  const admin = adminClient();
  const telegramID = String(identity.id);
  const { data: mapping } = await admin.from("telegram_identities").select("user_id").eq("telegram_user_id", telegramID).maybeSingle();
  const password = await deterministicPassword(telegramID);
  const email = `telegram-${telegramID}@users.migrahelp.invalid`;
  let userID = mapping?.user_id as string | undefined;

  if (!userID) {
    const fullName = [identity.first_name, identity.last_name].filter((part): part is string => typeof part === "string" && part.length > 0).join(" ").slice(0, 120);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      // app_metadata is server-only; find_telegram_auth_user matches on it (user_metadata is client-writable).
      app_metadata: { telegram_id: telegramID },
      user_metadata: { telegram_id: telegramID, full_name: fullName || null, username: typeof identity.username === "string" ? identity.username : null },
    });
    if (createError && !createError.message.toLowerCase().includes("already been registered")) throw new Error("Could not create a Telegram account");
    if (created.user) userID = created.user.id;
    if (!userID) {
      const { data: existingUser } = await admin.rpc("find_telegram_auth_user", { p_telegram_id: telegramID });
      userID = existingUser as string | undefined;
    }
    if (!userID) throw new Error("Could not resolve the Telegram account");
    const { error: mapError } = await admin.from("telegram_identities").upsert({ telegram_user_id: telegramID, user_id: userID });
    if (mapError) throw new Error("Could not save Telegram account mapping");
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !anonKey) throw new Error("Supabase public Auth key is missing");
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error("Could not create a MigraHelp session");
  return json(data.session);
}));

async function verifyTelegramPayload(payload: TelegramLogin): Promise<boolean> {
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!botToken || typeof payload.hash !== "string") return false;
  const pairs = Object.entries(payload).filter(([key, value]) => key !== "hash" && (typeof value === "string" || typeof value === "number"))
    .map(([key, value]) => `${key}=${value}`).sort();
  const secret = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(botToken));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(pairs.join("\n")));
  const expected = Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(payload.hash, expected);
}

async function deterministicPassword(telegramID: string): Promise<string> {
  const secret = Deno.env.get("TELEGRAM_SESSION_SECRET");
  if (!secret || secret.length < 32) throw new Error("TELEGRAM_SESSION_SECRET must contain at least 32 characters");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`migrahelp-telegram:${telegramID}`));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
