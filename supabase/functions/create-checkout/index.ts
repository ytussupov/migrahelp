import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";

// Premium is the plan sold on the website; pro/vip stay for existing price configurations.
const PLAN_PRICE_ENV: Record<string, string> = { premium: "STRIPE_PRICE_PREMIUM", pro: "STRIPE_PRICE_PRO", vip: "STRIPE_PRICE_VIP" };

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  const planID = typeof body.plan_id === "string" ? body.plan_id : "";
  const priceEnv = PLAN_PRICE_ENV[planID];
  const priceID = priceEnv ? Deno.env.get(priceEnv) : null;
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webURL = Deno.env.get("MIGRAHELP_WEB_URL");
  if (!priceID || !stripeKey || !webURL) return json({ error: "This plan is not available for purchase yet." }, 503);

  const admin = adminClient();
  const { data: profile } = await admin.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const form = new URLSearchParams();
  form.set("mode", "subscription");
  form.set("line_items[0][price]", priceID);
  form.set("line_items[0][quantity]", "1");
  form.set("client_reference_id", user.id);
  form.set("success_url", `${webURL.replace(/\/$/, "")}/billing/success?session_id={CHECKOUT_SESSION_ID}`);
  form.set("cancel_url", `${webURL.replace(/\/$/, "")}/billing/cancelled`);
  form.set("metadata[user_id]", user.id);
  form.set("metadata[plan_id]", planID);
  form.set("subscription_data[metadata][user_id]", user.id);
  form.set("subscription_data[metadata][plan_id]", planID);
  if (user.email) form.set("customer_email", user.email);
  if (profile?.display_name) form.set("subscription_data[description]", `MigraHelp ${planID} - ${profile.display_name}`);

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const result = await response.json();
  if (!response.ok || typeof result.url !== "string") {
    console.error("Stripe Checkout session creation failed", response.status, result.error?.message);
    return json({ error: "Could not start secure checkout." }, 502);
  }
  return json({ url: result.url, session_id: result.id });
}));
