// Daily deadline reminders by email (Resend) and Web Push (VAPID).
//
// Requests:
//   POST + header `x-reminders-secret: <REMINDERS_CRON_SECRET>`   → daily run (pg_cron), body { dryRun?: boolean }
//   POST { action: "unsubscribe", token }  or  POST ?unsubscribe=<token> (RFC 8058 one-click)  → email off
//   POST { action: "test", channel?: "email" | "push" | "all" } with the user's bearer token → test reminder
//
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto), REMINDERS_CRON_SECRET, RESEND_API_KEY, REMINDERS_FROM_EMAIL,
//      VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, optional REMINDERS_SITE_URL, REMINDERS_UNSUBSCRIBE_SECRET.

import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";
import { currentStage, dayInZone, daysBetween, decodeSyncValue, parseDeadlines, parseDocumentReminders, type ReminderItem } from "./parse.ts";
import { formatDay, localizeTitle, STRINGS, toLang, whenText, type Lang } from "./strings.ts";
import { b64urlEncode, sendWebPush, type VapidKeys } from "./webpush.ts";

type Admin = ReturnType<typeof adminClient>;
type Recipient = {
  owner_id: string;
  email: string | null;
  email_enabled: boolean;
  push_enabled: boolean;
  lead_days: number[] | null;
  locale: string | null;
  timezone: string | null;
  preferred_language: string | null;
  deadlines_kind: string | null;
  deadlines_value: string | null;
  documents_kind: string | null;
  documents_value: string | null;
};
type DueItem = ReminderItem & { daysLeft: number; stage: number };
type Subscription = { id: string; owner_id: string; endpoint: string; p256dh: string; auth: string };

const DEFAULT_TZ = "Asia/Almaty";
const TIME_BUDGET_MS = 110_000; // stop early; the stage logic sends what is left on the next run
const MAX_PUSH_PER_USER = 5;
const encoder = new TextEncoder();

const env = (name: string) => Deno.env.get(name)?.trim() || "";
const siteURL = () => (env("REMINDERS_SITE_URL") || "https://www.migrahelp.org").replace(/\/+$/, "");

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const url = new URL(request.url);

  const oneClick = url.searchParams.get("unsubscribe");
  if (oneClick) return await unsubscribe(oneClick);

  const cronSecret = env("REMINDERS_CRON_SECRET");
  const provided = request.headers.get("x-reminders-secret");
  if (provided !== null) {
    if (!cronSecret || !(await safeEqual(provided, cronSecret))) return json({ error: "Forbidden" }, 403);
    const body = await request.json().catch(() => ({}));
    return json(await dailyRun(adminClient(), body?.dryRun === true));
  }

  const body = await request.json().catch(() => ({}));
  if (body?.action === "unsubscribe" && typeof body.token === "string") return await unsubscribe(body.token);
  if (body?.action === "test") return await sendTest(request, body.channel);
  return json({ error: "Unknown action" }, 400);
}));

// MARK: - Daily run

