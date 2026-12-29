import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";
import { cancelCloudPaymentsSubscription } from "../_shared/cloudpayments.ts";

/**
 * Signed-in user cancels their own CloudPayments (website) Premium subscription. Renewal stops at once;
 * access continues until current_period_end (the row stays "active" with cancel_at_period_end = true).
 */
Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const admin = adminClient();
  const { data: row, error } = await admin.from("subscriptions")
    .select("provider_subscription_id,status,current_period_end,cancel_at_period_end")
    .eq("owner_id", user.id).eq("provider", "cloudpayments").maybeSingle();
  if (error) throw new Error("Could not read your subscription.");
  if (!row || !["active", "trialing", "past_due"].includes(row.status)) {
    return json({ error: "Активная веб-подписка не найдена." }, 404);
  }
  if (row.cancel_at_period_end) return json({ canceled: true, current_period_end: row.current_period_end });

  if (row.provider_subscription_id) {
    try {
      await cancelCloudPaymentsSubscription(row.provider_subscription_id);
    } catch (cancelError) {
      console.error("CloudPayments cancellation failed", cancelError);
      return json({ error: "Не удалось отменить подписку. Попробуйте позже или напишите в поддержку." }, 502);
    }
  } else {
    // The Pay notification arrived but the Recurrent one (with the subscription Id) has not yet; nothing to cancel remotely.
    console.warn("CloudPayments subscription has no Id yet; marking cancelled locally", { owner: user.id });
  }

  const paidUntil = row.current_period_end ? new Date(row.current_period_end) : null;
  const keepsAccess = row.status !== "past_due" && !!paidUntil && paidUntil.getTime() > Date.now();
  const { error: rpcError } = await admin.rpc("upsert_cloudpayments_subscription", {
    p_owner_id: user.id,
    p_subscription_id: null,
    p_customer_id: null,
    p_status: keepsAccess ? "active" : "canceled",
    p_period_end: null,
    p_cancel_at_period_end: true,
    p_canceled_at: new Date().toISOString(),
  });
  if (rpcError) throw new Error("Subscription was cancelled, but its status could not be saved. Contact support.");
  return json({ canceled: true, current_period_end: row.current_period_end });
}));
