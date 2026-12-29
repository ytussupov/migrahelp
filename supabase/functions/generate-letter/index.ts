import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";
import { completeText, enforceBurstLimit, hashedID, keyLooksValid, resolveProvider } from "../_shared/ai.ts";
import { cloudPaymentsConfigured, premiumPrice } from "../_shared/cloudpayments.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  const purpose = typeof body.purpose === "string" ? body.purpose.trim().slice(0, 1_200) : "";
  const recipient = typeof body.authority === "string" ? body.authority.trim().slice(0, 200) : "";
  const language = body.language === "kk" ? "kk" : body.language === "ru" ? "ru" : null;
  if (!purpose || !language) return json({ error: "Provide a purpose and supported output language (ru or kk)." }, 400);

  const provider = resolveProvider();
  if (!provider || !keyLooksValid(provider)) {
    console.error("Letter drafts: AI provider or key is not configured");
    return json({ error: "Генератор временно недоступен. Попробуйте позже." }, 503);
  }
  const admin = adminClient();
  await enforceBurstLimit(admin, user.id);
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
  // Letter templates are a Premium feature once Premium can be bought (App Store or website CloudPayments);
  // before that everyone can use them. Same rule as app-config features.app_store_purchases || web_purchases.
  const purchasesConfigured = !!(Deno.env.get("APPLE_ISSUER_ID") && Deno.env.get("APPLE_KEY_ID") && Deno.env.get("APPLE_PRIVATE_KEY"))
    || cloudPaymentsConfigured()
    // Manual Kaspi transfer (same rule as app-config features.manual_payments).
    || (!!premiumPrice() && !!((Deno.env.get("MANUAL_PAY_KASPI_CARD") ?? "").replace(/\D/g, "") || Deno.env.get("MANUAL_PAY_KASPI_PHONE")?.trim()));
  if (purchasesConfigured && subscription?.plan_id !== "premium") {
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    return json({ error: "Шаблоны заявлений доступны в MigraHelp Premium." }, 402);
  }
  const model = provider.model(subscription?.plan_id ?? "free");
  const profileContext = {
    name: profile?.display_name ?? null,
    origin_country: profile?.origin_country ?? null,
    destination_country: profile?.destination_country ?? null,
    city: profile?.city ?? null,
    migration_status: profile?.migration_status ?? null,
  };

  let result: Awaited<ReturnType<typeof completeText>>;
  try {
    result = await completeText(provider, {
      model,
      user: await hashedID(user.id),
      instructions: `Draft a concise and respectful administrative inquiry in ${language === "kk" ? "Kazakh" : "Russian"}. This is only an editable draft, not an official form or legal opinion. Never invent statute numbers, filing deadlines, fees, eligibility, or facts. If important facts are missing, put clearly labeled square-bracket placeholders. Do not include passport or ID numbers. Include the recipient, subject, body, and signature/contact placeholders. Ask the recipient to clarify current requirements when facts are uncertain. Reply with the letter text only.`,
      input: JSON.stringify({ recipient, purpose, profile: profileContext }),
    });
  } catch (error) {
    console.error("Letter draft request failed", String(error).split(provider.key).join("***").slice(0, 400));
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    return json({ error: "Не удалось подготовить черновик. Попробуйте ещё раз." }, 502);
  }
  const draft = result.text;
  if (!draft) {
    await admin.rpc("release_ai_request", { p_owner_id: user.id });
    return json({ error: "Не удалось подготовить черновик. Попробуйте ещё раз." }, 502);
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
    input_tokens: result.inputTokens,
    output_tokens: result.outputTokens,
    request_kind: "document_draft",
  });
  return json({ draft, draft_id: saved.id, language, requires_review: true });
}));
