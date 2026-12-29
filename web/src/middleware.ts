import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANG, isLang, LANGS } from "./i18n/config";

/** Sends visitors without a language prefix to /<lang>/…, using the saved choice or the browser language. */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/")[1];
  if (isLang(first)) return NextResponse.next();
  const saved = request.cookies.get("lang")?.value;
  const accepted = (request.headers.get("accept-language") ?? "").toLowerCase().split(",").map((part) => part.trim().slice(0, 2));
  const lang = isLang(saved) ? saved : (accepted.find((code) => (LANGS as readonly string[]).includes(code)) ?? DEFAULT_LANG);
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|auth/callback|favicon.ico|icon.png|robots.txt|sitemap.xml|manifest.webmanifest|sw.js|.*\\.(?:png|jpg|svg|webp|ico|txt|xml|json)).*)"],
};
