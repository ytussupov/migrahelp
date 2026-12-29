/**
 * Legal entity behind MigraHelp (Kazakhstan, ТОО).
 * OWNER: fill in the exact registered name (and BIN if you want it shown) — e.g. from the state registration certificate.
 * Nothing is rendered while a value is an empty string; never put a guessed name here.
 */
export const COMPANY_LEGAL_NAME = "";
/** Business identification number (БИН), optional. */
export const COMPANY_BIN = "";
/** Registered city/country line, optional (e.g. "Казахстан"). */
export const COMPANY_COUNTRY = "KZ";

/**
 * When the guide content was last fact-checked against the official sources (YYYY-MM).
 * Update after each review pass; shown as «Проверено: <месяц год>» on every guide page.
 */
export const CONTENT_VERIFIED_AT = "2026-12";

/** "декабрь 2026" / "December 2026" in the interface language. */
export function formatVerifiedAt(value: string, locale: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  try {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
  } catch {
    return value;
  }
}
