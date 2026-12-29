// CloudPayments (cloudpayments.kz merchant) helpers shared by cloudpayments-webhook, cloudpayments-cancel,
// delete-account and app-config. Docs: https://developers.cloudpayments.ru/ (API, notifications, HMAC).

/** Premium web price, e.g. PREMIUM_PRICE_KZT=2990. Returns null when missing or not a positive number. */
export function premiumPrice(): { amount: number; currency: string } | null {
  const raw = Deno.env.get("PREMIUM_PRICE_KZT")?.trim();
  const amount = raw ? Number(raw.replace(",", ".")) : NaN;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, currency: "KZT" };
}

export function cloudPaymentsPublicID(): string | null {
  return Deno.env.get("CLOUDPAYMENTS_PUBLIC_ID")?.trim() || null;
}

/** API host. The public docs list https://api.cloudpayments.ru; override if CloudPayments KZ gives another host. */
export function cloudPaymentsAPIBase(): string {
  return (Deno.env.get("CLOUDPAYMENTS_API_URL")?.trim() || "https://api.cloudpayments.ru").replace(/\/$/, "");
}

/** Web purchases are sellable when the widget can be opened with a price and the webhook can verify payments. */
export function cloudPaymentsConfigured(): boolean {
  return !!(cloudPaymentsPublicID() && Deno.env.get("CLOUDPAYMENTS_API_SECRET")?.trim() && premiumPrice());
}

/** POST to the CloudPayments API with HTTP Basic auth (login = Public ID, password = API Secret). */
export async function cloudPaymentsAPI(path: string, body: unknown): Promise<{ Success?: boolean; Message?: string | null; Model?: unknown }> {
  const publicID = cloudPaymentsPublicID();
  const secret = Deno.env.get("CLOUDPAYMENTS_API_SECRET")?.trim();
  if (!publicID || !secret) throw new Error("CloudPayments is not configured");
  const response = await fetch(`${cloudPaymentsAPIBase()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${publicID}:${secret}`)}`,
      "Content-Type": "application/json",
      "X-Request-ID": crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`CloudPayments API ${path} returned HTTP ${response.status}`);
  return payload;
}

/** Cancels a recurring subscription (POST /subscriptions/cancel {Id}). */
export async function cancelCloudPaymentsSubscription(id: string): Promise<void> {
  const result = await cloudPaymentsAPI("/subscriptions/cancel", { Id: id });
  if (result.Success !== true) {
    // An already cancelled/expired subscription is fine: nothing will be charged any more.
    const status = await subscriptionStatus(id).catch(() => null);
    if (status === "Cancelled" || status === "Expired" || status === "Rejected") return;
    throw new Error(`CloudPayments could not cancel the subscription: ${result.Message ?? "unknown error"}`);
  }
}

async function subscriptionStatus(id: string): Promise<string | null> {
  const result = await cloudPaymentsAPI("/subscriptions/get", { Id: id });
  const model = result.Model as { Status?: string } | undefined;
  return result.Success === true && typeof model?.Status === "string" ? model.Status : null;
}

/** Notification dates are "yyyy-MM-dd HH:mm:ss" in UTC; ISO strings are accepted too. */
export function parseCloudPaymentsDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text) ? `${text.replace(" ", "T")}Z` : text;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addOneMonth(date: Date): Date {
  const next = new Date(date.getTime());
  const day = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + 1);
  // 31 Jan + 1 month → last day of February, not 3 March.
  if (next.getUTCDate() < day) next.setUTCDate(0);
  return next;
}
