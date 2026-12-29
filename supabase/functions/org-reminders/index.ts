// MigraHelp for business: daily HR email (Resend) + Web Push about expiring employee documents, Russian only.
//
// Requests:
//   POST + header `x-reminders-secret: <REMINDERS_CRON_SECRET>` → daily run (pg_cron `org-reminders-daily`).
//        `?dry=1` or body { dryRun: true } → full dry run, only report what would be sent.
//        Without RESEND_API_KEY only the email channel is dry; Web Push (VAPID keys) is still sent.
//   POST { test: true, org_id } with the user's bearer token (admin/owner of org_id) → test email to the caller.
//
// One grouped email per organization per day: documents whose days left reached a threshold stage (stage 0 = expired),
// each document/stage once (org_notify_log; email + push together count once). On the digest weekday the email also
// carries the weekly summary. Push goes to every subscribed member (same rule as email: owner/admin by default,
// org_notify_recipients overrides) who has a browser push subscription (public.push_subscriptions).
//
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto), REMINDERS_CRON_SECRET, RESEND_API_KEY, REMINDERS_FROM_EMAIL,
//      VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (shared with send-reminders), optional REMINDERS_SITE_URL. Deploy with verify_jwt = false (the cron call has no JWT; the test call is checked here).

import { adminClient, json, requireMethod, requireUser, safeHandler, validUUID } from "../_shared/http.ts";
import { sendWebPush, type VapidKeys } from "../send-reminders/webpush.ts";

type Admin = ReturnType<typeof adminClient>;
type Target = { org_id: string; org_name: string; thresholds: number[]; weekly_digest: boolean; digest_weekday: number; emails: string[] };
type Doc = { id: string; person_id: string; doc_type: string; number_last4: string | null; expires_at: string; full_name: string; daysLeft: number };
type Alert = Doc & { stage: number };
type Digest = { people: number; tracked: number; expired: Doc[]; soon: Doc[] };
type Subscription = { id: string; owner_id: string; endpoint: string; p256dh: string; auth: string };

const TZ = "Asia/Almaty";
const TIME_BUDGET_MS = 110_000;
const MAX_RECIPIENTS = 20;
const MAX_LINES = 60;
const encoder = new TextEncoder();

const DOC_TYPES: Record<string, string> = {
  passport: "Паспорт",
  visa: "Виза",
  student_visa: "Студенческая виза",
  work_permit: "Разрешение на работу",
  rvp: "РВП",
  residence_permit: "Вид на жительство",
  registration: "Регистрация (временная прописка)",
  iin: "ИИН",
  insurance: "Медицинская страховка",
  other: "Другой документ",
};

const env = (name: string) => Deno.env.get(name)?.trim() || "";
const siteURL = () => (env("REMINDERS_SITE_URL") || "https://www.migrahelp.org").replace(/\/+$/, "");
const dashboardURL = () => `${siteURL()}/ru/business/dashboard?tab=deadlines`;
const settingsURL = () => `${siteURL()}/ru/business/dashboard?tab=settings`;

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const url = new URL(request.url);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;

  const provided = request.headers.get("x-reminders-secret");
  if (provided !== null) {
    const cronSecret = env("REMINDERS_CRON_SECRET");
    if (!cronSecret || !(await safeEqual(provided, cronSecret))) return json({ error: "Forbidden" }, 403);
    const dry = url.searchParams.get("dry") === "1" || body.dryRun === true;
    return json(await dailyRun(adminClient(), dry, dry || !env("RESEND_API_KEY")));
  }

  if (body.test === true) return await sendTest(request, body.org_id);
  return json({ error: "Unknown action" }, 400);
}));

// MARK: - Daily run

