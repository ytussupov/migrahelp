// Owner alerts: a payer tapped "I paid" for a manual Kaspi transfer, or a business lead arrived.
// Web Push (VAPID) to every app admin's browser subscription, plus email when RESEND_API_KEY is set.
//
// Requests (from DB triggers via pg_net, migration 202612110003_admin_alerts.sql; never called by browsers):
//   POST + header `x-reminders-secret: <REMINDERS_CRON_SECRET>`, body { kind: "payment_claimed" | "business_lead", id: uuid }
//   `?dry=1` → only report what would be sent.
// The payload carries only the row id; everything shown is re-read here with the service role.
// Idempotent per (kind, id) via public.admin_alert_log; the row is released when nothing could be delivered.
//
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto), REMINDERS_CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
//      VAPID_SUBJECT (shared with send-reminders), optional RESEND_API_KEY, REMINDERS_FROM_EMAIL, REMINDERS_SITE_URL.
// Deploy with verify_jwt = false (the trigger call has no JWT; the shared secret is checked here).

import { adminClient, json, requireMethod, safeHandler, validUUID } from "../_shared/http.ts";
import { sendWebPush, type VapidKeys } from "../send-reminders/webpush.ts";

type Admin = ReturnType<typeof adminClient>;
type Alert = { title: string; body: string; path: string; tag: string; lines: string[] };
type Subscription = { id: string; owner_id: string; endpoint: string; p256dh: string; auth: string };

const encoder = new TextEncoder();
const env = (name: string) => Deno.env.get(name)?.trim() || "";
const siteURL = () => (env("REMINDERS_SITE_URL") || "https://www.migrahelp.org").replace(/\/+$/, "");

const SIZES: Record<string, string> = {
  "1-10": "1–10 сотрудников",
  "11-50": "11–50 сотрудников",
  "51-200": "51–200 сотрудников",
  "200+": "200+ сотрудников",
};
const SEGMENTS: Record<string, string> = {
  employer: "Работодатель",
  university: "Университет",
  agency: "Агентство",
  other: "Другое",
};

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const cronSecret = env("REMINDERS_CRON_SECRET");
  const provided = request.headers.get("x-reminders-secret");
  if (!cronSecret || provided === null || !(await safeEqual(provided, cronSecret))) return json({ error: "Forbidden" }, 403);

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const kind = body.kind;
  const id = typeof body.id === "string" ? body.id : "";
  if ((kind !== "payment_claimed" && kind !== "business_lead") || !validUUID(id)) return json({ error: "Invalid payload" }, 400);
  const dryRun = new URL(request.url).searchParams.get("dry") === "1" || body.dryRun === true;

  const admin = adminClient();
  const alert = kind === "payment_claimed" ? await paymentAlert(admin, id) : await leadAlert(admin, id);
  if (!alert) return json({ skipped: "not_found_or_not_claimed" });

  const { data: admins, error } = await admin.from("app_admins").select("user_id");
  if (error) throw new Error(`app_admins failed: ${error.message}`);
  const adminIDs = ((admins ?? []) as { user_id: string }[]).map((row) => row.user_id);
  if (!adminIDs.length) return json({ skipped: "no_admins" });

  const vapid = vapidKeys();
  const subs = vapid ? await subscriptions(admin, adminIDs) : [];
  const emailOn = !!env("RESEND_API_KEY");
  if (dryRun) return json({ dryRun: true, kind, admins: adminIDs.length, pushSubscriptions: subs.length, email: emailOn, alert });
  if (!subs.length && !emailOn) return json({ skipped: "no_channels", admins: adminIDs.length, pushConfigured: !!vapid });

  // Claim first so a repeated trigger call never alerts twice.
  const { error: claimError } = await admin.from("admin_alert_log").insert({ kind, ref_id: id });
  if (claimError) return json({ skipped: "already_sent" });

  const stats = { kind, pushes: 0, emails: 0, removedSubscriptions: 0 };
  if (vapid && subs.length) {
    const payload = { title: alert.title, body: alert.body, url: `${siteURL()}${alert.path}`, tag: alert.tag };
    for (const sub of subs) {
      try {
        const status = await sendWebPush(sub, payload, vapid, 3 * 86400);
        if (status >= 200 && status < 300) stats.pushes += 1;
        else if (status === 404 || status === 410) {
          await admin.from("push_subscriptions").delete().eq("id", sub.id);
          stats.removedSubscriptions += 1;
        } else console.error("push failed", status, new URL(sub.endpoint).host);
      } catch (pushError) {
        console.error("push error", pushError instanceof Error ? pushError.message : pushError);
      }
    }
  }
  if (emailOn) {
    for (const userID of adminIDs.slice(0, 10)) {
      const { data } = await admin.auth.admin.getUserById(userID);
      const email = data?.user?.email;
      if (!email || email.endsWith(".invalid")) continue;
      if (await sendEmail(email, alert, `admin-${kind}-${id}-${userID}`)) stats.emails += 1;
    }
  }
  if (!stats.pushes && !stats.emails) await admin.from("admin_alert_log").delete().eq("kind", kind).eq("ref_id", id);
  console.log("admin-alerts", JSON.stringify(stats));
  return json(stats);
}));

