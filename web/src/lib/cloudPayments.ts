"use client";

/**
 * CloudPayments payment widget (https://widget.cloudpayments.ru/docs/widget.html). The script must be loaded from
 * CloudPayments' own host (not bundled); it is injected only when a visitor actually starts a payment.
 */
const WIDGET_URL = process.env.NEXT_PUBLIC_CLOUDPAYMENTS_WIDGET_URL ?? "https://widget.cloudpayments.ru/bundles/cloudpayments.js";

type PayOptions = {
  publicId: string;
  description: string;
  amount: number;
  currency: string;
  accountId: string;
  email?: string;
  skin?: string;
  data?: Record<string, unknown>;
};
type PayCallbacks = {
  onSuccess?: (options: unknown) => void;
  onFail?: (reason: string, options: unknown) => void;
  onComplete?: (paymentResult: { success?: boolean; code?: string | number; message?: string | null }, options: unknown) => void;
};
type Widget = { pay: (scheme: "charge" | "auth", options: PayOptions, callbacks: PayCallbacks) => void };
declare global {
  interface Window { cp?: { CloudPayments: new (options?: { language?: string }) => Widget } }
}

let loading: Promise<void> | null = null;

function loadWidget(): Promise<void> {
  if (window.cp?.CloudPayments) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = WIDGET_URL;
    script.async = true;
    script.onload = () => (window.cp?.CloudPayments ? resolve() : reject(new Error("CloudPayments widget unavailable")));
    script.onerror = () => { script.remove(); reject(new Error("CloudPayments widget unavailable")); };
    document.head.appendChild(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

/** Widget interface language for each site language (unsupported languages fall back to English). */
const WIDGET_LANGUAGE: Record<string, string> = { ru: "ru-RU", en: "en-US", kk: "kk", tr: "tr-TR", zh: "en-US", hi: "en-US" };

export type PaymentOutcome = "success" | "cancelled" | "failed";

/**
 * Opens a monthly recurring charge. accountId = MigraHelp user id: the webhook validates it (Check) and
 * activates Premium for that account (Pay / Recurrent).
 */
export async function payMonthlySubscription(params: {
  publicID: string; amount: number; currency: string; userID: string; email?: string | null; description: string; lang: string;
}): Promise<{ outcome: PaymentOutcome; reason?: string }> {
  await loadWidget();
  const Widget = window.cp!.CloudPayments;
  const widget = new Widget({ language: WIDGET_LANGUAGE[params.lang] ?? "en-US" });
  return new Promise((resolve) => {
    widget.pay("charge", {
      publicId: params.publicID,
      description: params.description,
      amount: params.amount,
      currency: params.currency,
      accountId: params.userID,
      ...(params.email ? { email: params.email } : {}),
      skin: "mini",
      data: { CloudPayments: { recurrent: { interval: "Month", period: 1 } } },
    }, {
      onSuccess: () => resolve({ outcome: "success" }),
      onFail: (reason) => resolve({ outcome: /cancel/i.test(reason ?? "") ? "cancelled" : "failed", reason }),
    });
  });
}
