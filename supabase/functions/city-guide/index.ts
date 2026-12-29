import { json, safeHandler } from "../_shared/http.ts";

/**
 * Almaty city guide from the 2GIS Catalog API: restaurants, hotels and the Golden Square, sorted by 2GIS rating.
 * The API key stays on the server (TWOGIS_API_KEY). Results are not stored, only cached briefly by the CDN.
 */
type TwoGISItem = {
  id?: string;
  name?: string;
  address_name?: string;
  full_address_name?: string;
  point?: { lat?: number; lon?: number };
  reviews?: { general_rating?: number; general_review_count?: number };
  rubrics?: { name?: string; kind?: string }[];
  contact_groups?: { contacts?: { type?: string; value?: string; text?: string }[] }[];
};

type Section = "food" | "hotels" | "golden";
const ALMATY = { lat: 43.238, lon: 76.945 };
const GOLDEN_SQUARE = { lat: 43.2255, lon: 76.952 };

const queries: Record<Section, { terms: string[]; point: { lat: number; lon: number }; radius: number }> = {
  food: { terms: ["ресторан", "кафе"], point: ALMATY, radius: 12_000 },
  hotels: { terms: ["гостиница"], point: ALMATY, radius: 15_000 },
  golden: { terms: ["кафе", "ресторан"], point: GOLDEN_SQUARE, radius: 1_300 },
};

Deno.serve(safeHandler(async (request) => {
  const key = Deno.env.get("TWOGIS_API_KEY")?.trim();
  if (!key) return json({ error: "2GIS is not configured" }, 503);
  const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
  const section = (["food", "hotels", "golden"].includes(body.section) ? body.section : "food") as Section;
  const spec = queries[section];

  const responses = await Promise.all(spec.terms.map(async (term) => {
    const url = new URL("https://catalog.api.2gis.com/3.0/items");
    url.searchParams.set("key", key);
    url.searchParams.set("q", term);
    url.searchParams.set("point", `${spec.point.lon},${spec.point.lat}`);
    url.searchParams.set("radius", String(spec.radius));
    url.searchParams.set("sort", "rating");
    url.searchParams.set("page_size", "30");
    url.searchParams.set("locale", "ru_KZ");
    url.searchParams.set("fields", "items.point,items.address_name,items.full_address_name,items.reviews,items.rubrics,items.contact_groups");
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`2GIS API returned ${response.status}`);
    return (await response.json())?.result?.items as TwoGISItem[] ?? [];
  }));

  const places = new Map<string, Record<string, unknown>>();
  for (const item of responses.flat()) {
    const lat = item.point?.lat, lon = item.point?.lon;
    if (!item.id || !item.name || typeof lat !== "number" || typeof lon !== "number" || places.has(item.id)) continue;
    const phone = item.contact_groups?.flatMap((group) => group.contacts ?? []).find((contact) => contact.type === "phone");
    places.set(item.id, {
      id: item.id.split("_")[0],
      name: item.name,
      address: item.address_name ?? item.full_address_name ?? "Алматы",
      latitude: lat,
      longitude: lon,
      rating: item.reviews?.general_rating ?? null,
      review_count: item.reviews?.general_review_count ?? 0,
      rubric: item.rubrics?.find((rubric) => rubric.kind === "primary")?.name ?? item.rubrics?.[0]?.name ?? null,
      phone: phone?.text ?? phone?.value ?? null,
    });
  }
  const sorted = [...places.values()].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || Number(b.review_count) - Number(a.review_count));
  return json({ source: "2GIS", section, places: sorted.slice(0, 40) }, 200, { "Cache-Control": "public, max-age=1800" });
}));
