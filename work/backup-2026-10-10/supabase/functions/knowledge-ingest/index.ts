import { adminClient, corsPreflight, json, requireMethod } from "../_shared/http.ts";

type KnowledgeInput = {
  jurisdiction: string;
  topic: string;
  source_title: string;
  source_url: string;
  effective_from?: string | null;
  effective_to?: string | null;
  chunk_index: number;
  content: string;
  reviewed: true;
};

Deno.serve(async (request) => {
  const preflight = corsPreflight(request);
  if (preflight) return preflight;
  try {
    requireMethod(request, "POST");
    const expected = Deno.env.get("KNOWLEDGE_INGEST_SECRET");
    const provided = request.headers.get("x-knowledge-ingest-secret") ?? "";
    if (!expected || expected.length < 32 || !constantTimeEqual(provided, expected)) return json({ error: "Not authorized." }, 401);
    const body = await request.json();
    if (!Array.isArray(body.chunks) || body.chunks.length === 0 || body.chunks.length > 25) return json({ error: "Provide 1 to 25 reviewed chunks." }, 400);
    // Embeddings are optional. MigraAI's keyword RAG works without a paid embedding API.
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    const admin = adminClient();
    const rows = [];
    for (const raw of body.chunks as KnowledgeInput[]) {
      const item = validateChunk(raw);
      if (!item) return json({ error: "Each chunk requires an ISO 2-letter jurisdiction, reviewed:true, HTTPS official source, and at most 8,000 characters." }, 400);
      let embedding: string | null = null;
      if (apiKey) {
        const embeddingResponse = await fetch("https://api.openai.com/v1/embeddings", {
          method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "text-embedding-3-small", input: item.content }),
        });
        if (!embeddingResponse.ok) {
          console.error("Knowledge embedding request failed", embeddingResponse.status);
          return json({ error: "Could not create a knowledge embedding." }, 502);
        }
        const payload = await embeddingResponse.json();
        const vector = payload.data?.[0]?.embedding;
        if (!Array.isArray(vector) || vector.length !== 1536) return json({ error: "Embedding dimension did not match the database schema." }, 502);
        embedding = `[${vector.join(",")}]`;
      }
      const [sourceKey, contentHash] = await Promise.all([
        sha256(`${item.jurisdiction}:${item.source_url}:${item.effective_from ?? ""}:${item.chunk_index}`),
        sha256(item.content),
      ]);
      rows.push({
        source_key: sourceKey, chunk_index: item.chunk_index, jurisdiction: item.jurisdiction,
        topic: item.topic, source_title: item.source_title, source_url: item.source_url,
        effective_from: item.effective_from ?? null, effective_to: item.effective_to ?? null,
        content: item.content, content_hash: contentHash, embedding,
        reviewed_at: new Date().toISOString(),
      });
    }
    const { error } = await admin.from("knowledge_chunks").upsert(rows, { onConflict: "source_key" });
    if (error) throw new Error("Could not store reviewed knowledge chunks");
    return json({ imported: rows.length, note: "Chunks are enabled for RAG only after explicit human review." });
  } catch (error) {
    console.error("Knowledge ingestion failed", error);
    const status = error instanceof Response ? error.status : 500;
    const message = error instanceof Response ? await error.text() : "Knowledge ingestion failed";
    return json({ error: message }, status);
  }
});

function validateChunk(value: KnowledgeInput): KnowledgeInput | null {
  if (!value || value.reviewed !== true || !/^[A-Z]{2}$/.test(value.jurisdiction)) return null;
  if (typeof value.topic !== "string" || value.topic.length > 100) return null;
  if (typeof value.source_title !== "string" || !value.source_title.trim() || value.source_title.length > 200) return null;
  if (typeof value.source_url !== "string" || !value.source_url.startsWith("https://") || value.source_url.length > 1_000) return null;
  if (typeof value.content !== "string" || value.content.trim().length < 30 || value.content.length > 8_000) return null;
  if (!Number.isInteger(value.chunk_index) || value.chunk_index < 0) return null;
  return value;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