async function dailyRun(admin: Admin, dryRun: boolean) {
  const started = Date.now();
  const recipients: Recipient[] = [];
  for (let from = 0; ; from += 1000) { // PostgREST returns at most 1000 rows per request
    const { data, error } = await admin.rpc("reminder_recipients").range(from, from + 999);
    if (error) throw new Error(`reminder_recipients failed: ${error.message}`);
    recipients.push(...((data ?? []) as Recipient[]));
    if (!data || data.length < 1000) break;
  }

  // Collect due items per user first, then fetch push subscriptions only for users who need them.
  const plans: { recipient: Recipient; lang: Lang; items: DueItem[] }[] = [];
  for (const recipient of recipients) {
    const timeZone = validTimeZone(recipient.timezone) ?? DEFAULT_TZ;
    const today = dayInZone(Date.now(), timeZone);
    const leads = recipient.lead_days?.length ? recipient.lead_days : [7, 3, 1];
    const all = [
      ...parseDeadlines(decodeSyncValue(recipient.deadlines_kind, recipient.deadlines_value), timeZone),
      ...parseDocumentReminders(decodeSyncValue(recipient.documents_kind, recipient.documents_value), timeZone),
    ];
    const seen = new Set<string>();
    const items: DueItem[] = [];
    for (const item of all) {
      if (seen.has(item.key)) continue;
      seen.add(item.key);
      const daysLeft = daysBetween(today, item.dueDate);
      const stage = currentStage(daysLeft, leads);
      if (stage !== null) items.push({ ...item, daysLeft, stage });
    }
    if (!items.length) continue;
    items.sort((a, b) => a.daysLeft - b.daysLeft);
    plans.push({ recipient, lang: recipientLang(recipient), items });
  }

  const pushOwners = plans.filter((plan) => plan.recipient.push_enabled).map((plan) => plan.recipient.owner_id);
  const subscriptions = new Map<string, Subscription[]>();
  for (let index = 0; index < pushOwners.length; index += 200) {
    const { data: rows } = await admin.from("push_subscriptions").select("id,owner_id,endpoint,p256dh,auth").in("owner_id", pushOwners.slice(index, index + 200));
    for (const row of (rows ?? []) as Subscription[]) subscriptions.set(row.owner_id, [...(subscriptions.get(row.owner_id) ?? []), row]);
  }

  const stats = { recipients: recipients.length, withDueItems: plans.length, emails: 0, pushes: 0, failed: 0, removedSubscriptions: 0, skippedForTime: 0, dryRun };
  if (dryRun) return { ...stats, sample: plans.slice(0, 5).map((plan) => ({ lang: plan.lang, items: plan.items.map(({ key, dueDate, daysLeft, stage }) => ({ key, dueDate, daysLeft, stage })) })) };

  const vapid = vapidKeys();
  for (const plan of plans) {
    if (Date.now() - started > TIME_BUDGET_MS) { stats.skippedForTime += 1; continue; }
    const { recipient, lang, items } = plan;

    if (recipient.email && recipient.email_enabled && env("RESEND_API_KEY")) {
      const claimed = await claim(admin, recipient.owner_id, items, "email");
      if (claimed.length) {
        const ok = await sendReminderEmail(recipient.owner_id, recipient.email, lang, claimed);
        if (ok) stats.emails += 1; else { stats.failed += 1; await release(admin, recipient.owner_id, claimed, "email"); }
        await sleep(550); // Resend default rate limit: 2 requests / second
      }
    }

    const subs = subscriptions.get(recipient.owner_id) ?? [];
    if (vapid && subs.length) {
      const claimed = (await claim(admin, recipient.owner_id, items.slice(0, MAX_PUSH_PER_USER), "push"));
      const failed: DueItem[] = [];
      for (const item of claimed) {
        const payload = pushPayload(lang, item);
        const result = await pushToAll(admin, subs, payload, vapid);
        stats.removedSubscriptions += result.removed;
        if (result.delivered) stats.pushes += 1; else failed.push(item);
      }
      if (failed.length) { stats.failed += failed.length; await release(admin, recipient.owner_id, failed, "push"); }
    }
  }
  console.log("send-reminders", JSON.stringify(stats));
  return stats;
}

/** Inserts log rows first (unique constraint) and returns only the items not sent before. */
async function claim(admin: Admin, ownerID: string, items: DueItem[], channel: "email" | "push"): Promise<DueItem[]> {
  if (!items.length) return [];
  const rows = items.map((item) => ({ owner_id: ownerID, item_key: item.key, due_date: item.dueDate, lead_days: item.stage, channel }));
  const { data, error } = await admin.from("reminder_log")
    .upsert(rows, { onConflict: "owner_id,item_key,due_date,lead_days,channel", ignoreDuplicates: true })
    .select("item_key,due_date,lead_days");
  if (error) { console.error("reminder_log claim failed", error.message); return []; }
  const inserted = new Set((data ?? []).map((row) => `${row.item_key}|${row.due_date}|${row.lead_days}`));
  return items.filter((item) => inserted.has(`${item.key}|${item.dueDate}|${item.stage}`));
}

async function release(admin: Admin, ownerID: string, items: DueItem[], channel: "email" | "push") {
  for (const item of items) {
    await admin.from("reminder_log").delete()
      .eq("owner_id", ownerID).eq("item_key", item.key).eq("due_date", item.dueDate).eq("lead_days", item.stage).eq("channel", channel);
  }
}

// MARK: - Email

function itemLink(lang: Lang, item: { kind: "deadline" | "document" }) {
  return `${siteURL()}/${lang}/${item.kind === "document" ? "scan" : "calendar"}`;
}

