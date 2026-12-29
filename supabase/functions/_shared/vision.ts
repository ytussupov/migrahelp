import { cleanKey, providerErrorMessage } from "./ai.ts";

/**
 * Vision / document provider for OCR, document check, contract and HR scans.
 * OpenAI is preferred when OPENAI_API_KEY is set (PDF input, strict JSON schemas); otherwise Groq's OpenAI-compatible
 * chat completions with a multimodal model (GROQ_VISION_MODEL, default Llama 4 Scout). Groq cannot read PDFs and
 * accepts at most 5 images per request, each up to ~4 MB as base64, so clients downscale/render pages first.
 */
export type VisionProvider = {
  id: "openai" | "groq";
  /** Product name shown to users (privacy texts / consent). */
  name: string;
  /** Company that receives the file. */
  company: string;
  key: string;
  model: string;
};

export const GROQ_VISION_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_DEFAULT_VISION_MODEL = "qwen/qwen3.8-27b";
/** Groq limit for a base64-encoded image in a request (characters of base64). */
export const MAX_VISION_IMAGE_BASE64 = 4 * 1024 * 1024;
/** Groq limit of images per request. */
export const MAX_VISION_IMAGES = 5;
export const VISION_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export function resolveVisionProvider(): VisionProvider | null {
  const openAI = cleanKey(Deno.env.get("OPENAI_API_KEY"));
  if (openAI) {
    return { id: "openai", name: "OpenAI", company: "OpenAI", key: openAI, model: Deno.env.get("OPENAI_OCR_MODEL") ?? "gpt-4o-mini" };
  }
  const groq = cleanKey(Deno.env.get("GROQ_API_KEY"));
  if (groq) {
    return {
      id: "groq", name: "Groq", company: "Groq, Inc.", key: groq,
      model: Deno.env.get("GROQ_VISION_MODEL")?.trim() || GROQ_DEFAULT_VISION_MODEL,
    };
  }
  return null;
}

export type VisionImage = { mime: string; base64: string };

/** Typed failure; `code` is returned to clients as-is. */
export class VisionError extends Error {
  constructor(readonly code: "image_too_large" | "too_many_images" | "bad_image" | "provider" | "unparseable", readonly status = 0, detail = "") {
    super(detail ? `${code}: ${detail}` : code);
  }
}

/** Throws VisionError when the images break Groq's limits (checked before quota is reserved). */
export function assertVisionImages(images: VisionImage[]): void {
  if (images.length > MAX_VISION_IMAGES) throw new VisionError("too_many_images");
  for (const image of images) {
    if (!VISION_IMAGE_MIME.has(image.mime)) throw new VisionError("bad_image");
    if (image.base64.length > MAX_VISION_IMAGE_BASE64) throw new VisionError("image_too_large");
  }
}

/**
 * Parses `[{ mime, data }]` sent by a client (base64, optional data: prefix). Returns null when absent and a
 * VisionError for malformed/oversized input. Only JPEG/PNG/WebP with matching magic bytes are accepted.
 */
export function parseClientImages(value: unknown): VisionImage[] | null {
  if (value == null) return null;
  if (!Array.isArray(value) || value.length === 0) throw new VisionError("bad_image");
  if (value.length > MAX_VISION_IMAGES) throw new VisionError("too_many_images");
  const images = value.map((item) => {
    const { mime, data } = (item ?? {}) as { mime?: unknown; data?: unknown };
    if (typeof mime !== "string" || !VISION_IMAGE_MIME.has(mime) || typeof data !== "string") throw new VisionError("bad_image");
    const base64 = data.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(base64) || !imageMagicMatches(base64, mime)) throw new VisionError("bad_image");
    return { mime, base64 };
  });
  assertVisionImages(images);
  return images;
}

export function imageMagicMatches(base64: string, mime: string): boolean {
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(base64.slice(0, 24)), (char) => char.charCodeAt(0)); } catch { return false; }
  if (mime === "image/png") return [137, 80, 78, 71].every((value, index) => bytes[index] === value);
  if (mime === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/webp") return new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  return false;
}

