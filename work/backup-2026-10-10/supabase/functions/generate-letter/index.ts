import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  const purpose = typeof body.purpose === "string" ? body.purpose.trim().slice(0, 1_200) : "";
  const recipient = typeof body.authority === "string" ? body.authority.trim().slice(0, 200) : "";
  const language = body.language === "kk" ? "kk" : body.language === "ru" ? "ru" : null;
  if (!purpose || !language) return json({ error: "Provide a purpose and supported output language (ru or kk)." }, 400);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "OpenAI is not configured on the server." }, 503);
  const admin = adminClient();
  const { data: reserved, error: reserveError } = await admin.rpc("reserve_ai_request", { p_owner_id: user.id });
  if (reserveError) return json({ error: "AI request limits are not configured." }, 503);
  if (!reserved) return json({ error: "Monthly AI request limit reached." }, 429);

  const { data: profile } = await admin.from("profiles")
    .select("display_name,origin_country,destination_country,city,migration_status")
    .eq("id", user.id).maybeSingle();
  const { data: subscription } = await admin.from("subscriptions").select("plan_id")
    .eq("owner_id", user.id).in("status", ["active", "trialing"])
    .or("current_period_end.is.null,current_period_end.gt." + new Date().toISOString())
    .order("current_period_end", { ascending: false }).limit(1).maybeSingle();
  const model = subscription?.plan_id && subscription.plan_id !== "free"
    ? Deno.env.get("OPENAI_PRO_MODEL") ?? "gpt-4o"
    : Deno.env.get("OPENAI_CHAT_MODEL") ?? "gpt-4o-mini";
  const profileContext = {
    name: profile?.display_name ?? null,
    origin_country: profile?.origin_country ?? null,
    destination_country: profile?.destination_country ?? null,
    city: profile?.city ?? null,
    migration_status: profile?.migration_status ?? null,
  };

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 1_200,
        instructions: `Draft a concise and respectful administrative inquiry in ${language === "kk" ? "Kazakh" : "Russian"}. This is only an editable draft, not an official form or legal opinion. Never invent statute numbers, filing deadlines, fees, eligibility, or facts. If important facts are missing, put clearly labeled square-bracket placeholders. Do not include passport or ID numbers. Include the recipient, subject, body, and signature/contact placeholders. Ask the recipient to clarify current requirements when facts are uncertain.`,
        input: JSON.stringify({ recipient, purpose, profile: profileContext }),
      }),
    });
  } catch (error) {
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    throw error;
  }
  if (!response.ok) {
    console.error("Letter draft request failed", response.status, (await response.text()).slice(0, 400));
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    return json({ error: "Could not create the draft right now." }, 502);
  }
  const result = await response.json();
  const draft = outputText(result);
  if (!draft) {
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    return json({ error: "The AI response did not contain a draft." }, 502);
  }

  const { data: saved, error: saveError } = await admin.from("generated_documents").insert({
    owner_id: user.id, recipient: recipient || null, purpose, language, draft,
  }).select("id").single();
  if (saveError) {
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    throw new Error("Could not save the generated draft");
  }
  await admin.from("ai_usage").insert({
    owner_id: user.id,
    model,
    input_tokens: result.usage?.input_tokens ?? 0,
    output_tokens: result.usage?.output_tokens ?? 0,
    request_kind: "document_draft",
  });
  return json({ draft, draft_id: saved.id, language, requires_review: true });
}));

function outputText(value: Record<string, unknown>): string {
  if (typeof value.output_text === "string") return value.output_text.trim();
  const output = Array.isArray(value.output) ? value.output : [];
  for (const item of output) {
    if (!item || typeof item !== "object") continue;
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (part && typeof part === "object" && (part as { type?: unknown }).type === "output_text") {
        const text = (part as { text?: unknown }).text;
        if (typeof text === "string") return text.trim();
      }
    }
  }
  return "";
}
