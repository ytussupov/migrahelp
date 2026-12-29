import { json, safeHandler } from "../_shared/http.ts";
import { keyLooksValid, resolveProvider } from "../_shared/ai.ts";
import { resolveVisionProvider } from "../_shared/vision.ts";
import { cloudPaymentsConfigured, cloudPaymentsPublicID, premiumPrice } from "../_shared/cloudpayments.ts";

/**
 * Public, non-secret configuration for the app: which AI provider receives chat data (shown in the consent
 * screen) and which server-backed features are configured, so the app never shows a feature that cannot work.
 */
Deno.serve(safeHandler(async () => {
  const provider = resolveProvider();
  const aiReady = !!provider && keyLooksValid(provider);
  // Document photos/PDFs go to OpenAI when configured, otherwise to a Groq vision model (_shared/vision.ts).
  const vision = resolveVisionProvider();
  // Contract analysis without OpenAI also needs the text provider for the report.
  const contractAnalysis = !!vision && (vision.id === "openai" || aiReady);
  // Website Premium through CloudPayments; the public ID is meant to be used in the browser widget.
  const webPurchases = cloudPaymentsConfigured();
  const price = premiumPrice();
  // Website Premium by manual transfer to the owner's Kaspi card (or phone as a fallback), confirmed by the owner
  // on /admin/payments. This config is public: the card/phone are payment details meant to be shown to payers.
  // The amount actually charged comes from public.app_settings (keep it equal to PREMIUM_PRICE_KZT).
  const kaspiCard = (Deno.env.get("MANUAL_PAY_KASPI_CARD") ?? "").replace(/\D/g, "");
  const kaspiPhone = Deno.env.get("MANUAL_PAY_KASPI_PHONE")?.trim() || null;
  const card = kaspiCard.length >= 16 && kaspiCard.length <= 19 ? kaspiCard : null;
  const manualPayments = !!price && !!(card || kaspiPhone);
  return json({
    ai: aiReady ? { id: provider!.id, name: provider!.name, company: provider!.company } : null,
    /** Receiver of document images/PDFs (OCR, document check, contract analysis, HR scan). */
    ai_vision: vision ? { id: vision.id, name: vision.name, company: vision.company } : null,
    features: {
      chat: aiReady,
      letter_drafts: aiReady,
      document_ocr: !!vision,
      contract_analysis: contractAnalysis,
      document_check: !!vision || aiReady,
      // The Telegram widget page needs an HTML host; supabase.co serves function HTML as plain text.
      telegram_login: !!Deno.env.get("TELEGRAM_LOGIN_URL")?.trim(),
      // Phone sign-in: the Send SMS hook (send-sms) has a delivery channel configured.
      phone_login: !!Deno.env.get("SEND_SMS_HOOK_SECRET")?.trim() && !!(Deno.env.get("TELEGRAM_GATEWAY_TOKEN")?.trim()
        || Deno.env.get("MOBIZON_API_KEY")?.trim() || (Deno.env.get("TWILIO_ACCOUNT_SID")?.trim() && Deno.env.get("TWILIO_AUTH_TOKEN")?.trim())),
      places_2gis: !!Deno.env.get("TWOGIS_API_KEY")?.trim(),
      app_store_purchases: !!(Deno.env.get("APPLE_ISSUER_ID") && Deno.env.get("APPLE_KEY_ID") && Deno.env.get("APPLE_PRIVATE_KEY")),
      web_purchases: webPurchases,
      manual_payments: manualPayments,
      stripe_checkout: !!(Deno.env.get("STRIPE_SECRET_KEY") && Deno.env.get("STRIPE_PRICE_PREMIUM") && Deno.env.get("MIGRAHELP_WEB_URL")),
    },
    manual_payment: manualPayments ? {
      kaspi_card: card,
      kaspi_phone: kaspiPhone,
      recipient: Deno.env.get("MANUAL_PAY_RECIPIENT")?.trim() || null,
      amount: price!.amount,
      currency: price!.currency,
    } : null,
    web_premium: webPurchases && price ? { public_id: cloudPaymentsPublicID(), amount: price.amount, currency: price.currency } : null,
  }, 200, { "Cache-Control": "public, max-age=300" });
}));
