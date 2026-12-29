import { after, NextResponse, type NextRequest } from "next/server";
import { affiliateByID, affiliateURL } from "@/data/affiliates";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

/**
 * Outbound partner redirect: /api/go?to=<affiliate id>. Only ids from the `AFFILIATES` whitelist are accepted (no open
 * redirect: the target URL is never read from the request). Records an anonymous daily click counter via the
 * `record_affiliate_click` RPC (no user, IP or device data) after the response is sent.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("to")?.trim().toLowerCase() ?? "";
  const entry = /^[a-z0-9][a-z0-9._-]{0,63}$/.test(id) ? affiliateByID(id) : undefined;
  if (!entry) return NextResponse.redirect(new URL("/", request.nextUrl.origin), 302);

  // Prefetchers and link-preview bots would inflate the counter.
  const purpose = request.headers.get("purpose") ?? request.headers.get("sec-purpose") ?? "";
  if (!/prefetch|prerender/i.test(purpose)) {
    after(async () => {
      try {
        await fetch(`${SUPABASE_URL}/rest/v1/rpc/record_affiliate_click`, {
          method: "POST",
          headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ p_affiliate_id: entry.id }),
          signal: AbortSignal.timeout(3_000),
        });
      } catch { /* counting is best effort */ }
    });
  }

  const response = NextResponse.redirect(affiliateURL(entry), 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