async function sendReminderEmail(ownerID: string, email: string, lang: Lang, items: DueItem[]): Promise<boolean> {
  const s = STRINGS[lang];
  const token = await unsubscribeToken(ownerID);
  const manageURL = `${siteURL()}/${lang}/reminders`;
  const unsubscribeURL = `${manageURL}?unsubscribe=${encodeURIComponent(token)}`;
  const lines = items.map((item) => ({ title: localizeTitle(lang, item.title, item.kind), date: formatDay(lang, item.dueDate), when: whenText(lang, item.daysLeft), urgent: item.daysLeft <= 3 }));
  const subject = items.length === 1 ? s.subjectOne(lines[0].when, lines[0].title) : s.subjectMany(items.length);
  const primaryLink = itemLink(lang, items[0]);
  const primaryLabel = items[0].kind === "document" ? s.openDocuments : s.openCalendar;

  const rows = lines.map((line) => `
    <tr><td style="padding:12px 0;border-bottom:1px solid #e5e7eb">
      <div style="font-size:15px;font-weight:600;color:#0f172a">${escapeHTML(line.title)}</div>
      <div style="font-size:13px;color:#64748b;margin-top:2px">${escapeHTML(line.date)} · <span style="color:${line.urgent ? "#dc2626" : "#2563eb"};font-weight:600">${escapeHTML(line.when)}</span></div>
    </td></tr>`).join("");
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHTML(subject)}</title></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:24px">
      <tr><td style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2563eb">MigraHelp</td></tr>
      <tr><td style="font-size:22px;font-weight:700;color:#0f172a;padding-top:6px">${escapeHTML(s.heading)}</td></tr>
      <tr><td style="font-size:14px;color:#334155;padding:8px 0 4px">${escapeHTML(s.intro)}</td></tr>
      ${rows}
      <tr><td style="padding:20px 0 8px"><a href="${primaryLink}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:12px">${escapeHTML(primaryLabel)}</a></td></tr>
      <tr><td style="font-size:12px;color:#64748b;padding-top:8px">${escapeHTML(s.disclaimer)}</td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="font-size:12px;color:#64748b;padding:16px 8px;text-align:center">
      ${escapeHTML(s.footer)}<br><a href="${manageURL}" style="color:#2563eb">${escapeHTML(s.manage)}</a> · <a href="${unsubscribeURL}" style="color:#64748b">${escapeHTML(s.unsubscribe)}</a>
    </td></tr></table>
  </td></tr></table>
</body></html>`;
  const text = [s.heading, "", s.intro, "", ...lines.map((line) => `• ${line.title} — ${line.date} (${line.when})`), "", `${primaryLabel}: ${primaryLink}`, "", s.disclaimer, "", s.footer, `${s.manage}: ${manageURL}`, `${s.unsubscribe}: ${unsubscribeURL}`].join("\n");
  return await sendEmail(email, subject, html, text, token, `reminders-${ownerID}-${items.map((item) => `${item.key}-${item.dueDate}-${item.stage}`).join(",")}`);
}

async function sendEmail(to: string, subject: string, html: string, text: string, token: string, idempotencyKey: string): Promise<boolean> {
  const apiKey = env("RESEND_API_KEY");
  if (!apiKey) return false;
  const oneClick = `${env("SUPABASE_URL")}/functions/v1/send-reminders?unsubscribe=${encodeURIComponent(token)}`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Resend keys are limited to 256 chars; hash long keys.
      "Idempotency-Key": idempotencyKey.length > 200 ? `reminders-${await sha256(idempotencyKey)}` : idempotencyKey,
    },
    body: JSON.stringify({
      from: env("REMINDERS_FROM_EMAIL") || "MigraHelp <reminders@migrahelp.org>",
      to: [to],
      subject,
      html,
      text,
      headers: { "List-Unsubscribe": `<${oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  });
  if (!response.ok) console.error("Resend error", response.status, (await response.text()).slice(0, 300));
  else await response.body?.cancel();
  return response.ok;
}

// MARK: - Push

function pushPayload(lang: Lang, item: DueItem) {
  const title = localizeTitle(lang, item.title, item.kind);
  return {
    title: STRINGS[lang].pushTitle,
    body: `${title} — ${whenText(lang, item.daysLeft)} (${formatDay(lang, item.dueDate)})`,
    url: itemLink(lang, item),
    tag: `${item.key}|${item.dueDate}`,
  };
}

