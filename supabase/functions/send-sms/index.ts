/**
 * Supabase Auth "Send SMS" hook: delivers phone sign-in codes through the cheapest configured channel.
 *
 * SMS_PROVIDER = telegram (default) | mobizon | twilio
 *  - telegram: Telegram Gateway (gateway.telegram.org, ~$0.01 per code; the code arrives in the Telegram app on that
 *    number). TELEGRAM_GATEWAY_TOKEN. If the number has no Telegram, falls back to SMS when Mobizon/Twilio is set.
 *  - mobizon:  Mobizon.kz SMS. MOBIZON_API_KEY, optional MOBIZON_SENDER (approved alpha name), MOBIZON_API_DOMAIN.
 *  - twilio:   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID.
 * The request is signed by Supabase (Standard Webhooks); SEND_SMS_HOOK_SECRET = "v1,whsec_..." from the dashboard.
 * The code itself is never logged.
 */

type HookPayload = { user?: { phone?: string; user_metadata?: Record<string, unknown> }; sms?: { otp?: string } };

const env = (name: string) => Deno.env.get(name)?.trim() || "";

Deno.serve(async (request) => {
  if (request.method !== "POST") return hookError(405, "Method not allowed");
  const body = await request.text();
  if (!(await verifySignature(request.headers, body))) return hookError(401, "Invalid signature");

  let payload: HookPayload;
  try { payload = JSON.parse(body); } catch { return hookError(400, "Bad payload"); }
  const phone = (payload.user?.phone ?? "").replace(/[^\d]/g, "");
  const otp = payload.sms?.otp ?? "";
  if (phone.length < 8 || !/^\d{4,10}$/.test(otp)) return hookError(400, "Missing phone or code");

  const lang = String(payload.user?.user_metadata?.language ?? "");
  const text = lang.startsWith("ru") || lang === "" || phone.startsWith("7")
    ? `MigraHelp: код входа ${otp}. Никому его не сообщайте.`
    : `MigraHelp: your sign-in code is ${otp}. Do not share it.`;

  const order = providerOrder();
  if (!order.length) return hookError(500, "SMS provider is not configured");
  let lastError = "";
  for (const provider of order) {
    try {
      if (provider === "telegram") await sendTelegram(phone, otp);
      else if (provider === "mobizon") await sendMobizon(phone, text);
      else await sendTwilio(phone, text);
      return new Response("{}", { headers: { "Content-Type": "application/json" } });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "send failed";
      console.error(`send-sms ${provider} failed: ${lastError}`);
    }
  }
  return hookError(502, `Could not deliver the code (${lastError})`);
});

function providerOrder(): string[] {
  const configured = {
    telegram: !!env("TELEGRAM_GATEWAY_TOKEN"),
    mobizon: !!env("MOBIZON_API_KEY"),
    twilio: !!env("TWILIO_ACCOUNT_SID") && !!env("TWILIO_AUTH_TOKEN"),
  };
  const preferred = (env("SMS_PROVIDER") || "telegram").toLowerCase();
  return [preferred, "telegram", "mobizon", "twilio"]
    .filter((name, index, list) => list.indexOf(name) === index)
    .filter((name) => configured[name as keyof typeof configured]);
}

async function sendTelegram(phone: string, code: string) {
  const response = await fetch("https://gatewayapi.telegram.org/sendVerificationMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("TELEGRAM_GATEWAY_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ phone_number: `+${phone}`, code, ttl: 300 }),
  });
  const result = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
  if (!response.ok || !result.ok) throw new Error(`telegram ${result.error ?? response.status}`);
}

async function sendMobizon(phone: string, text: string) {
  const domain = env("MOBIZON_API_DOMAIN") || "api.mobizon.kz";
  const params = new URLSearchParams({ recipient: phone, text, apiKey: env("MOBIZON_API_KEY"), output: "json", api: "v1" });
  if (env("MOBIZON_SENDER")) params.set("from", env("MOBIZON_SENDER"));
  const response = await fetch(`https://${domain}/service/message/sendsmsmessage?${params}`, { method: "POST" });
  const result = await response.json().catch(() => ({})) as { code?: number; message?: string };
  if (!response.ok || result.code !== 0) throw new Error(`mobizon ${result.code ?? response.status}`);
}

async function sendTwilio(phone: string, text: string) {
  const sid = env("TWILIO_ACCOUNT_SID");
  const form = new URLSearchParams({ To: `+${phone}`, Body: text });
  if (env("TWILIO_MESSAGING_SERVICE_SID")) form.set("MessagingServiceSid", env("TWILIO_MESSAGING_SERVICE_SID"));
  else form.set("From", env("TWILIO_FROM"));
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  if (!response.ok) { await response.body?.cancel(); throw new Error(`twilio ${response.status}`); }
}

/** Standard Webhooks: base64(HMAC-SHA256(secret, `${id}.${timestamp}.${body}`)), timestamp within 5 minutes. */
async function verifySignature(headers: Headers, body: string): Promise<boolean> {
  const secret = env("SEND_SMS_HOOK_SECRET").replace(/^v1,/, "").replace(/^whsec_/, "");
  const id = headers.get("webhook-id"), timestamp = headers.get("webhook-timestamp"), signatures = headers.get("webhook-signature");
  if (!secret || !id || !timestamp || !signatures) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  let keyBytes: Uint8Array;
  try { keyBytes = Uint8Array.from(atob(secret), (char) => char.charCodeAt(0)); } catch { return false; }
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
  const expected = btoa(String.fromCharCode(...mac));
  return signatures.split(" ").some((entry) => {
    const value = entry.split(",")[1] ?? "";
    if (value.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < value.length; i++) diff |= value.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

function hookError(status: number, message: string) {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { "Content-Type": "application/json" } });
}
