import type { MetadataRoute } from "next";
import { HTML_LANG, LANGS } from "@/i18n/config";
import { CITY_IDS } from "@/lib/cities";
import { SITE_URL } from "@/lib/site";
import { CITY_GUIDE_IDS } from "@/data/cityGuides";
import { ALL_GUIDES } from "@/data/guides";
import { relocationCategories } from "@/data/relocationServices";
import { INTL_PHRASEBOOK_COUNTRIES } from "@/data/intlPhrasebook";
import { fetchLawUpdates } from "@/lib/community";

/** Public, statically generated pages (paths without the language prefix); every path is listed for each language. */
const PUBLIC_PATHS: string[] = [
  "",
  "/services",
  "/paths",
  "/almaty",
  "/tools/salary",
  "/tools/status",
  "/tools/check",
  "/about",
  "/business",
  "/invite",
  "/news",
  "/community",
  ...CITY_IDS.map((city) => `/services/${city}`),
  ...CITY_IDS.flatMap((city) => relocationCategories(city).map((category) => `/services/${city}/${category.id}`)),
  ...ALL_GUIDES.map((guide) => `/guides/${guide.id}`),
  ...CITY_GUIDE_IDS.map((city) => `/city/${city}`),
  ...INTL_PHRASEBOOK_COUNTRIES.map((country) => `/phrasebook/${country}`),
];

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const news = await fetchLawUpdates(500).catch(() => []);
  return [...PUBLIC_PATHS, ...news.map((item) => `/news/${item.id}`)].flatMap((path) => LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : path.split("/").length <= 2 ? 0.8 : 0.6,
    alternates: { languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `${SITE_URL}/${code}${path}`])) },
  })));
}
