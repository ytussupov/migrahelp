import type { MigraPlace, PlaceCategory, PlaceSymbol } from "@/components/core/map/places";
import { CITIES, type CityID } from "@/lib/cities";
import { SITE_URL } from "@/lib/site";

/** OpenStreetMap places for a city via Overpass, fetched on the server and cached (see /api/places). */
// --- OpenStreetMap via Overpass: OSM tags mapped to the same categories as the iOS Apple Maps searches ---
const OSM_QUERIES: { filter: string; category: PlaceCategory; symbol: PlaceSymbol; limit: number }[] = [
  { filter: `nwr["amenity"="bank"]["name"]`, category: "bank", symbol: "landmark", limit: 120 },
  { filter: `nwr["amenity"="atm"][~"^(name|operator|brand)$"~"."]`, category: "bank", symbol: "landmark", limit: 60 },
  { filter: `nwr["amenity"="townhall"]["name"]`, category: "service", symbol: "building", limit: 50 },
  { filter: `nwr["office"="government"]["name"]`, category: "service", symbol: "building", limit: 80 },
  { filter: `nwr["amenity"="post_office"]`, category: "service", symbol: "mail", limit: 50 },
  { filter: `nwr["amenity"~"^(hospital|clinic)$"]["name"]`, category: "health", symbol: "health", limit: 100 },
  { filter: `nwr["amenity"="pharmacy"]["name"]`, category: "health", symbol: "pill", limit: 60 },
  { filter: `nwr["tourism"~"^(hotel|hostel)$"]["name"]`, category: "housing", symbol: "bed", limit: 100 },
  { filter: `nwr[~"^(amenity|office)$"~"^(embassy|diplomatic)$"]["name"]`, category: "embassy", symbol: "landmark", limit: 80 },
  { filter: `nwr["office"~"^(lawyer|notary)$"]["name"]`, category: "legal", symbol: "legal", limit: 60 },
  { filter: `nwr["amenity"~"^(school|language_school)$"]["name"]`, category: "education", symbol: "school", limit: 70 },
  { filter: `nwr["amenity"="library"]["name"]`, category: "education", symbol: "library", limit: 40 },
  { filter: `nwr["shop"~"^(mobile_phone|telecommunication)$"]["name"]`, category: "connection", symbol: "phone", limit: 60 },
];

// Public Overpass instances (wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances).
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
type OverpassElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

function distanceMeters(a: MigraPlace, b: MigraPlace) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}


export async function loadOSMPlaces(city: CityID, lang: string): Promise<MigraPlace[]> {
  const { center, queryName } = CITIES[city];
  // Central ~16×16 km box: the whole metro area makes Overpass queries slow or time out.
  const [lat, lon] = center;
  const dLat = 0.075, dLon = 0.075 / Math.cos((lat * Math.PI) / 180);
  const [south, west, north, east] = [lat - dLat, lon - dLon, lat + dLat, lon + dLon];
  const query = `[out:json][timeout:50][bbox:${south},${west},${north},${east}];\n`
    + OSM_QUERIES.map((item) => `${item.filter};out center ${item.limit};`).join("\n");
  // Public Overpass servers are often overloaded: ask all mirrors at once and use the first good answer.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);
  let elements: OverpassElement[];
  try {
    elements = await Promise.any(OVERPASS_ENDPOINTS.map(async (endpoint) => {
      const response = await fetch(endpoint, {
        method: "POST", body: new URLSearchParams({ data: query }), signal: controller.signal, next: { revalidate: 86_400 },
        // Overpass rejects anonymous clients; identify the app as its usage policy asks.
        headers: { "User-Agent": `MigraHelp/1.0 (+${SITE_URL})`, Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      return ((await response.json()) as { elements: OverpassElement[] }).elements;
    }));
  } catch {
    throw new Error("Overpass unavailable");
  } finally {
    clearTimeout(timer);
    controller.abort();
  }

  const results: MigraPlace[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (latitude === undefined || longitude === undefined) continue;
    const spec = OSM_QUERIES.find(({ filter }) => matchesTags(filter, tags));
    if (!spec) continue;
    // Dubai OSM names are often Arabic only in `name`: prefer the English name for non-Arabic readers.
    const localName = lang !== "ar" && /[\u0600-\u06FF]/.test(tags.name ?? "") ? tags["name:en"] || tags.name : tags.name;
    const name = tags[`name:${lang}`] || localName || tags.brand || tags.operator || tags["name:en"];
    if (!name) continue;
    const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(", ");
    const address = [street, tags["addr:city"]].filter(Boolean).join(", ") || queryName;
    const place: MigraPlace = {
      id: `osm-${element.type}-${element.id}`, name, category: spec.category, symbol: spec.symbol, detail: "OpenStreetMap · открытые данные",
      address, rating: "—", latitude, longitude, source: "osm", osmURL: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      registrationAvailable: false,
    };
    if (!results.some((other) => other.id === place.id || (other.name === place.name && distanceMeters(other, place) < 45))) results.push(place);
  }
  return results;
}

/** Decides which query an element came from by its tags (Overpass output does not say). */
function matchesTags(filter: string, tags: Record<string, string>) {
  const amenity = tags.amenity ?? "", office = tags.office ?? "", tourism = tags.tourism ?? "", shop = tags.shop ?? "";
  if (filter.includes(`"amenity"="bank"`)) return amenity === "bank";
  if (filter.includes(`"amenity"="atm"`)) return amenity === "atm";
  if (filter.includes(`"amenity"="townhall"`)) return amenity === "townhall";
  if (filter.includes(`"office"="government"`)) return office === "government";
  if (filter.includes(`"amenity"="post_office"`)) return amenity === "post_office";
  if (filter.includes("hospital|clinic")) return amenity === "hospital" || amenity === "clinic";
  if (filter.includes(`"amenity"="pharmacy"`)) return amenity === "pharmacy";
  if (filter.includes("hotel|hostel")) return tourism === "hotel" || tourism === "hostel";
  if (filter.includes("embassy|diplomatic")) return amenity === "embassy" || office === "diplomatic";
  if (filter.includes("lawyer|notary")) return office === "lawyer" || office === "notary";
  if (filter.includes("school|language_school")) return amenity === "school" || amenity === "language_school";
  if (filter.includes(`"amenity"="library"`)) return amenity === "library";
  if (filter.includes("mobile_phone|telecommunication")) return shop === "mobile_phone" || shop === "telecommunication";
  return false;
}

