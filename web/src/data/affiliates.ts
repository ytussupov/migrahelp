/**
 * Outbound partner/affiliate link catalog. Every entry points to the service's plain official website. Affiliate
 * tracking parameters are OPTIONAL and come only from env (`NEXT_PUBLIC_AFF_<NAME>`), set once a real partner
 * agreement exists — never hard-code or invent affiliate IDs here. Without the env var the link is a normal link and
 * is not labelled as a partner link.
 *
 * Env value: either query parameters to append ("ref=abc&campaign=x") or a full https deep link on the same host as
 * `url` (as some programs issue). Links are always opened through `/api/go?to=<id>` (whitelisted redirect + anonymous
 * click counter), never with a user-supplied URL.
 *
 * `process.env.NEXT_PUBLIC_…` is written out literally per entry so Next.js inlines it into client bundles.
 */

export const AFFILIATE_CATEGORIES = ["bank", "insurance", "esim", "housing", "translation", "money_transfer"] as const;
export type AffiliateCategory = (typeof AFFILIATE_CATEGORIES)[number];

export type Affiliate = {
  /** Stable id used in /api/go?to= and in click counters: lowercase [a-z0-9._-]. */
  id: string;
  name: string;
  category: AffiliateCategory;
  /** ISO 3166-1 alpha-2 destination countries where the service is relevant, or "all". */
  countries: readonly string[] | "all";
  /** Official website (https). */
  url: string;
  /** Russian translation key with a neutral one-line description (no claims about prices or ratings). */
  detail: string;
  /** Affiliate tracking from env; undefined/empty = plain link. */
  tracking?: string;
};

/** Russian translation keys for category headings. */
export const AFFILIATE_CATEGORY_TITLES: Record<AffiliateCategory, string> = {
  bank: "Банк",
  insurance: "Страховка",
  esim: "eSIM и связь",
  housing: "Жильё",
  translation: "Переводы документов",
  money_transfer: "Денежные переводы",
};

export const AFFILIATES: readonly Affiliate[] = [
  // Money transfer
  { id: "wise", name: "Wise", category: "money_transfer", countries: "all", url: "https://wise.com/",
    detail: "Международные переводы и мультивалютный счёт.", tracking: process.env.NEXT_PUBLIC_AFF_WISE },
  { id: "remitly", name: "Remitly", category: "money_transfer", countries: ["US", "GB", "FR"], url: "https://www.remitly.com/",
    detail: "Денежные переводы родным за границу.", tracking: process.env.NEXT_PUBLIC_AFF_REMITLY },
  // eSIM
  { id: "airalo", name: "Airalo", category: "esim", countries: "all", url: "https://www.airalo.com/",
    detail: "eSIM с мобильным интернетом для поездок и первых дней после переезда.", tracking: process.env.NEXT_PUBLIC_AFF_AIRALO },
  { id: "holafly", name: "Holafly", category: "esim", countries: "all", url: "https://esim.holafly.com/",
    detail: "eSIM с мобильным интернетом для поездок и первых дней после переезда.", tracking: process.env.NEXT_PUBLIC_AFF_HOLAFLY },
  // Insurance
  { id: "safetywing", name: "SafetyWing", category: "insurance", countries: "all", url: "https://safetywing.com/",
    detail: "Медицинская страховка для путешественников и тех, кто живёт за границей. Проверьте, принимается ли полис для визы или ВНЖ.",
    tracking: process.env.NEXT_PUBLIC_AFF_SAFETYWING },
  // Banks
  { id: "revolut", name: "Revolut", category: "bank", countries: ["GB", "FR"], url: "https://www.revolut.com/",
    detail: "Онлайн-банк: счёт и карта через приложение. Требования к документам зависят от страны.", tracking: process.env.NEXT_PUBLIC_AFF_REVOLUT },
  { id: "kaspi", name: "Kaspi.kz", category: "bank", countries: ["KZ"], url: "https://kaspi.kz/",
    detail: "Банк и платёжное приложение в Казахстане. Условия для иностранцев уточняйте в отделении.", tracking: process.env.NEXT_PUBLIC_AFF_KASPI },
  { id: "freedom", name: "Freedom Bank", category: "bank", countries: ["KZ"], url: "https://bankffin.kz/",
    detail: "Банк в Казахстане с онлайн-открытием счёта. Условия для иностранцев уточняйте у банка.", tracking: process.env.NEXT_PUBLIC_AFF_FREEDOM },
  // Housing
  { id: "krisha", name: "Krisha.kz", category: "housing", countries: ["KZ"], url: "https://krisha.kz/",
    detail: "Объявления об аренде и продаже жилья в Казахстане.", tracking: process.env.NEXT_PUBLIC_AFF_KRISHA },
  { id: "housinganywhere", name: "HousingAnywhere", category: "housing", countries: ["FR", "GB"], url: "https://housinganywhere.com/",
    detail: "Аренда жилья на средний срок для переезжающих.", tracking: process.env.NEXT_PUBLIC_AFF_HOUSINGANYWHERE },
  { id: "sahibinden", name: "sahibinden.com", category: "housing", countries: ["TR"], url: "https://www.sahibinden.com/",
    detail: "Объявления об аренде и продаже жилья в Турции.", tracking: process.env.NEXT_PUBLIC_AFF_SAHIBINDEN },
  // translation: no entries yet — add a real certified-translation partner here once there is one.
];