async function dailyRun(admin: Admin, dryRun: boolean, emailDryRun: boolean) {
  const started = Date.now();
  const today = dayInZone(Date.now());
  const weekday = isoWeekday(today);
  const { data, error } = await admin.rpc("org_notify_targets");
  if (error) throw new Error(`org_notify_targets failed: ${error.message}`);
  const targets = (data ?? []) as Target[];

  const vapid = vapidKeys();
  const stats = {
    today, dryRun, emailDryRun, pushConfigured: !!vapid, organizations: targets.length, withAlerts: 0, digests: 0, emails: 0, pushes: 0,
    failed: 0, removedSubscriptions: 0, noRecipients: 0, skippedForTime: 0,
  };
  const sample: unknown[] = [];

  for (const target of targets) {
    if (Date.now() - started > TIME_BUDGET_MS) { stats.skippedForTime += 1; continue; }
    const thresholds = [...new Set((target.thresholds ?? []).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
    const maxWindow = Math.max(30, ...thresholds);
    const docs = await loadDocs(admin, target.org_id, addDays(today, maxWindow), today);

    const due: Alert[] = [];
    for (const doc of docs) {
      const stage = currentStage(doc.daysLeft, thresholds);
      if (stage !== null) due.push({ ...doc, stage });
    }
    const digestDay = target.weekly_digest && weekday === target.digest_weekday;
    const recipients = (target.emails ?? []).slice(0, MAX_RECIPIENTS);
    if (!due.length && !digestDay) continue;
    // Push only carries threshold alerts; the weekly digest is email-only.
    const subs = vapid && due.length ? await pushSubscriptions(admin, target.org_id) : [];
    const canEmail = recipients.length > 0;
    if (!canEmail && !subs.length) { stats.noRecipients += 1; continue; }

    if (dryRun) {
      if (due.length) stats.withAlerts += 1;
      if (digestDay && canEmail) stats.digests += 1;
      if (sample.length < 5) sample.push({ org_id: target.org_id, recipients: recipients.length, pushSubscriptions: subs.length, digest: digestDay, alerts: due.slice(0, 10).map(({ id, expires_at, daysLeft, stage }) => ({ id, expires_at, daysLeft, stage })) });
      continue;
    }
    // Without RESEND_API_KEY only push can go out: do not claim anything for an email-only organization.
    const sendEmails = canEmail && !emailDryRun;
    if (!sendEmails && !subs.length) { stats.noRecipients += 1; continue; }

    const alerts = await claim(admin, target.org_id, due);
    let digest: Digest | null = null;
    let digestClaimed = false;
    if (digestDay && sendEmails) {
      const { error: digestError } = await admin.from("org_notify_sends").insert({ org_id: target.org_id, kind: "digest", sent_on: today });
      digestClaimed = !digestError; // unique (org_id, sent_on): already sent today
      if (digestClaimed) digest = await buildDigest(admin, target.org_id, docs);
    }
    if (!alerts.length && !digest) continue;
    if (alerts.length) stats.withAlerts += 1;

    let delivered = 0;
    if (sendEmails) {
      const email = composeEmail(target.org_name, today, alerts, digest, false);
      for (const to of recipients) {
        if (await sendEmail(to, email, `org-${target.org_id}-${today}-${to}`)) delivered += 1; else stats.failed += 1;
        await sleep(550); // Resend default rate limit: 2 requests / second
      }
      stats.emails += delivered;
    }
    if (vapid && subs.length && alerts.length) {
      const outcome = await pushToAll(admin, subs, pushPayload(target.org_id, target.org_name, alerts), vapid);
      stats.pushes += outcome.delivered;
      stats.removedSubscriptions += outcome.removed;
      delivered += outcome.delivered;
    }
    if (delivered === 0) {
      await release(admin, target.org_id, alerts);
      if (digestClaimed) await admin.from("org_notify_sends").delete().eq("org_id", target.org_id).eq("kind", "digest").eq("sent_on", today);
    } else if (digest) stats.digests += 1;
  }

  console.log("org-reminders", JSON.stringify(stats));
  return dryRun ? { ...stats, sample } : stats;
}

/** Stage 0 = expired (or expires today); otherwise the smallest threshold ≥ days left (catches up after a missed day). */
function currentStage(daysLeft: number, thresholds: number[]): number | null {
  if (daysLeft <= 0) return 0;
  for (const threshold of thresholds) if (daysLeft <= threshold) return threshold;
  return null;
}

async function loadDocs(admin: Admin, orgID: string, until: string, today: string): Promise<Doc[]> {
  const rows: Omit<Doc, "full_name" | "daysLeft">[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("org_documents")
      .select("id,person_id,doc_type,number_last4,expires_at")
      .eq("org_id", orgID).not("expires_at", "is", null).lte("expires_at", until)
      .order("expires_at").range(from, from + 999);
    if (error) throw new Error(`org_documents failed: ${error.message}`);
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < 1000) break;
  }
  const names = new Map<string, string>();
  const personIDs = [...new Set(rows.map((row) => row.person_id))];
  for (let index = 0; index < personIDs.length; index += 200) {
    const { data } = await admin.from("org_people").select("id,full_name").in("id", personIDs.slice(index, index + 200));
    for (const person of (data ?? []) as { id: string; full_name: string }[]) names.set(person.id, person.full_name);
  }
  return rows.map((row) => ({ ...row, full_name: names.get(row.person_id) ?? "—", daysLeft: daysBetween(today, row.expires_at) }));
}

async function buildDigest(admin: Admin, orgID: string, docs: Doc[]): Promise<Digest> {
  const [people, tracked] = await Promise.all([
    admin.from("org_people").select("id", { count: "exact", head: true }).eq("org_id", orgID),
    admin.from("org_documents").select("id", { count: "exact", head: true }).eq("org_id", orgID).not("expires_at", "is", null),
  ]);
  return {
    people: people.count ?? 0,
    tracked: tracked.count ?? 0,
    expired: docs.filter((doc) => doc.daysLeft < 0),
    soon: docs.filter((doc) => doc.daysLeft >= 0 && doc.daysLeft <= 30),
  };
}

/** Inserts log rows first (unique constraint) and returns only the alerts not sent before. */
async function claim(admin: Admin, orgID: string, items: Alert[]): Promise<Alert[]> {
  if (!items.length) return [];
  const claimed = new Set<string>();
  for (let index = 0; index < items.length; index += 500) {
    const rows = items.slice(index, index + 500).map((item) => ({ org_id: orgID, document_id: item.id, stage: item.stage }));
    const { data, error } = await admin.from("org_notify_log")
      .upsert(rows, { onConflict: "org_id,document_id,stage", ignoreDuplicates: true })
      .select("document_id,stage");
    if (error) { console.error("org_notify_log claim failed", error.message); continue; }
    for (const row of (data ?? []) as { document_id: string; stage: number }[]) claimed.add(`${row.document_id}|${row.stage}`);
  }
  return items.filter((item) => claimed.has(`${item.id}|${item.stage}`));
}

async function release(admin: Admin, orgID: string, items: Alert[]) {
  for (const item of items) {
    await admin.from("org_notify_log").delete().eq("org_id", orgID).eq("document_id", item.id).eq("stage", item.stage);
  }
}

// MARK: - Web Push

function vapidKeys(): VapidKeys | null {
  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  const subject = env("VAPID_SUBJECT") || "mailto:support@migrahelp.org";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

/** Browser subscriptions of the members who get this organization's notifications (same default rule as emails). */
async function pushSubscriptions(admin: Admin, orgID: string): Promise<Subscription[]> {
  const [{ data: members, error }, { data: choices }] = await Promise.all([
    admin.from("organization_members").select("user_id,role").eq("org_id", orgID),
    admin.from("org_notify_recipients").select("user_id,enabled").eq("org_id", orgID),
  ]);
  if (error) { console.error("organization_members failed", error.message); return []; }
  const choice = new Map(((choices ?? []) as { user_id: string; enabled: boolean }[]).map((row) => [row.user_id, row.enabled]));
  const userIDs = ((members ?? []) as { user_id: string; role: string }[])
    .filter((member) => choice.get(member.user_id) ?? (member.role === "owner" || member.role === "admin"))
    .map((member) => member.user_id)
    .slice(0, MAX_RECIPIENTS);
  if (!userIDs.length) return [];
  const { data: subs } = await admin.from("push_subscriptions").select("id,owner_id,endpoint,p256dh,auth").in("owner_id", userIDs);
  return (subs ?? []) as Subscription[];
}

function pushPayload(orgID: string, orgName: string, alerts: Alert[]) {
  const expired = alerts.filter((item) => item.daysLeft < 0).length;
  const soon = alerts.length - expired;
  const parts: string[] = [];
  if (soon) parts.push(plural(soon, "документ истекает", "документа истекают", "документов истекают"));
  if (expired) parts.push(soon ? plural(expired, "просрочен", "просрочены", "просрочено") : plural(expired, "документ просрочен", "документа просрочены", "документов просрочено"));
  return { title: "MigraHelp: сроки документов", body: `${parts.join(", ")} — ${orgName}`, url: dashboardURL(), tag: `org-${orgID}` };
}

/** Sends to every subscription; removes the ones the push service reports as gone. Returns the delivered count. */
async function pushToAll(admin: Admin, subs: Subscription[], payload: unknown, vapid: VapidKeys) {
  let delivered = 0;
  let removed = 0;
  for (const sub of subs) {
    try {
      const status = await sendWebPush(sub, payload, vapid);
      if (status >= 200 && status < 300) delivered += 1;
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

// MARK: - Test email (signed-in admin/owner)

async function sendTest(request: Request, orgID: unknown) {
  const { user } = await requireUser(request);
  if (!validUUID(orgID)) return json({ error: "Укажите организацию." }, 400);
  const admin = adminClient();
  const { data: member } = await admin.from("organization_members").select("role").eq("org_id", orgID).eq("user_id", user.id).maybeSingle();
  if (!member || (member.role !== "owner" && member.role !== "admin")) return json({ error: "Тестовое письмо может отправить только администратор организации." }, 403);

  const email = user.email && user.email_confirmed_at && !user.email.endsWith(".invalid") ? user.email : null;
  if (!email) return json({ error: "У вашего аккаунта нет подтверждённого email." }, 400);
  if (!env("RESEND_API_KEY")) return json({ error: "Отправка писем пока не настроена на сервере. Попробуйте позже." }, 503);

  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("org_notify_sends").select("id", { count: "exact", head: true })
    .eq("org_id", orgID).eq("kind", "test").gte("sent_at", since);
  if ((count ?? 0) >= 5) return json({ error: "Слишком много тестовых писем. Попробуйте через час." }, 429);

  const { data: org } = await admin.from("organizations").select("name").eq("id", orgID).maybeSingle();
  const today = dayInZone(Date.now());
  const docs = await loadDocs(admin, orgID, addDays(today, 30), today);
  const digest = await buildDigest(admin, orgID, docs);
  const message = composeEmail(org?.name ?? "MigraHelp", today, [], digest, true);
  const sent = await sendEmail(email, message, `org-test-${crypto.randomUUID()}`);
  if (!sent) return json({ error: "Не удалось отправить письмо. Попробуйте позже." }, 502);
  await admin.from("org_notify_sends").insert({ org_id: orgID, kind: "test", sent_on: today, user_id: user.id });
  return json({ sent: true, to: email });
}

// MARK: - Email

type Message = { subject: string; html: string; text: string };

function composeEmail(orgName: string, today: string, alerts: Alert[], digest: Digest | null, test: boolean): Message {
  const expiredCount = alerts.filter((item) => item.daysLeft < 0).length;
  const subject = test
    ? `Тестовое письмо: сроки документов — ${orgName}`
    : alerts.length
      ? expiredCount
        ? `${orgName}: ${plural(expiredCount, "документ истёк", "документа истекли", "документов истекли")}${alerts.length > expiredCount ? ` и ещё ${alerts.length - expiredCount} скоро истекают` : ""}`
        : `${orgName}: ${plural(alerts.length, "документ скоро истекает", "документа скоро истекают", "документов скоро истекают")}`
      : `${orgName}: еженедельная сводка по документам`;

  const sections: string[] = [];
  const textSections: string[] = [];
  if (test) {
    sections.push(paragraph("Это тестовое письмо. Так будут выглядеть уведомления о сроках документов ваших сотрудников. Ниже — текущее состояние."));
    textSections.push("Это тестовое письмо. Так будут выглядеть уведомления о сроках документов ваших сотрудников.");
  }
  if (alerts.length) {
    sections.push(heading("Требуют внимания"), table(alerts));
    textSections.push("Требуют внимания:", ...textLines(alerts));
  }
  if (digest) {
    const stats = [
      ["Людей в списке", String(digest.people)],
      ["Документов со сроком", String(digest.tracked)],
      ["Просрочено", String(digest.expired.length)],
      ["Истекают в ближайшие 30 дней", String(digest.soon.length)],
    ];
    sections.push(heading(test ? "Сводка" : "Еженедельная сводка"), statsBlock(stats));
    textSections.push("", test ? "Сводка:" : "Еженедельная сводка:", ...stats.map(([label, value]) => `${label}: ${value}`));
    if (digest.expired.length) {
      sections.push(heading("Просроченные документы"), table(digest.expired));
      textSections.push("", "Просроченные документы:", ...textLines(digest.expired));
    }
    if (digest.soon.length) {
      sections.push(heading("Истекают в ближайшие 30 дней"), table(digest.soon));
      textSections.push("", "Истекают в ближайшие 30 дней:", ...textLines(digest.soon));
    }
    if (!digest.expired.length && !digest.soon.length) {
      sections.push(paragraph("Просроченных документов нет, в ближайшие 30 дней ничего не истекает."));
      textSections.push("Просроченных документов нет, в ближайшие 30 дней ничего не истекает.");
    }
  }

  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:16px;padding:24px">
      <tr><td style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2563eb">MigraHelp для бизнеса</td></tr>
      <tr><td style="font-size:22px;font-weight:700;color:#0f172a;padding-top:6px">${esc(orgName)}</td></tr>
      <tr><td style="font-size:13px;color:#64748b;padding-top:2px">Сроки документов сотрудников на ${esc(formatDate(today))}</td></tr>
      ${sections.map((section) => `<tr><td>${section}</td></tr>`).join("\n")}
      <tr><td style="padding:22px 0 8px"><a href="${dashboardURL()}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:12px">Открыть сроки в кабинете</a></td></tr>
      <tr><td style="font-size:12px;color:#64748b;padding-top:8px">Даты взяты из данных, которые внесла ваша организация. Проверяйте сроки по оригиналам документов.</td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px"><tr><td style="font-size:12px;color:#64748b;padding:16px 8px;text-align:center">
      Вы получили это письмо как получатель уведомлений организации «${esc(orgName)}» в MigraHelp.<br>
      <a href="${settingsURL()}" style="color:#2563eb">Настроить или отключить уведомления</a>
    </td></tr></table>
  </td></tr></table>
</body></html>`;
  const text = [
    `MigraHelp для бизнеса — ${orgName}`,
    `Сроки документов сотрудников на ${formatDate(today)}`,
    "",
    ...textSections,
    "",
    `Открыть сроки в кабинете: ${dashboardURL()}`,
    "",
    `Настроить или отключить уведомления: ${settingsURL()}`,
  ].join("\n");
  return { subject, html, text };
}

const heading = (value: string) => `<div style="font-size:16px;font-weight:700;color:#0f172a;padding:20px 0 6px">${esc(value)}</div>`;
const paragraph = (value: string) => `<div style="font-size:14px;color:#334155;padding:14px 0 0">${esc(value)}</div>`;

function statsBlock(stats: string[][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stats.map(([label, value]) =>
    `<tr><td style="padding:6px 0;font-size:14px;color:#334155;border-bottom:1px solid #e5e7eb">${esc(label)}</td><td align="right" style="padding:6px 0;font-size:14px;font-weight:700;color:#0f172a;border-bottom:1px solid #e5e7eb">${esc(value)}</td></tr>`).join("")}</table>`;
}

function table(items: Doc[]) {
  const shown = items.slice(0, MAX_LINES);
  const rows = shown.map((item) => {
    const urgent = item.daysLeft <= 7;
    const number = item.number_last4 ? ` · …${esc(item.number_last4)}` : "";
    return `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e7eb">
      <div style="font-size:15px;font-weight:600;color:#0f172a">${esc(item.full_name)}</div>
      <div style="font-size:13px;color:#64748b;margin-top:2px">${esc(docTitle(item.doc_type))}${number}</div>
    </td><td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #e5e7eb;white-space:nowrap">
      <div style="font-size:13px;color:#334155">${esc(formatDate(item.expires_at))}</div>
      <div style="font-size:13px;font-weight:700;color:${urgent ? "#dc2626" : "#d97706"}">${esc(whenText(item.daysLeft))}</div>
    </td></tr>`;
  }).join("");
  const more = items.length > shown.length
    ? `<tr><td colspan="2" style="padding:10px 0;font-size:13px;color:#64748b">И ещё ${items.length - shown.length} — смотрите в кабинете.</td></tr>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}${more}</table>`;
}

function textLines(items: Doc[]) {
  const lines = items.slice(0, MAX_LINES).map((item) => `• ${item.full_name} — ${docTitle(item.doc_type)}${item.number_last4 ? ` (…${item.number_last4})` : ""}: ${formatDate(item.expires_at)}, ${whenText(item.daysLeft)}`);
  if (items.length > MAX_LINES) lines.push(`И ещё ${items.length - MAX_LINES} — смотрите в кабинете.`);
  return lines;
}

async function sendEmail(to: string, message: Message, idempotencyKey: string): Promise<boolean> {
  const apiKey = env("RESEND_API_KEY");
  if (!apiKey) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.length > 200 ? `org-${await sha256(idempotencyKey)}` : idempotencyKey,
      },
      body: JSON.stringify({
        from: env("REMINDERS_FROM_EMAIL") || "MigraHelp <reminders@migrahelp.org>",
        to: [to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: { "List-Unsubscribe": `<${settingsURL()}>` },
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

const docTitle = (id: string) => DOC_TYPES[id] ?? DOC_TYPES.other;

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10, mod100 = n % 100;
  const word = mod10 === 1 && mod100 !== 11 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
  return `${n} ${word}`;
}

function whenText(daysLeft: number) {
  if (daysLeft < 0) return `просрочен ${plural(-daysLeft, "день", "дня", "дней")} назад`;
  if (daysLeft === 0) return "истекает сегодня";
  if (daysLeft === 1) return "истекает завтра";
  return `осталось ${plural(daysLeft, "день", "дня", "дней")}`;
}

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}

function dayInZone(millis: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(millis));
}

const toUTC = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const daysBetween = (from: string, to: string) => Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
const addDays = (iso: string, days: number) => new Date(toUTC(iso) + days * 86_400_000).toISOString().slice(0, 10);
/** ISO weekday: 1 = Monday … 7 = Sunday. */
const isoWeekday = (iso: string) => ((new Date(toUTC(iso)).getUTCDay() + 6) % 7) + 1;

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
