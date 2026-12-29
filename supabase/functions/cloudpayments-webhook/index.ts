import { adminClient, corsPreflight, json, validUUID } from "../_shared/http.ts";
import { addOneMonth, parseCloudPaymentsDate, premiumPrice } from "../_shared/cloudpayments.ts";

/**
 * CloudPayments notifications (https://developers.cloudpayments.ru/#uvedomleniya), one URL per type:
 *   …/functions/v1/cloudpayments-webhook?type=check|pay|fail|recurrent|cancel|refund|confirm
 * Configure them in the merchant cabinet with HTTP method POST (form-urlencoded or JSON both work).
 * Every request is authenticated by HMAC-SHA256 of the raw body with the API Secret (Content-HMAC / X-Content-HMAC).
 * Responses: {"code":0} = OK; Check may also answer 11 (unknown AccountId), 12 (wrong amount), 13 (rejected).
 */

type Fields = Record<string, unknown>;
type Admin = ReturnType<typeof adminClient>;
const OK = { code: 0 };
const AMOUNT_EPSILON = 0.01;

Deno.serve(async (request) => {
  const preflight = corsPreflight(request);
  if (preflight) return preflight;
  try {
    if (request.method !== "POST") return json({ error: "Use POST notifications." }, 405);
    const secret = Deno.env.get("CLOUDPAYMENTS_API_SECRET")?.trim();
    if (!secret) return json({ error: "CloudPayments webhook is not configured." }, 503);
    const rawBody = await request.text();
    if (!await verifyHMAC(rawBody, request.headers, secret)) {
      console.warn("CloudPayments notification with an invalid HMAC was rejected");
      return json({ error: "Invalid HMAC." }, 401);
    }
    const type = (new URL(request.url).searchParams.get("type") ?? "").toLowerCase();
    const fields = parseBody(rawBody, request.headers.get("content-type"));
    const admin = adminClient();

    switch (type) {
      case "check": return json({ code: await checkPayment(fields, admin) });
      case "pay": return await once(admin, `pay:${str(fields.TransactionId)}`, "pay", () => handlePay(fields, admin));
      case "recurrent": {
        const key = ["recurrent", str(fields.Id), str(fields.Status), str(fields.SuccessfulTransactionsNumber), str(fields.FailedTransactionsNumber)].join(":");
        return await once(admin, key, "recurrent", () => handleRecurrent(fields, admin));
      }
      case "fail":
        return await once(admin, `fail:${str(fields.TransactionId)}`, "fail", () => {
          console.log("CloudPayments payment failed", { transaction: str(fields.TransactionId), account: str(fields.AccountId),
            subscription: str(fields.SubscriptionId), reason: str(fields.Reason), reasonCode: str(fields.ReasonCode) });
          return Promise.resolve();
        });
      case "cancel": case "refund": case "confirm":
        // Single-stage "charge" payments: a refund does not revoke access automatically; support handles it.
        return await once(admin, `${type}:${str(fields.TransactionId)}`, type, () => {
          console.log(`CloudPayments ${type} notification`, { transaction: str(fields.TransactionId), account: str(fields.AccountId), amount: str(fields.Amount) });
          return Promise.resolve();
        });
      default:
        return json({ error: "Unknown notification type. Add ?type=check|pay|fail|recurrent|cancel to the URL." }, 400);
    }
  } catch (error) {
    // A non-zero answer makes CloudPayments retry Pay/Recurrent notifications later.
    console.error("CloudPayments webhook failed", error);
    return json({ code: 13, error: "Webhook processing failed" }, 500);
  }
});

// MARK: - Check

/** Approves a payment before the card is charged. */
async function checkPayment(fields: Fields, admin: Admin): Promise<number> {
  const price = premiumPrice();
  if (!price) return 13;
  const ownerID = str(fields.AccountId);
  if (!validUUID(ownerID) || !await userExists(admin, ownerID)) return 11;
  const current = await cloudPaymentsRow(admin, ownerID);
  const renewal = isRenewal(fields, current);
  if (!amountMatches(fields, price, renewal)) return 12;
  // Avoid a second, parallel subscription when the account already has Premium (web or App Store).
  // Scheduled charges of a subscription always carry SubscriptionId and are never blocked here.
  if (!str(fields.SubscriptionId) && await hasActivePremium(admin, ownerID)) return 13;
  return 0;
}

// MARK: - Pay

