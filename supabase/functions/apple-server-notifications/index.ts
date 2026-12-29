import { decodeApplePayload, fetchAppleTransaction, saveAppleEntitlement } from "../_shared/apple.ts";
import { adminClient, json, requireMethod, safeHandler } from "../_shared/http.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const expectedToken = Deno.env.get("APPLE_NOTIFICATION_TOKEN");
  const suppliedToken = new URL(request.url).searchParams.get("token");
  if (!expectedToken || !suppliedToken || !constantTimeEqual(expectedToken, suppliedToken)) {
    return json({ error: "Unauthorized App Store notification." }, 401);
  }
  const body = await request.json();
  if (typeof body.signedPayload !== "string" || body.signedPayload.length > 100_000) {
    return json({ error: "Invalid App Store notification." }, 400);
  }
  // The transaction identifier is only used to query Apple's authenticated Server API;
  // entitlement fields are taken from Apple's response, never from this notification.
  const notification = decodeApplePayload(body.signedPayload);
  const notificationID = notification.notificationUUID;
  const data = notification.data as Record<string, unknown> | undefined;
  if (typeof data?.signedTransactionInfo !== "string") return json({ received: true });
  const signedTransaction = data.signedTransactionInfo;
  const transactionPayload = decodeApplePayload(signedTransaction);
  const transactionID = transactionPayload.transactionId;
  if (typeof transactionID !== "string" || !/^\d{5,30}$/.test(transactionID)) return json({ received: true });
  const admin = adminClient();
  const eventID = typeof notificationID === "string" && /^[A-Za-z0-9-]{8,100}$/.test(notificationID)
    ? `apple:${notificationID}`
    : `apple-tx:${transactionID}:${String(notification.notificationType ?? "unknown")}`;
  const { data: prior } = await admin.from("payment_events").select("processed_at").eq("provider_event_id", eventID).maybeSingle();
  if (prior?.processed_at) return json({ received: true, duplicate: true });
  if (!prior) {
    const { error } = await admin.from("payment_events").insert({ provider_event_id: eventID, provider: "apple", event_type: String(notification.notificationType ?? "unknown") });
    if (error && error.code !== "23505") throw new Error("Could not record App Store notification");
  }
  const transaction = await fetchAppleTransaction(transactionID);
  await saveAppleEntitlement(transaction);
  await admin.from("payment_events").update({ processed_at: new Date().toISOString() }).eq("provider_event_id", eventID);
  return json({ received: true });
}));

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index++) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}
