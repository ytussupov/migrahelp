import { adminClient } from "./http.ts";

const PRODUCTS: Record<string, string> = {
  "com.migrahelp.ios.pro.monthly": "pro",
  "com.migrahelp.ios.vip.monthly": "vip",
};

export type AppleTransaction = {
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  bundleId: string;
  appAccountToken?: string;
  expiresDate?: number;
  revocationDate?: number;
};

export function decodeApplePayload(jws: string): Record<string, unknown> {
  const segment = jws.split(".")[1];
  if (!segment) throw new Error("Malformed Apple signed data");
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")), (char) => char.charCodeAt(0));
  const value = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || typeof value !== "object") throw new Error("Malformed Apple signed data");
  return value as Record<string, unknown>;
}

export async function fetchAppleTransaction(transactionID: string): Promise<AppleTransaction> {
  const token = await createAppStoreToken();
  const bundleID = Deno.env.get("APPLE_BUNDLE_ID") ?? "com.migrahelp.ios";
  let response = await fetch(`https://api.storekit.itunes.apple.com/inApps/v1/transactions/${encodeURIComponent(transactionID)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 404 || response.status === 400) {
    response = await fetch(`https://api.storekit-sandbox.itunes.apple.com/inApps/v1/transactions/${encodeURIComponent(transactionID)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
  if (!response.ok) throw new Error("Apple could not verify this transaction");
  const result = await response.json();
  if (typeof result.signedTransactionInfo !== "string") throw new Error("Apple returned no signed transaction");
  const payload = decodeApplePayload(result.signedTransactionInfo);
  const transaction = payload as unknown as AppleTransaction;
  if (transaction.transactionId !== transactionID || transaction.bundleId !== bundleID || !PRODUCTS[transaction.productId]) {
    throw new Error("Apple transaction does not match this app or a known subscription");
  }
  return transaction;
}

export async function saveAppleEntitlement(transaction: AppleTransaction, expectedUserID?: string) {
  const ownerID = transaction.appAccountToken;
  if (!ownerID || (expectedUserID && ownerID.toLowerCase() !== expectedUserID.toLowerCase())) {
    throw new Error("Apple transaction is not linked to the signed-in MigraHelp account");
  }
  const planID = PRODUCTS[transaction.productId];
  if (!planID) throw new Error("Unknown Apple subscription product");
  if (typeof transaction.expiresDate !== "number" || !Number.isFinite(transaction.expiresDate)) {
    throw new Error("Apple transaction has no subscription expiration date");
  }
  const now = Date.now();
  const expiration = new Date(transaction.expiresDate).toISOString();
  const status = transaction.revocationDate ? "revoked" : transaction.expiresDate <= now ? "expired" : "active";
  const admin = adminClient();
  const { error } = await admin.rpc("upsert_apple_subscription", {
    p_owner_id: ownerID,
    p_plan_id: planID,
    p_subscription_id: `apple:${transaction.originalTransactionId}`,
    p_status: status,
    p_period_end: expiration,
  });
  if (error) throw new Error("Could not save verified Apple subscription");
  return { plan_id: planID, status, current_period_end: expiration };
}

async function createAppStoreToken(): Promise<string> {
  const issuer = Deno.env.get("APPLE_ISSUER_ID");
  const keyID = Deno.env.get("APPLE_KEY_ID");
  const privateKey = Deno.env.get("APPLE_PRIVATE_KEY")?.replace(/\\n/g, "\n");
  const bundleID = Deno.env.get("APPLE_BUNDLE_ID") ?? "com.migrahelp.ios";
  if (!issuer || !keyID || !privateKey) throw new Error("App Store Server API credentials are not configured");
  const pem = privateKey.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", decodeBase64(pem), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64URL(JSON.stringify({ alg: "ES256", kid: keyID, typ: "JWT" }));
  const claims = base64URL(JSON.stringify({ iss: issuer, iat: issuedAt, exp: issuedAt + 300, aud: "appstoreconnect-v1", bid: bundleID }));
  const signingInput = `${header}.${claims}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64URL(new Uint8Array(signature))}`;
}

function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function base64URL(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