/** Standard JSON body for VisionError so clients can react to `code` (e.g. render PDF pages / downscale and retry). */
export function visionErrorBody(error: VisionError): { status: number; body: { error: string; code: string } } {
  switch (error.code) {
    case "image_too_large":
      return { status: 413, body: { code: error.code, error: "Изображение слишком большое для распознавания. Уменьшите фото (до 1600 px по длинной стороне) и попробуйте снова." } };
    case "too_many_images":
      return { status: 413, body: { code: error.code, error: "Можно отправить не больше 5 изображений за раз." } };
    case "bad_image":
      return { status: 415, body: { code: error.code, error: "Поддерживаются JPEG, PNG и WebP." } };
    default:
      return { status: 502, body: { code: "provider", error: "Не удалось распознать документ. Попробуйте более чёткое фото." } };
  }
}

/** Error body for a PDF when only Groq (no PDF input) is configured and the client sent no rendered pages. */
export const PDF_NEEDS_OPENAI = { code: "pdf_needs_openai", error: "Загрузите фото или скриншот страницы вместо PDF" } as const;

/**
 * One Groq multimodal chat completion that must return a JSON object. Images go as `image_url` data URLs; the
 * request asks for JSON mode and is retried once without it (some models/inputs reject response_format).
 * Never logs the document or the model output.
 */
export async function visionJSON(options: {
  system: string;
  prompt: string;
  images: VisionImage[];
  /** Plain-text description of the JSON shape, e.g. `{"a": string|null}`. */
  schemaHint: string;
  maxTokens?: number;
  temperature?: number;
  provider?: VisionProvider;
}): Promise<Record<string, unknown>> {
  const provider = options.provider ?? resolveGroqVision();
  if (!provider || provider.id !== "groq") throw new VisionError("provider", 503, "Groq vision is not configured");
  assertVisionImages(options.images);
  const system = `${options.system}\nReturn ONLY one JSON object, no markdown, no comments, matching: ${options.schemaHint}`;
  const content: Record<string, unknown>[] = [{ type: "text", text: options.prompt }];
  for (const image of options.images) content.push({ type: "image_url", image_url: { url: `data:${image.mime};base64,${image.base64}` } });
  const send = (jsonMode: boolean) => fetch(GROQ_VISION_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: provider.model,
      temperature: options.temperature ?? 0,
      max_completion_tokens: options.maxTokens ?? 1_500,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [{ role: "system", content: system }, { role: "user", content }],
    }),
  });
  let response = await send(true);
  if (response.status === 400) {
    console.warn("Groq vision rejected JSON mode:", providerErrorMessage(await response.text()));
    response = await send(false);
  }
  if (!response.ok) {
    const detail = providerErrorMessage(await response.text());
    console.error("Groq vision returned", response.status, detail);
    if (response.status === 413) throw new VisionError("image_too_large", 413, detail);
    throw new VisionError("provider", response.status, detail);
  }
  const payload = await response.json() as { choices?: { message?: { content?: unknown } }[] };
  const text = payload.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new VisionError("unparseable");
  return parseJSONObject(text);
}

function resolveGroqVision(): VisionProvider | null {
  const provider = resolveVisionProvider();
  if (provider?.id === "groq") return provider;
  const key = cleanKey(Deno.env.get("GROQ_API_KEY"));
  return key ? { id: "groq", name: "Groq", company: "Groq, Inc.", key, model: Deno.env.get("GROQ_VISION_MODEL")?.trim() || GROQ_DEFAULT_VISION_MODEL } : null;
}

/** Robust JSON extraction: drops <think> blocks and ``` fences, then takes the outermost object. */
export function parseJSONObject(text: string): Record<string, unknown> {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new VisionError("unparseable");
  try {
    const value = JSON.parse(cleaned.slice(start, end + 1));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new VisionError("unparseable");
    return value as Record<string, unknown>;
  } catch (error) {
    if (error instanceof VisionError) throw error;
    throw new VisionError("unparseable");
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}
