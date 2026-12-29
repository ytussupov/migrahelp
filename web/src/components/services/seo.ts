import type { Metadata } from "next";
import { HTML_LANG, LANGS, type Lang } from "@/i18n/config";

/** Title, description, canonical and hreflang alternates for a public page (`path` without the language prefix). */
export function pageMetadata(lang: Lang, path: string, title: string, description: string, type: "website" | "article" = "website"): Metadata {
  return {
    title,
    description,
    alternates: {
      canonical: `/${lang}${path}`,
      languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}${path}`])),
    },
    // Page-level openGraph replaces the layout's, so repeat siteName/locale; og:image comes from opengraph-image.tsx.
    openGraph: { title, description, url: `/${lang}${path}`, locale: HTML_LANG[lang], siteName: "MigraHelp", type },
    twitter: { card: "summary_large_image", title, description },
  };
}
