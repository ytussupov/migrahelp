import { adminClient, corsPreflight, json, requireMethod } from "../_shared/http.ts";

Deno.serve(async (request) => {
  const preflight = corsPreflight(request);
  if (preflight) return preflight;
  try {
    requireMethod(request, "GET");
    const token = new URL(request.url).searchParams.get("token") ?? "";
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return json({ error: "Link is invalid or expired." }, 404);
    const tokenHash = await sha256(token);
    const admin = adminClient();
    const { data: share } = await admin.from("document_shares")
      .select("id,document_id,expires_at,revoked_at,documents(storage_path,display_name)")
      .eq("token_hash", tokenHash).maybeSingle();
    if (!share || share.revoked_at || new Date(share.expires_at).getTime() <= Date.now()) return json({ error: "Link is invalid or expired." }, 404);
    const document = Array.isArray(share.documents) ? share.documents[0] : share.documents;
    if (!document?.storage_path) return json({ error: "Document is unavailable." }, 404);
    const { data, error } = await admin.storage.from("migration-documents").createSignedUrl(document.storage_path, 60, { download: document.display_name });
    if (error || !data?.signedUrl) return json({ error: "Document is unavailable." }, 404);
    return new Response(null, { status: 302, headers: {
      "Location": data.signedUrl,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    console.error("Document share resolution failed", error);
    const status = error instanceof Response ? error.status : 500;
    const message = error instanceof Response ? await error.text() : "Could not open shared document";
    return json({ error: message }, status);
  }
});

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