function vapidKeys(): VapidKeys | null {
  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  const subject = env("VAPID_SUBJECT") || "mailto:support@migrahelp.org";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

async function pushToAll(admin: Admin, subs: Subscription[], payload: unknown, vapid: VapidKeys) {
  let delivered = false;
  let removed = 0;
  for (const sub of subs) {
    try {
      const status = await sendWebPush(sub, payload, vapid);
      if (status >= 200 && status < 300) delivered = true;
      else if (status === 404 || status === 410) {
        await admin.from("push_subscriptions").delete().eq("id", sub.id);
        removed += 1;
      } else console.error("push failed", status, new URL(sub.endpoint).host);
    } catch (error) {
      console.error("push error", error instanceof Error ? error.message : error);
    }
  }
  return { delivered, removed };
}

// MARK: - Test send (signed-in user)

async function sendTest(request: Request, channel: unknown) {
  const { user } = await requireUser(request);
  const admin = adminClient();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("reminder_log").select("id", { count: "exact", head: true })
    .eq("owner_id", user.id).like("item_key", "test:%").gte("sent_at", since);
  if ((count ?? 0) >= 6) return json({ error: "Слишком много тестовых отправок. Попробуйте через час." }, 429);

  const [{ data: prefs }, { data: profile }] = await Promise.all([
    admin.from("notification_prefs").select("email_enabled,locale").eq("owner_id", user.id).maybeSingle(),
    admin.from("profiles").select("preferred_language").eq("id", user.id).maybeSingle(),
  ]);
  const lang: Lang = toLang(prefs?.locale) ?? toLang(profile?.preferred_language) ?? "ru";
  const s = STRINGS[lang];
  const today = dayInZone(Date.now(), DEFAULT_TZ);
  const wantEmail = channel === "email" || channel === "all" || channel === undefined;
  const wantPush = channel === "push" || channel === "all" || channel === undefined;
  const result = { email: false, push: 0, removedSubscriptions: 0 };
  const log = (kind: "email" | "push") => admin.from("reminder_log").insert({ owner_id: user.id, item_key: `test:${crypto.randomUUID()}`, due_date: today, lead_days: 0, channel: kind });

  const email = user.email && user.email_confirmed_at && !user.email.endsWith(".invalid") ? user.email : null;
  if (wantEmail && email && prefs?.email_enabled !== false) {
    const token = await unsubscribeToken(user.id);
    const manageURL = `${siteURL()}/${lang}/reminders`;
    const html = `<!doctype html><html lang="${lang}"><body style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a">
      <h2>${escapeHTML(s.testTitle)}</h2><p>${escapeHTML(s.testBody)}</p>
      <p style="font-size:12px;color:#64748b"><a href="${manageURL}">${escapeHTML(s.manage)}</a> · <a href="${manageURL}?unsubscribe=${encodeURIComponent(token)}">${escapeHTML(s.unsubscribe)}</a></p></body></html>`;
    result.email = await sendEmail(email, s.testTitle, html, `${s.testBody}\n\n${s.manage}: ${manageURL}`, token, `reminders-test-${crypto.randomUUID()}`);
    if (result.email) await log("email");
  }

  const vapid = vapidKeys();
  if (wantPush && vapid) {
    const { data: subs } = await admin.from("push_subscriptions").select("id,owner_id,endpoint,p256dh,auth").eq("owner_id", user.id);
    for (const sub of (subs ?? []) as Subscription[]) {
      const outcome = await pushToAll(admin, [sub], { title: s.testTitle, body: s.testBody, url: `${siteURL()}/${lang}/reminders`, tag: "migrahelp-test" }, vapid);
      if (outcome.delivered) result.push += 1;
      result.removedSubscriptions += outcome.removed;
    }
    if (result.push) await log("push");
  }
  return json(result);
}

// MARK: - Unsubscribe (signed token, no sign-in needed)

async function hmacKey() {
  const secret = env("REMINDERS_UNSUBSCRIBE_SECRET") || env("REMINDERS_CRON_SECRET");
  if (!secret) throw new Error("Reminder secrets are not configured");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function unsubscribeToken(ownerID: string): Promise<string> {
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(`unsubscribe:${ownerID}`)));
  return `${ownerID}.${b64urlEncode(signature)}`;
}

async function unsubscribe(token: string) {
  const [ownerID] = token.split(".");
  if (!/^[0-9a-f-]{36}$/i.test(ownerID ?? "") || !(await safeEqual(token, await unsubscribeToken(ownerID)))) {
    return json({ error: "Invalid unsubscribe link" }, 400);
  }
  const admin = adminClient();
  const { error } = await admin.from("notification_prefs")
    .upsert({ owner_id: ownerID, email_enabled: false, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
  if (error) {
    if (error.code === "23503") return json({ unsubscribed: true }); // account no longer exists
    throw new Error("Could not update reminder settings");
  }
  return json({ unsubscribed: true });
}

// MARK: - Helpers

function recipientLang(recipient: Recipient): Lang {
  return toLang(recipient.locale) ?? toLang(recipient.preferred_language) ?? "ru";
}

function validTimeZone(value: string | null): string | null {
  if (!value) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return value; } catch { return null; }
}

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

function escapeHTML(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