const BY_ID = new Map(AFFILIATES.map((entry) => [entry.id, entry]));

export function affiliateByID(id: string | null | undefined): Affiliate | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** True when real affiliate tracking is configured, i.e. the link must be disclosed as a partner link. */
export function isTracked(entry: Affiliate): boolean {
  return !!entry.tracking?.trim();
}

/** Final outbound URL: official URL (or same-host deep link from env) + affiliate params + utm_source=migrahelp. */
export function affiliateURL(entry: Affiliate): string {
  const base = new URL(entry.url);
  let target = new URL(base);
  const tracking = entry.tracking?.trim();
  if (tracking) {
    if (/^https:\/\//i.test(tracking)) {
      try {
        const deep = new URL(tracking);
        // Only accept a deep link on the official host (or its subdomain), so env typos cannot redirect elsewhere.
        if (deep.hostname === base.hostname || deep.hostname.endsWith(`.${base.hostname.replace(/^www\./, "")}`)) target = deep;
      } catch { /* invalid env value: plain link */ }
    } else {
      for (const [key, value] of new URLSearchParams(tracking.replace(/^\?/, ""))) target.searchParams.set(key, value);
    }
  }
  if (!target.searchParams.has("utm_source")) target.searchParams.set("utm_source", "migrahelp");
  if (!target.searchParams.has("utm_medium")) target.searchParams.set("utm_medium", "referral");
  if (!target.searchParams.has("utm_campaign")) target.searchParams.set("utm_campaign", entry.id);
  return target.toString();
}

/** Internal click-tracking redirect path for an affiliate id. */
export const goPath = (id: string) => `/api/go?to=${encodeURIComponent(id)}`;

/** Entries for the given categories and destination country (ISO code; null = only "all"-country entries). */
export function affiliatesFor(categories: readonly AffiliateCategory[], country?: string | null): Affiliate[] {
  const code = country?.toUpperCase() ?? null;
  return AFFILIATES.filter((entry) => categories.includes(entry.category)
    && (entry.countries === "all" || (code !== null && entry.countries.includes(code))));
}

/** Which affiliate categories fit a PartnerOffers module (module ids used by the pages). */
export const MODULE_AFFILIATE_CATEGORIES: Record<string, readonly AffiliateCategory[]> = {
  general: ["money_transfer", "esim", "bank"],
  family: ["insurance", "housing"],
  health: ["insurance"],
  work: ["bank", "money_transfer"],
  language: ["translation"],
};
