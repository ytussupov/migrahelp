/** Public site address (set NEXT_PUBLIC_SITE_URL in Vercel); used for canonical links, sitemap and auth redirects. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.migrahelp.org").replace(/\/$/, "");

// Owner: set NEXT_PUBLIC_APP_STORE_URL (or edit the fallback) once the App Store listing is live.
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "https://apps.apple.com/app/migrahelp";

/** Search-console ownership tokens (meta tags), set in Vercel when needed. */
export const SITE_VERIFICATION = {
  google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
  bing: process.env.NEXT_PUBLIC_BING_VERIFICATION || undefined,
};

/** Flag emoji and country name (translation key) for each destination country. */
export const COUNTRY_INFO: Record<string, { flag: string; name: string }> = {
  KZ: { flag: "🇰🇿", name: "Казахстан" },
  US: { flag: "🇺🇸", name: "США" },
  GB: { flag: "🇬🇧", name: "Великобритания" },
  FR: { flag: "🇫🇷", name: "Франция" },
  TR: { flag: "🇹🇷", name: "Турция" },
  AE: { flag: "🇦🇪", name: "ОАЭ" },
};
