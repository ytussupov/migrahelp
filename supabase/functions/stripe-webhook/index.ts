import { adminClient, corsPreflight, json, requireMethod } from "../_shared/http.ts";

Deno.serve(async (request) => {
  const preflight = corsPreflight(request);
  if (preflight) return preflight;
  try {
    requireMethod(request, "POST");
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if (!secret) return json({ error: "Stripe webhook is not configured." }, 503);
    const rawBody = await request.text();
    if (!await verifySignature(rawBody, request.headers.get("stripe-signature"), secret)) {
      return json({ error: "Invalid Stripe signature." }, 400);
    }
    const event = JSON.parse(rawBody);
    if (typeof event.id !== "string" || typeof event.type !== "string") return json({ error: "Malformed Stripe event." }, 400);
    const admin = adminClient();
    const { data: prior } = await admin.from("payment_events").select("processed_at").eq("provider_event_id", event.id).maybeSingle();
    if (prior?.processed_at) return json({ received: true, duplicate: true });
    if (!prior) {
      const { error: claimError } = await admin.from("payment_events").insert({ provider_event_id: event.id, provider: "stripe", event_type: event.type });
      if (claimError && claimError.code !== "23505") throw new Error("Could not record Stripe event");
    }

    const object = event.data?.object;
    if (event.type === "checkout.session.completed" && object?.mode === "subscription" && object.subscription) {
      const subscription = await retrieveSubscription(String(object.subscription));
      await writeSubscription(subscription, object.metadata, object.client_reference_id);
    } else if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      await writeSubscription(object, object?.metadata, null);
    }

    const { error: finishError } = await admin.from("payment_events")
      .update({ processed_at: new Date().toISOString() }).eq("provider_event_id", event.id);
    if (finishError) throw new Error("Could not finalize Stripe event");
    return json({ received: true });
  } catch (error) {
    console.error("Stripe webhook failed", error);
    const status = error instanceof Response ? error.status : 500;
    const message = error instanceof Response ? await error.text() : "Webhook processing failed";
    return json({ error: message }, status);
  }
});

async function retrieveSubscription(id: string) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe secret key is missing");
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error("Could not retrieve Stripe subscription");
  return await response.json();
}

async function writeSubscription(subscription: Record<string, any>, metadata: Record<string, unknown> | null, fallbackUser: string | null) {
  const userID = typeof metadata?.user_id === "string" ? metadata.user_id : fallbackUser;
  const priceID = subscription.items?.data?.[0]?.price?.id;
  const planID = typeof metadata?.plan_id === "string" ? metadata.plan_id : resolvePlanFromPrice(priceID);
  const subscriptionID = subscription.id;
  if (!userID || typeof planID !== "string" || typeof subscriptionID !== "string") throw new Error("Subscription has no MigraHelp account metadata");
  const itemPeriodEnd = subscription.items?.data?.[0]?.current_period_end;
  const periodEnd = subscription.current_period_end ?? itemPeriodEnd;
  const admin = adminClient();
  const { error } = await admin.from("subscriptions").upsert({
    owner_id: userID,
    plan_id: planID,
    provider: "stripe",
    provider_customer_id: typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id,
    provider_subscription_id: subscriptionID,
    status: subscription.status ?? "active",
    current_period_end: typeof periodEnd === "number" ? new Date(periodEnd * 1000).toISOString() : null,
  }, { onConflict: "provider_subscription_id" });
  if (error) throw new Error("Could not update MigraHelp subscription");
}

function resolvePlanFromPrice(priceID: string | undefined): string | null {
  if (priceID && priceID === Deno.env.get("STRIPE_PRICE_PREMIUM")) return "premium";
  if (priceID && priceID === Deno.env.get("STRIPE_PRICE_PRO")) return "pro";
  if (priceID && priceID === Deno.env.get("STRIPE_PRICE_VIP")) return "vip";
  return null;
}

async function verifySignature(body: string, signatureHeader: string | null, secret: string): Promise<boolean> {
  if (!signatureHeader) return false;
  const fields = signatureHeader.split(",").map((part) => part.split("=", 2));
  const timestamp = fields.find(([key]) => key === "t")?.[1];
  const signatures = fields.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(`${timestamp}.${body}`));
  const expected = Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, "0")).join("");
  return signatures.some((provided) => constantTimeEqual(provided, expected));
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
