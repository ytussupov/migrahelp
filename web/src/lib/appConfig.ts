"use client";

import { useEffect, useState } from "react";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";

/**
 * Server-reported configuration (Edge Function `app-config`, same as iOS AppConfig): which AI provider receives
 * chat data and which server-backed features are configured, so the site never shows something that cannot work.
 * Also reads `auth/v1/settings` to know which OAuth providers are enabled.
 */
export type AIProvider = { id: string; name: string; company: string };
export type Features = {
  chat: boolean; letterDrafts: boolean; documentOCR: boolean; contractAnalysis: boolean;
  telegramLogin: boolean; appStorePurchases: boolean; places2GIS: boolean;
  /** Premium can be bought on the website through CloudPayments (server has public ID, API secret and price). */
  webPurchases: boolean;
  /** Premium by manual Kaspi transfer confirmed by the owner (`features.manual_payments`). */
  manualPayments: boolean;
  /** Legacy Stripe Checkout is configured on the server. */
  stripeCheckout: boolean;
  /** Phone sign-in with an SMS/Telegram code (`features.phone_login`); off unless the server enables it. */
  phoneLogin: boolean;
};
/** CloudPayments widget parameters for website Premium (`app-config.web_premium`); the public ID is not a secret. */
export type WebPremium = { publicID: string; amount: number; currency: string };
/** Manual Kaspi transfer details (`app-config.manual_payment`): card digits and/or phone, recipient name, price. */
export type ManualPayment = { kaspiCard: string | null; kaspiPhone: string | null; recipient: string | null; amount: number; currency: string };
export type AppConfig = {
  ai: AIProvider | null;
  /** Receiver of document photos/PDFs (`app-config.ai_vision`): OpenAI when configured, otherwise Groq. */
  aiVision: AIProvider | null;
  features: Features;
  webPremium: WebPremium | null;
  manualPayment: ManualPayment | null;
  googleLogin: boolean;
  isLoaded: boolean;
};

const NO_FEATURES: Features = {
  chat: false, letterDrafts: false, documentOCR: false, contractAnalysis: false,
  telegramLogin: false, appStorePurchases: false, places2GIS: false, webPurchases: false, manualPayments: false, stripeCheckout: false, phoneLogin: false,
};
const EMPTY: AppConfig = { ai: null, aiVision: null, features: NO_FEATURES, webPremium: null, manualPayment: null, googleLogin: false, isLoaded: false };
const CACHE_KEY = "migrahelp.app-config.v1";
const TTL = 5 * 60 * 1000;

type RawPayload = {
  ai?: AIProvider | null;
  ai_vision?: AIProvider | null;
  features?: Record<string, boolean | undefined>;
  web_premium?: { public_id?: unknown; amount?: unknown; currency?: unknown } | null;
  manual_payment?: { kaspi_card?: unknown; kaspi_phone?: unknown; recipient?: unknown; amount?: unknown; currency?: unknown } | null;
};

export function parseFeatures(raw: RawPayload["features"]): Features {
  const f = raw ?? {};
  return {
    chat: !!f.chat, letterDrafts: !!f.letter_drafts, documentOCR: !!f.document_ocr,
    contractAnalysis: !!f.contract_analysis, telegramLogin: !!f.telegram_login,
    appStorePurchases: !!f.app_store_purchases, places2GIS: !!f.places_2gis,
    webPurchases: !!f.web_purchases, manualPayments: !!f.manual_payments, stripeCheckout: !!f.stripe_checkout,
    phoneLogin: !!f.phone_login,
  };
}

export function parseWebPremium(raw: RawPayload["web_premium"]): WebPremium | null {
  if (!raw || typeof raw.public_id !== "string" || !raw.public_id) return null;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { publicID: raw.public_id, amount, currency: typeof raw.currency === "string" ? raw.currency : "KZT" };
}

