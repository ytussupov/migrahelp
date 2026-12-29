import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANG, isLang } from "@/i18n/config";

/**
 * Invite link https://www.migrahelp.org/r/<CODE>. The middleware adds the language prefix (saved choice or
 * Accept-Language, default ru), so this handler serves /<lang>/r/<CODE> and sends the visitor to sign-up with
 * `?ref=CODE`; the client (AuthProvider → captureAttribution) keeps the code and redeems it after sign-up.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ lang: string; code: string }> }) {
  const { lang: rawLang, code: rawCode } = await params;
  const lang = isLang(rawLang) ? rawLang : DEFAULT_LANG;
  const code = decodeURIComponent(rawCode).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const url = request.nextUrl.clone();
  url.search = "";
  if (!/^[A-Z0-9]{4,16}$/.test(code)) {
    url.pathname = `/${lang}/invite`;
    return NextResponse.redirect(url);
  }
  url.pathname = `/${lang}/login`;
  url.searchParams.set("mode", "signup");
  url.searchParams.set("ref", code);
  // Keep campaign tags of the shared link for first-touch attribution.
  for (const [key, value] of request.nextUrl.searchParams) if (key.startsWith("utm_")) url.searchParams.set(key, value.slice(0, 80));
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
