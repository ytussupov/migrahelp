/** Offline phrasebooks for international destinations (same model as iOS IntlPhrasebook.swift). */
import { INTL_PHRASES } from "./intlPhrasesData";

export type IntlPhraseCategory = "docs" | "housing" | "health" | "bank" | "work" | "transport" | "shopping" | "emergency";

export type IntlPhrase = {
  id: string;
  category: IntlPhraseCategory;
  /** Phrase in the destination language. */
  text: string;
  /** Approximate pronunciation in Cyrillic. */
  cyrillic: string;
  /** Latin transliteration (Arabic only). */
  latin?: string;
  /** Russian meaning — translation key. */
  meaning: string;
};

export const INTL_PHRASEBOOK_COUNTRIES = ["us", "uk", "fr", "tr", "ae"] as const;
export type IntlPhrasebookCountry = (typeof INTL_PHRASEBOOK_COUNTRIES)[number];
export const isIntlPhrasebookCountry = (value: string | null | undefined): value is IntlPhrasebookCountry =>
  !!value && (INTL_PHRASEBOOK_COUNTRIES as readonly string[]).includes(value);

export const INTL_PHRASEBOOK_META: Record<IntlPhrasebookCountry, {
  /** Russian title of the language (translation key). */
  title: string;
  /** Short badge shown next to each phrase. */
  badge: string;
  /** BCP-47 tag for the `lang` attribute. */
  htmlLang: string;
  /** Preferred speech voices, best first. */
  voices: string[];
  rtl: boolean;
}> = {
  us: { title: "Английский (США)", badge: "EN", htmlLang: "en-US", voices: ["en-US"], rtl: false },
  uk: { title: "Английский (Великобритания)", badge: "EN", htmlLang: "en-GB", voices: ["en-GB"], rtl: false },
  fr: { title: "Французский", badge: "FR", htmlLang: "fr-FR", voices: ["fr-FR"], rtl: false },
  tr: { title: "Турецкий", badge: "TR", htmlLang: "tr-TR", voices: ["tr-TR"], rtl: false },
  ae: { title: "Арабский (ОАЭ)", badge: "AR", htmlLang: "ar-AE", voices: ["ar-AE", "ar-SA", "ar"], rtl: true },
};

export const INTL_PHRASE_CATEGORIES: { id: IntlPhraseCategory; title: string }[] = [
  { id: "docs", title: "Документы" },
  { id: "housing", title: "Жильё" },
  { id: "health", title: "Врач и аптека" },
  { id: "bank", title: "Банк и деньги" },
  { id: "work", title: "Работа" },
  { id: "transport", title: "Транспорт" },
  { id: "shopping", title: "Покупки и услуги" },
  { id: "emergency", title: "Экстренные случаи" },
];

export const intlPhrases = (country: IntlPhrasebookCountry): IntlPhrase[] => INTL_PHRASES[country];

/** Destination city → phrasebook (cities without one, e.g. Kazakhstan, return undefined). */
const BY_CITY: Record<string, IntlPhrasebookCountry> = {
  "new-york": "us", london: "uk", paris: "fr", istanbul: "tr", dubai: "ae",
};
export const intlPhrasebookFor = (city: string): IntlPhrasebookCountry | undefined => BY_CITY[city];