export function parseManualPayment(raw: RawPayload["manual_payment"]): ManualPayment | null {
  if (!raw) return null;
  const card = typeof raw.kaspi_card === "string" ? raw.kaspi_card.replace(/\D/g, "") : "";
  const phone = typeof raw.kaspi_phone === "string" ? raw.kaspi_phone.trim() : "";
  const amount = Number(raw.amount);
  if ((!card && !phone) || !Number.isFinite(amount) || amount <= 0) return null;
  return {
    kaspiCard: card || null, kaspiPhone: phone || null,
    recipient: typeof raw.recipient === "string" && raw.recipient.trim() ? raw.recipient.trim() : null,
    amount, currency: typeof raw.currency === "string" ? raw.currency : "KZT",
  };
}

/**
 * Same rule as iOS PremiumAccess, extended to the website: premium features are locked only when Premium can
 * actually be bought (App Store or website CloudPayments) — mirrors generate-letter on the server.
 */
export const premiumSellable = (features: Features) => features.webPurchases || features.appStorePurchases || features.manualPayments;

/** "Groq (Groq, Inc.)" — the company that receives chat data; generic label when unknown. */
export function aiProviderLabel(ai: AIProvider | null | undefined, fallback = "AI-провайдер"): string {
  if (!ai) return fallback;
  return ai.name === ai.company ? ai.name : `${ai.name} (${ai.company})`;
}

const headers = { apikey: SUPABASE_ANON_KEY };

async function load(): Promise<AppConfig> {
  const [configResponse, authResponse] = await Promise.allSettled([
    fetch(`${SUPABASE_URL}/functions/v1/app-config`, { headers }).then((r) => (r.ok ? r.json() : null)),
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers }).then((r) => (r.ok ? r.json() : null)),
  ]);
  const payload = configResponse.status === "fulfilled" ? (configResponse.value as RawPayload | null) : null;
  const auth = authResponse.status === "fulfilled" ? (authResponse.value as { external?: Record<string, boolean> } | null) : null;
  const cached = readCache();
  return {
    ai: payload ? payload.ai ?? null : cached?.ai ?? null,
    aiVision: payload ? payload.ai_vision ?? null : cached?.aiVision ?? null,
    features: payload ? parseFeatures(payload.features) : { ...NO_FEATURES, ...cached?.features },
    webPremium: payload ? parseWebPremium(payload.web_premium) : cached?.webPremium ?? null,
    manualPayment: payload ? parseManualPayment(payload.manual_payment) : cached?.manualPayment ?? null,
    googleLogin: auth ? !!auth.external?.google : cached?.googleLogin ?? false,
    isLoaded: true,
  };
}

function readCache(): (AppConfig & { savedAt?: number }) | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as AppConfig & { savedAt?: number }) : null;
  } catch { return null; }
}

let memory: AppConfig | null = null;
let inflight: Promise<AppConfig> | null = null;
let fetchedAt = 0;
const listeners = new Set<(config: AppConfig) => void>();

export function refreshAppConfig(): Promise<AppConfig> {
  if (inflight) return inflight;
  inflight = load().then((config) => {
    memory = config;
    fetchedAt = Date.now();
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...config, savedAt: fetchedAt })); } catch { /* ignore */ }
    listeners.forEach((listener) => listener(config));
    return config;
  }).finally(() => { inflight = null; });
  return inflight;
}

/** Cached app configuration; refreshed at most every 5 minutes per tab. */
export function useAppConfig(): AppConfig {
  const [config, setConfig] = useState<AppConfig>(memory ?? EMPTY);
  useEffect(() => {
    listeners.add(setConfig);
    if (memory) setConfig(memory);
    else {
      const cached = readCache();
      if (cached) setConfig({ ...cached, isLoaded: false });
    }
    if (!memory || Date.now() - fetchedAt > TTL) void refreshAppConfig();
    return () => { listeners.delete(setConfig); };
  }, []);
  return config;
}
