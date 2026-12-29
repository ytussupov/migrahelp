import { adminClient, json, requireMethod, requireUser, safeHandler, validUUID } from "../_shared/http.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  if (!validUUID(body.document_id)) return json({ error: "A valid document_id is required." }, 400);
  const requestedHours = Number(body.expires_in_hours ?? 24);
  const expiresInHours = Number.isFinite(requestedHours) ? Math.min(Math.max(Math.floor(requestedHours), 1), 168) : 24;
  const admin = adminClient();
  const { data: document } = await admin.from("documents").select("id").eq("id", body.document_id).eq("owner_id", user.id).maybeSingle();
  if (!document) return json({ error: "Document not found." }, 404);

  const rawToken = randomToken(32);
  const tokenHash = await sha256(rawToken);
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString();
  const { data: share, error } = await admin.from("document_shares").insert({
    owner_id: user.id, document_id: document.id, token_hash: tokenHash, recipient_label: typeof body.recipient_label === "string" ? body.recipient_label.trim().slice(0, 120) || null : null, expires_at: expiresAt,
  }).select("id,expires_at").single();
  if (error || !share) throw new Error("Could not create a secure document link");
  const projectURL = Deno.env.get("SUPABASE_URL");
  if (!projectURL) throw new Error("Supabase URL is not configured");
  const link = `${projectURL.replace(/\/$/, "")}/functions/v1/resolve-document-share?token=${encodeURIComponent(rawToken)}`;
  return json({ id: share.id, url: link, expires_at: share.expires_at });
}));

function randomToken(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
