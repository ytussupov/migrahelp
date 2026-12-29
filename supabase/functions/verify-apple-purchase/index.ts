import { fetchAppleTransaction, saveAppleEntitlement } from "../_shared/apple.ts";
import { json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  const signed = typeof body.signed_transaction === "string" ? body.signed_transaction : "";
  const transactionID = readTransactionID(signed);
  const appleTransaction = await fetchAppleTransaction(transactionID);
  const entitlement = await saveAppleEntitlement(appleTransaction, user.id);
  return json(entitlement);
}));

function readTransactionID(jws: string): string {
  const part = jws.split(".")[1];
  if (!part || jws.length > 32_000) throw new Response("Invalid App Store transaction.", { status: 400 });
  try {
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    if (typeof payload.transactionId !== "string" || !/^\d{5,30}$/.test(payload.transactionId)) throw new Error();
    return payload.transactionId;
  } catch {
    throw new Response("Invalid App Store transaction.", { status: 400 });
  }
}
