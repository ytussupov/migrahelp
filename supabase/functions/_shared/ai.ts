import type { adminClient } from "./http.ts";

/** Chat provider shared by MigraAI chat, letter drafts and the public app configuration. */
export type Provider = {
  id: "xai" | "groq" | "openai";
  /** Product name shown to users, e.g. in the AI data-sharing consent. */
  name: string;
  /** Company that receives the data (App Review Guideline 5.1.2(i)). */
  company: string;
  kind: "chat" | "responses";
  endpoint: string;
  key: string;
  maxTokens: number;
  extra: Record<string, unknown>;
  model: (plan: string) => string;
};

/** Selected with MIGRAAI_PROVIDER: groq (default) | xai (Grok) | openai. */
export function resolveProvider(): Provider | null {
  const name = (Deno.env.get("MIGRAAI_PROVIDER") ?? "groq").trim().toLowerCase();
  if (name === "xai" || name === "grok") {
    const key = cleanKey(Deno.env.get("XAI_API_KEY"));
    if (!key) return null;
    const effort = Deno.env.get("XAI_REASONING_EFFORT");
    return {
      id: "xai", name: "Grok", company: "xAI", kind: "chat", key,
      endpoint: "https://api.x.ai/v1/chat/completions",
      maxTokens: 2_000,
      extra: effort ? { reasoning_effort: effort } : {},
      model: (plan) => plan === "free"
        ? Deno.env.get("XAI_CHAT_MODEL") ?? "grok-4.6"
        : Deno.env.get("XAI_PRO_MODEL") ?? Deno.env.get("XAI_CHAT_MODEL") ?? "grok-4.6",
    };
  }
  if (name === "groq") {
    const key = cleanKey(Deno.env.get("GROQ_API_KEY"));
    if (!key) return null;
    return {
      id: "groq", name: "Groq", company: "Groq, Inc.", kind: "chat", key,
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      maxTokens: 2_000,
      // gpt-oss models reason before answering; keep it short and out of the stream.
      extra: { reasoning_effort: Deno.env.get("GROQ_REASONING_EFFORT") ?? "low", include_reasoning: false },
      model: () => Deno.env.get("GROQ_CHAT_MODEL") ?? "openai/gpt-oss-20b",
    };
  }
  if (name === "openai") {
    const key = cleanKey(Deno.env.get("OPENAI_API_KEY"));
    if (!key) return null;
    return {
      id: "openai", name: "OpenAI", company: "OpenAI", kind: "responses", key,
      endpoint: "https://api.openai.com/v1/responses",
      maxTokens: 1_200, extra: {},
      model: (plan) => plan === "free" ? Deno.env.get("OPENAI_CHAT_MODEL") ?? "gpt-4o-mini" : Deno.env.get("OPENAI_PRO_MODEL") ?? "gpt-4o",
    };
  }
  return null;
}

/** A key with non-ASCII characters cannot be sent in an HTTP header. */
export function keyLooksValid(provider: Provider): boolean {
  return /^[\x21-\x7E]+$/.test(provider.key);
}

/** Secrets pasted into the dashboard often carry whitespace, quotes or a "Bearer " prefix; any of these breaks the header. */
export function cleanKey(value: string | undefined): string | undefined {
  const key = value?.replace(/[\s"'​-‍﻿]/g, "").replace(/^Bearer/i, "");
  return key ? key : undefined;
}

/** Extracts the provider's own error text (never contains our credentials). */
export function providerErrorMessage(detail: string): string {
  try {
    const parsed = JSON.parse(detail);
    const message = parsed?.error?.message ?? parsed?.error ?? parsed?.message ?? parsed?.code;
    return typeof message === "string" ? message.slice(0, 200) : "";
  } catch { return detail.slice(0, 200); }
}

export async function hashedID(id: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  return Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, "0")).join("");
}

/** Builds the provider request body for chat-completions or the Responses API. */
export function requestBody(provider: Provider, options: {
  model: string; instructions: string; messages: { role: string; content: string }[];
  stream: boolean; user: string; extra: Record<string, unknown>; maxTokens?: number;
}): string {
  const maxTokens = options.maxTokens ?? provider.maxTokens;
  return JSON.stringify(provider.kind === "chat" ? {
    model: options.model,
    messages: [{ role: "system", content: options.instructions }, ...options.messages],
    stream: options.stream,
    ...(options.stream ? { stream_options: { include_usage: true } } : {}),
    max_tokens: maxTokens,
    temperature: 0.2,
    ...options.extra,
    user: options.user,
  } : {
    model: options.model,
    instructions: options.instructions,
    input: options.messages,
    stream: options.stream,
    store: false,
    max_output_tokens: maxTokens,
    temperature: 0.2,
    safety_identifier: options.user,
  });
}

/** Sends a request, retrying once without optional tuning parameters that some models reject. */
export async function callProvider(provider: Provider, build: (extra: Record<string, unknown>) => string): Promise<Response> {
  const send = (extra: Record<string, unknown>) => fetch(provider.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
    body: build(extra),
  });
  let response = await send(provider.extra);
  if (response.status === 400 && Object.keys(provider.extra).length) {
    console.warn(`${provider.name} rejected optional parameters:`, (await response.text()).slice(0, 300));
    response = await send({});
  }
  return response;
}

/** Non-streaming completion that returns plain text and token usage. */
export async function completeText(provider: Provider, options: {
  model: string; instructions: string; input: string; user: string; maxTokens?: number;
}): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const response = await callProvider(provider, (extra) => requestBody(provider, {
    model: options.model, instructions: options.instructions, user: options.user, extra, stream: false,
    messages: [{ role: "user", content: options.input }], maxTokens: options.maxTokens,
  }));
  const detail = await response.text();
  if (!response.ok) throw new ProviderError(response.status, providerErrorMessage(detail));
  const result = JSON.parse(detail);
  const text = provider.kind === "chat"
    ? result.choices?.[0]?.message?.content ?? ""
    : result.output_text ?? (result.output ?? []).flatMap((item: { content?: { type: string; text?: string }[] }) =>
      (item.content ?? []).filter((part) => part.type === "output_text").map((part) => part.text ?? "")).join("");
  return {
    text: typeof text === "string" ? text.trim() : "",
    inputTokens: result.usage?.input_tokens ?? result.usage?.prompt_tokens ?? 0,
    outputTokens: result.usage?.output_tokens ?? result.usage?.completion_tokens ?? 0,
  };
}

export class ProviderError extends Error {
  constructor(readonly status: number, readonly detail: string) {
    super(`AI provider returned ${status}: ${detail}`);
  }
}

/** Requests per user per minute across all AI endpoints, on top of the monthly plan quota. */
export const AI_BURST_LIMIT_PER_MINUTE = 6;

/**
 * Atomic per-minute limit (reserve_ai_burst). Throws a 429/503 Response that safeHandler turns into JSON,
 * so a client cannot burn the provider budget faster than a person could type.
 */
export async function enforceBurstLimit(admin: ReturnType<typeof adminClient>, userID: string): Promise<void> {
  const { data, error } = await admin.rpc("reserve_ai_burst", { p_owner_id: userID, p_limit: AI_BURST_LIMIT_PER_MINUTE });
  if (error) {
    console.error("AI burst limit unavailable", error.message);
    throw new Response("AI usage limits are not configured. Apply the latest database migrations.", { status: 503 });
  }
  if (!data) throw new Response("Слишком много запросов. Подождите минуту и попробуйте снова.", { status: 429 });
}