async function handlePay(fields: Fields, admin: Admin): Promise<void> {
  const ownerID = str(fields.AccountId);
  const transaction = str(fields.TransactionId);
  if (!validUUID(ownerID) || !await userExists(admin, ownerID)) {
    console.error("CloudPayments Pay for an unknown account; refund it manually", { transaction, account: ownerID });
    return;
  }
  const status = str(fields.Status);
  if (status && status !== "Completed") {
    console.warn("CloudPayments Pay is not completed (two-stage payments are not used); ignored", { transaction, status });
    return;
  }
  const price = premiumPrice();
  const current = await cloudPaymentsRow(admin, ownerID);
  const renewal = isRenewal(fields, current);
  if (!price || !amountMatches(fields, price, renewal)) {
    console.error("CloudPayments Pay amount/currency does not match Premium; access not granted", {
      transaction, account: ownerID, amount: str(fields.Amount), currency: str(fields.Currency),
    });
    return;
  }
  const paidAt = parseCloudPaymentsDate(fields.DateTime) ?? new Date();
  const subscriptionID = str(fields.SubscriptionId) || null;
  await upsert(admin, {
    owner: ownerID,
    subscription: subscriptionID,
    status: "active",
    periodEnd: addOneMonth(paidAt),
    // A new subscription clears an earlier cancellation; a renewal keeps whatever the owner chose.
    cancelAtPeriodEnd: renewal ? null : false,
    canceledAt: null,
  });
}

// MARK: - Recurrent (subscription status changes)

async function handleRecurrent(fields: Fields, admin: Admin): Promise<void> {
  const subscriptionID = str(fields.Id);
  const ownerID = str(fields.AccountId);
  const status = str(fields.Status);
  if (!subscriptionID || !validUUID(ownerID) || !await userExists(admin, ownerID)) {
    console.error("CloudPayments Recurrent for an unknown account", { subscription: subscriptionID, account: ownerID, status });
    return;
  }
  const current = await cloudPaymentsRow(admin, ownerID);
  const storedID = current?.provider_subscription_id ?? null;
  if (storedID && storedID !== subscriptionID && status !== "Active") {
    // A late notification about an older subscription must not touch the current one.
    console.log("CloudPayments Recurrent for a replaced subscription ignored", { subscription: subscriptionID, status });
    return;
  }
  const next = parseCloudPaymentsDate(fields.NextTransactionDate);
  const storedEnd = current?.current_period_end ? new Date(current.current_period_end) : null;
  const paidUntilFuture = !!storedEnd && storedEnd.getTime() > Date.now();

  switch (status) {
    case "Active":
      await upsert(admin, { owner: ownerID, subscription: subscriptionID, status: "active", periodEnd: next, cancelAtPeriodEnd: false, canceledAt: null });
      return;
    case "PastDue":
      // One or two failed renewal attempts; CloudPayments keeps retrying. Access pauses until a Pay arrives.
      await upsert(admin, { owner: ownerID, subscription: subscriptionID, status: "past_due", periodEnd: null, cancelAtPeriodEnd: null, canceledAt: null });
      return;
    case "Cancelled":
    case "Expired":
      // Paid time is kept: the row stays "active" until current_period_end, then every premium check expires it.
      await upsert(admin, {
        owner: ownerID, subscription: subscriptionID, status: paidUntilFuture ? "active" : "canceled",
        periodEnd: null, cancelAtPeriodEnd: true, canceledAt: new Date(),
      });
      return;
    case "Rejected":
      // Three failed attempts in a row: CloudPayments stopped the subscription.
      await upsert(admin, { owner: ownerID, subscription: subscriptionID, status: "unpaid", periodEnd: null, cancelAtPeriodEnd: true, canceledAt: new Date() });
      return;
    default:
      console.warn("Unknown CloudPayments subscription status", { subscription: subscriptionID, status });
  }
}

// MARK: - Helpers

type CloudPaymentsRow = { provider_subscription_id: string | null; status: string; current_period_end: string | null };

async function cloudPaymentsRow(admin: Admin, ownerID: string): Promise<CloudPaymentsRow | null> {
  const { data, error } = await admin.from("subscriptions")
    .select("provider_subscription_id,status,current_period_end")
    .eq("owner_id", ownerID).eq("provider", "cloudpayments").maybeSingle();
  if (error) throw new Error("Could not read the CloudPayments subscription");
  return data as CloudPaymentsRow | null;
}

/**
 * A scheduled charge of the account's subscription (renewal), not a new purchase: the SubscriptionId is the one we
 * stored, or we have a CloudPayments row whose subscription Id has not been learned yet.
 */
function isRenewal(fields: Fields, current: CloudPaymentsRow | null): boolean {
  const subscriptionID = str(fields.SubscriptionId);
  if (!subscriptionID || !current) return false;
  return !current.provider_subscription_id || subscriptionID === current.provider_subscription_id;
}

