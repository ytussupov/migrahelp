import { NextResponse, type NextRequest } from "next/server";
import { isLang } from "@/i18n/config";
import { isCityID } from "@/lib/cities";
import { loadOSMPlaces } from "@/lib/osmPlaces";

/**
 * Map places from OpenStreetMap for one city. Fetched here (not in the browser) so one cached Overpass
 * response serves every visitor for a day, and slow public Overpass servers don't block the map.
 */
/** Overpass can take ~30–50 s for a big city; responses are then cached by the CDN for a day. */
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get("city");
  const lang = request.nextUrl.searchParams.get("lang") ?? "ru";
  if (!isCityID(city) || !isLang(lang)) return NextResponse.json({ error: "Unknown city or language" }, { status: 400 });
  try {
    const places = await loadOSMPlaces(city, lang);
    return NextResponse.json(places, {
      headers: { "Cache-Control": places.length ? "public, s-maxage=86400, stale-while-revalidate=604800" : "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Places unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
