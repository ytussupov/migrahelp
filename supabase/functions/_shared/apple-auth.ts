import { adminClient } from "./http.ts";

export async function exchangeAndStoreAppleCredential(ownerID: string, authorizationCode: string) {
  const clientID = required("APPLE_SIGNIN_CLIENT_ID");
  const clientSecret = await createClientSecret();
  const form = new URLSearchParams({ client_id: clientID, client_secret: clientSecret, code: authorizationCode, grant_type: "authorization_code" });
  const response = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
  });
  const result = await response.json();
  if (!response.ok || typeof result.refresh_token !== "string") throw new Error("Apple authorization could not be securely linked to the account");
  const { encrypted, iv } = await encrypt(result.refresh_token);
  const admin = adminClient();
  const { error } = await admin.from("apple_auth_tokens").upsert({
    owner_id: ownerID,
    encrypted_refresh_token: encrypted,
    initialization_vector: iv,
    revoked_at: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id" });
  if (error) throw new Error("Could not securely store the Apple authorization token");
}

export async function revokeAppleCredential(ownerID: string) {
  const admin = adminClient();
  const { data, error } = await admin.from("apple_auth_tokens")
    .select("encrypted_refresh_token,initialization_vector,revoked_at").eq("owner_id", ownerID).maybeSingle();
  if (error) throw new Error("Could not read Apple authorization state before account deletion");
  if (!data) {
    const { data: authData, error: authError } = await admin.auth.admin.getUserById(ownerID);
    if (authError) throw new Error("Could not verify linked identity providers before account deletion");
    const providers = authData.user.app_metadata?.providers;
    const appleIdentityLinked = (Array.isArray(providers) && providers.includes("apple")) ||
      (authData.user.identities ?? []).some((identity) => identity.provider === "apple");
    if (appleIdentityLinked) {
      throw new Error("Apple authorization could not be revoked because its secure token is missing. Sign in with Apple again or contact support.");
    }
    return;
  }
  if (data.revoked_at) return;
  const token = await decrypt(data.encrypted_refresh_token, data.initialization_vector);
  const form = new URLSearchParams({
    client_id: required("APPLE_SIGNIN_CLIENT_ID"),
    client_secret: await createClientSecret(),
    token,
    token_type_hint: "refresh_token",
  });
  const response = await fetch("https://appleid.apple.com/auth/revoke", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
  });
  if (!response.ok) throw new Error("Apple could not revoke the linked authorization. Account deletion was not completed; try again or contact support.");
  const { error: updateError } = await admin.from("apple_auth_tokens").update({ revoked_at: new Date().toISOString() }).eq("owner_id", ownerID);
  if (updateError) throw new Error("Apple authorization was revoked, but the account could not be marked ready for deletion. Retry account deletion.");
}

async function createClientSecret(): Promise<string> {
  const teamID = required("APPLE_SIGNIN_TEAM_ID");
  const keyID = required("APPLE_SIGNIN_KEY_ID");
  const clientID = required("APPLE_SIGNIN_CLIENT_ID");
  const privateKey = required("APPLE_SIGNIN_PRIVATE_KEY").replace(/\\n/g, "\n");
  const pem = privateKey.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", decodeBase64(pem), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encodeBase64URL(JSON.stringify({ alg: "ES256", kid: keyID, typ: "JWT" }));
  const claims = encodeBase64URL(JSON.stringify({ iss: teamID, iat: issuedAt, exp: issuedAt + 300, aud: "https://appleid.apple.com", sub: clientID }));
  const input = `${header}.${claims}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(input));
  return `${input}.${encodeBase64URL(new Uint8Array(signature))}`;
}

async function encrypt(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey("encrypt");
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return { encrypted: encodeBase64(new Uint8Array(cipher)), iv: encodeBase64(iv) };
}

async function decrypt(value: string, iv: string): Promise<string> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeBase64(iv) }, await encryptionKey("decrypt"), decodeBase64(value));
  return new TextDecoder().decode(plain);
}

async function encryptionKey(usage: KeyUsage[]): Promise<CryptoKey> {
  const secret = required("APPLE_TOKEN_ENCRYPTION_KEY");
  const bytes = decodeBase64(secret);
  if (bytes.byteLength !== 32) throw new Error("Apple token encryption key must decode to exactly 32 bytes");
  return await crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, usage);
}

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not configured on the server`);
  return value;
}

function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function encodeBase64(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function encodeBase64URL(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  return encodeBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
