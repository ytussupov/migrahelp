import { NextResponse } from "next/server";

/** Official National Bank of Kazakhstan rates (same feed as the iOS dashboard). nationalbank.kz has no CORS, so the server fetches it. */
export const revalidate = 3600;

const CODES = ["USD", "EUR", "RUB"] as const;

type RatesPayload = { rates: { code: string; value: string }[]; asOf: string };

function todayInAlmaty(): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Almaty", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("day")}.${get("month")}.${get("year")}`;
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? "";

/** Mirrors NBKRateParser: rate = description / quant, formatted "%.2f ₸". */
function parseRates(xml: string): RatesPayload {
  const rates: Record<string, string> = {};
  let asOf = "";
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = match[1];
    const currency = tag(item, "title");
    const amount = Number(tag(item, "description").replace(",", ".")) || 0;
    const count = Number(tag(item, "quant")) || 1;
    asOf ||= tag(item, "pubDate");
    if ((CODES as readonly string[]).includes(currency) && amount > 0 && count > 0) rates[currency] = `${(amount / count).toFixed(2)} ₸`;
  }
  asOf ||= tag(xml, "date");
  return { rates: CODES.flatMap((code) => (rates[code] ? [{ code, value: rates[code] }] : [])), asOf };
}

export async function GET() {
  try {
    const url = `https://nationalbank.kz/rss/get_rates.cfm?fdate=${todayInAlmaty()}`;
    const response = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return NextResponse.json({ rates: [], asOf: "" } satisfies RatesPayload, { status: 502 });
    return NextResponse.json(parseRates(await response.text()));
  } catch {
    return NextResponse.json({ rates: [], asOf: "" } satisfies RatesPayload, { status: 502 });
  }
}
