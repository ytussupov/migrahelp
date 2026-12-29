import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

/** Public URLs (same values as iOS Secrets.xcconfig → AppLinks). */
export const AppLinks = {
  privacyURL: process.env.NEXT_PUBLIC_PRIVACY_URL || "https://migrahelp-privacy.lovable.app",
  termsURL: process.env.NEXT_PUBLIC_TERMS_URL || "https://migrahelp-privacy.lovable.app/terms",
  supportURL: process.env.NEXT_PUBLIC_SUPPORT_URL || "https://migrahelp-privacy.lovable.app/contact",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "ytussupov@icloud.com",
  appleSubscriptions: "https://apps.apple.com/account/subscriptions",
};

/** Server-side read of the public app configuration (for server components such as the privacy page). */
export type ServerAppConfig = { aiLabel: string | null; visionLabel: string | null; documentAI: boolean; webPurchases: boolean; stripeCheckout: boolean };

export async function fetchServerAppConfig(): Promise<ServerAppConfig> {
  const fallback: ServerAppConfig = { aiLabel: null, visionLabel: null, documentAI: false, webPurchases: false, stripeCheckout: false };
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/app-config`, { headers: { apikey: SUPABASE_ANON_KEY }, next: { revalidate: 3600 } });
    if (!response.ok) return fallback;
    const payload = (await response.json()) as { ai?: { name: string; company: string } | null; ai_vision?: { name: string; company: string } | null; features?: Record<string, boolean> };
    const ai = payload.ai;
    return {
      aiLabel: ai ? (ai.name === ai.company ? ai.name : `${ai.name} (${ai.company})`) : null,
      visionLabel: payload.ai_vision ? (payload.ai_vision.name === payload.ai_vision.company ? payload.ai_vision.name : `${payload.ai_vision.name} (${payload.ai_vision.company})`) : null,
      documentAI: !!(payload.features?.document_ocr || payload.features?.contract_analysis),
      webPurchases: !!payload.features?.web_purchases,
      stripeCheckout: !!payload.features?.stripe_checkout,
    };
  } catch {
    return fallback;
  }
}
