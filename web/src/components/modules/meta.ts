import type { Metadata } from "next";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { getT } from "@/i18n/translate";

/** Localized title/description and hreflang alternates for a module page. */
export async function moduleMetadata(params: Promise<{ lang: string }>, path: string, title: string, description: string): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t(title),
    description: t(description),
    alternates: { canonical: `/${lang}${path}`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}${path}`])) },
    openGraph: { title: t(title), description: t(description), url: `/${lang}${path}` },
  };
}