/**
 * New purchases must pay exactly PREMIUM_PRICE_KZT. Renewals of a known subscription may not be cheaper than the
 * current price (stops a tampered widget call from creating a cheaper recurring amount).
 */
function amountMatches(fields: Fields, price: { amount: number; currency: string }, renewal: boolean): boolean {
  const amount = Number(str(fields.Amount).replace(",", "."));
  if (str(fields.Currency).toUpperCase() !== price.currency || !Number.isFinite(amount)) return false;
  return renewal ? amount >= price.amount - AMOUNT_EPSILON : Math.abs(amount - price.amount) < AMOUNT_EPSILON;
}

async function hasActivePremium(admin: Admin, ownerID: string): Promise<boolean> {
  const { data, error } = await admin.from("subscriptions").select("plan_id")
    .eq("owner_id", ownerID).in("status", ["active", "trialing"])
    // Free Premium (7-day trial, referral weeks) must not block buying the paid subscription.
    .not("provider", "in", "(trial,referral)")
    .or("current_period_end.is.null,current_period_end.gt." + new Date().toISOString())
    .limit(1);
  if (error) throw new Error("Could not read subscriptions");
  return (data ?? []).some((row) => row.plan_id !== "free");
}

async function userExists(admin: Admin, ownerID: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.getUserById(ownerID);
  return !error && !!data.user;
}

async function upsert(admin: Admin, row: {
  owner: string; subscription: string | null; status: string | null; periodEnd: Date | null;
  cancelAtPeriodEnd: boolean | null; canceledAt: Date | null;
}): Promise<void> {
  const { error } = await admin.rpc("upsert_cloudpayments_subscription", {
    p_owner_id: row.owner,
    p_subscription_id: row.subscription,
    p_customer_id: null,
    p_status: row.status,
    p_period_end: row.periodEnd?.toISOString() ?? null,
    p_cancel_at_period_end: row.cancelAtPeriodEnd,
    p_canceled_at: row.canceledAt?.toISOString() ?? null,
  });
  if (error) throw new Error(`Could not update the CloudPayments subscription: ${error.message}`);
}

/** Processes a notification once (payment_events, same table as Stripe); retries of a processed one just return OK. */
async function once(admin: Admin, key: string, eventType: string, work: () => Promise<void>): Promise<Response> {
  if (/:(:|$)/.test(key)) return json({ error: "Notification is missing its identifier." }, 400);
  const eventID = `cloudpayments:${key}`;
  const { data: prior, error: readError } = await admin.from("payment_events").select("processed_at").eq("provider_event_id", eventID).maybeSingle();
  if (readError) throw new Error("Could not read payment events");
  if (prior?.processed_at) return json(OK);
  if (!prior) {
    const { error: claimError } = await admin.from("payment_events").insert({ provider_event_id: eventID, provider: "cloudpayments", event_type: eventType });
    if (claimError && claimError.code !== "23505") throw new Error("Could not record CloudPayments event");
  }
  await work();
  const { error: finishError } = await admin.from("payment_events")
    .update({ processed_at: new Date().toISOString() }).eq("provider_event_id", eventID);
  if (finishError) throw new Error("Could not finalize CloudPayments event");
  return json(OK);
}

function parseBody(raw: string, contentType: string | null): Fields {
  if ((contentType ?? "").includes("application/json") || raw.trimStart().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed as Fields : {};
    } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

function str(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

// MARK: - HMAC

/**
 * Content-HMAC is computed from the raw (URL-encoded) body, X-Content-HMAC from the URL-decoded body;
 * both are base64(HMAC-SHA256(body, API Secret)). Either valid header authenticates the request.
 */
async function verifyHMAC(rawBody: string, headers: Headers, secret: string): Promise<boolean> {
  const contentHMAC = headers.get("content-hmac")?.trim();
  const decodedHMAC = headers.get("x-content-hmac")?.trim();
  if (!contentHMAC && !decodedHMAC) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sign = async (message: string) => {
    const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
  };
  if (contentHMAC && constantTimeEqual(contentHMAC, await sign(rawBody))) return true;
  if (decodedHMAC) {
    const candidates = new Set([rawBody]);
    for (const plusAsSpace of [false, true]) {
      try { candidates.add(decodeURIComponent(plusAsSpace ? rawBody.replace(/\+/g, " ") : rawBody)); } catch { /* malformed escape */ }
    }
    for (const candidate of candidates) {
      if (constantTimeEqual(decodedHMAC, await sign(candidate))) return true;
    }
  }
  return false;
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let mismatch = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) mismatch |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return mismatch === 0;
}