// MARK: - Messages

async function paymentAlert(admin: Admin, id: string): Promise<Alert | null> {
  const { data } = await admin.from("manual_payments")
    .select("code,amount_kzt,months,payer_name,status,paid_claimed_at").eq("id", id).maybeSingle();
  if (!data || !data.paid_claimed_at || data.status === "confirmed" || data.status === "rejected") return null;
  const amount = `${new Intl.NumberFormat("ru-RU").format(data.amount_kzt)} ₸`;
  const details = [
    data.payer_name ? `Отправитель: ${data.payer_name}` : "Имя отправителя не указано",
    `${data.months} мес. Premium`,
  ];
  return {
    title: `Оплата Kaspi: ${data.code}, ${amount} — проверьте перевод`,
    body: details.join(" · "),
    path: "/ru/admin/payments",
    tag: `payment-${data.code}`,
    lines: [`Код: ${data.code}`, `Сумма: ${amount}`, ...details],
  };
}

async function leadAlert(admin: Admin, id: string): Promise<Alert | null> {
  const { data } = await admin.from("business_leads")
    .select("company,contact_name,city,segment,size_bucket,phone,email").eq("id", id).maybeSingle();
  if (!data) return null;
  const size = SIZES[data.size_bucket] ?? data.size_bucket;
  const details = [data.contact_name, data.city, SEGMENTS[data.segment] ?? data.segment].filter(Boolean) as string[];
  return {
    title: `Новая заявка: ${data.company}, ${size}`,
    body: details.join(" · "),
    path: "/ru/admin/leads",
    tag: `lead-${id}`,
    lines: [
      `Компания: ${data.company}`, `Размер: ${size}`, `Контакт: ${data.contact_name}`,
      ...(data.phone ? [`Телефон: ${data.phone}`] : []), ...(data.email ? [`Email: ${data.email}`] : []),
      ...(data.city ? [`Город: ${data.city}`] : []), `Тип: ${SEGMENTS[data.segment] ?? data.segment}`,
    ],
  };
}

// MARK: - Channels

function vapidKeys(): VapidKeys | null {
  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  const subject = env("VAPID_SUBJECT") || "mailto:support@migrahelp.org";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

async function subscriptions(admin: Admin, userIDs: string[]): Promise<Subscription[]> {
  const { data, error } = await admin.from("push_subscriptions").select("id,owner_id,endpoint,p256dh,auth").in("owner_id", userIDs);
  if (error) { console.error("push_subscriptions failed", error.message); return []; }
  return (data ?? []) as Subscription[];
}

async function sendEmail(to: string, alert: Alert, idempotencyKey: string): Promise<boolean> {
  const link = `${siteURL()}${alert.path}`;
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(alert.title)}</title></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:24px">
      <tr><td style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2563eb">MigraHelp · администратор</td></tr>
      <tr><td style="font-size:20px;font-weight:700;color:#0f172a;padding-top:6px">${esc(alert.title)}</td></tr>
      ${alert.lines.map((line) => `<tr><td style="font-size:14px;color:#334155;padding-top:6px">${esc(line)}</td></tr>`).join("\n")}
      <tr><td style="padding:22px 0 4px"><a href="${link}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:12px">Открыть в админке</a></td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.slice(0, 200),
      },
      body: JSON.stringify({
        from: env("REMINDERS_FROM_EMAIL") || "MigraHelp <reminders@migrahelp.org>",
        to: [to],
        subject: alert.title,
        html,
        text: [alert.title, "", ...alert.lines, "", `Открыть в админке: ${link}`].join("\n"),
      }),
    });
    if (!response.ok) console.error("Resend error", response.status, (await response.text()).slice(0, 300));
    else await response.body?.cancel();
    return response.ok;
  } catch (error) {
    console.error("Resend request failed", error instanceof Error ? error.message : error);
    return false;
  }
}

// MARK: - Helpers

async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = ha.length ^ hb.length;
  for (let index = 0; index < ha.length; index += 1) diff |= ha.charCodeAt(index) ^ hb.charCodeAt(index);
  return diff === 0;
}

async function sha256(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function esc(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}
