export const LANGS = ["ru", "en", "kk", "tr", "zh", "hi"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "ru";

export const LANG_NAMES: Record<Lang, string> = {
  ru: "Русский", en: "English", kk: "Қазақша", tr: "Türkçe", zh: "中文", hi: "हिन्दी",
};

/** Value stored in profiles.preferred_language (same codes as the iOS app). */
export const PROFILE_LANG: Record<Lang, string> = { ru: "ru", en: "en", kk: "kk", tr: "tr", zh: "zh-Hans", hi: "hi" };
export const HTML_LANG: Record<Lang, string> = { ru: "ru", en: "en", kk: "kk", tr: "tr", zh: "zh-Hans", hi: "hi" };

export function isLang(value: string | undefined | null): value is Lang {
  return !!value && (LANGS as readonly string[]).includes(value);
}
