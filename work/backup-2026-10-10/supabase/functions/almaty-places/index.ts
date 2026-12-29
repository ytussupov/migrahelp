import { json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";

type TwoGISItem = {
  id?: string;
  name?: string;
  address_name?: string;
  full_address_name?: string;
  point?: { lat?: number; lon?: number };
  type?: string;
};

type SearchResponse = { result?: { items?: TwoGISItem[]; total?: number } };
type PlaceCategory = "bank" | "government" | "health" | "housing" | "embassy" | "connectivity" | "legal" | "education";
type QuerySpec = { category: PlaceCategory; terms: string[] };

const cityName = "Алматы";
const querySpecs: QuerySpec[] = [
  { category: "bank", terms: ["банк", "банкомат"] },
  { category: "government", terms: ["ЦОН", "центр обслуживания населения", "ХҚКО", "миграционная служба", "государственные органы"] },
  { category: "health", terms: ["поликлиника", "больница", "медицинский центр"] },
  { category: "housing", terms: ["отель", "хостел", "гостиница"] },
  { category: "embassy", terms: ["посольство", "консульство"] },
  { category: "connectivity", terms: ["салон связи", "оператор мобильной связи", "SIM-карта"] },
  { category: "legal", terms: ["нотариус", "юрист по миграции", "бюро переводов", "переводчик"] },
  { category: "education", terms: ["языковая школа", "курсы казахского языка", "школа", "детский сад"] },
];
const allowedCategories = new Set(["all", ...querySpecs.map(({ category }) => category)]);
const fields = "items.id,items.name,items.type,items.point,items.address_name,items.full_address_name";
const PAGE_SIZE = 50;
const MAX_RESULTS_PER_QUERY = 5_000;

function twoGisUrl(key: string, params: Record<string, string>) {
  const url = new URL("https://catalog.api.2gis.com/3.0/items");
  url.searchParams.set("key", key);
  url.searchParams.set("locale", "ru_KZ");
  url.searchParams.set("fields", fields);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  return url;
}

async function search(key: string, params: Record<string, string>): Promise<SearchResponse> {
  const response = await fetch(twoGisUrl(key, params), { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`2GIS API returned ${response.status}`);
  return await response.json() as SearchResponse;
}

async function findAlmatyCityId(key: string): Promise<string> {
  const firstPage = await search(key, { q: cityName, type: "adm_div.city", page: "1", page_size: "50" });
  const items = firstPage.result?.items ?? [];
  const city = items.find((item) => item.type === "adm_div.city" && item.name?.toLocaleLowerCase("ru") === cityName.toLocaleLowerCase("ru"));
  if (!city?.id) throw new Error("Could not resolve Almaty city id in 2GIS catalog");
  return city.id;
}

async function fetchAllMatches(key: string, cityId: string, term: string): Promise<TwoGISItem[]> {
  const results: TwoGISItem[] = [];
  let page = 1;
  let total = 0;
  do {
    const response = await search(key, {
      q: term,
      city_id: cityId,
      page: String(page),
      page_size: String(PAGE_SIZE),
    });
    const result = response.result;
    const items = result?.items ?? [];
    total = result?.total ?? items.length;
    results.push(...items);
    page += 1;
    if (items.length === 0 || results.length >= Math.min(total, MAX_RESULTS_PER_QUERY)) break;
  } while ((page - 1) * PAGE_SIZE < total);
  return results;
}

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  await requireUser(request);
  const key = Deno.env.get("TWOGIS_API_KEY");
  if (!key) return json({ error: "2GIS Places API is not configured" }, 503);

  let body: { category?: unknown };
  try { body = await request.json() as { category?: unknown }; }
  catch { return json({ error: "Request body must be JSON" }, 400); }
  const category = typeof body.category === "string" ? body.category : "all";
  if (!allowedCategories.has(category)) return json({ error: "Unsupported category" }, 400);

  const cityId = await findAlmatyCityId(key);
  const selectedSpecs = category === "all"
    ? querySpecs
    : querySpecs.filter((spec) => spec.category === category);
  const found = await Promise.all(selectedSpecs.flatMap((spec) => spec.terms.map(async (term) => ({
    category: spec.category,
    items: await fetchAllMatches(key, cityId, term),
  }))));

  const unique = new Map<string, {
    id: string; name: string; address: string; category: PlaceCategory; latitude: number; longitude: number;
  }>();
  for (const group of found) {
    for (const item of group.items) {
      const latitude = item.point?.lat;
      const longitude = item.point?.lon;
      if (!item.id || !item.name || typeof latitude !== "number" || typeof longitude !== "number") continue;
      if (latitude < 43.0 || latitude > 43.6 || longitude < 76.5 || longitude > 77.2) continue;
      if (!unique.has(item.id)) unique.set(item.id, {
        id: item.id,
        name: item.name,
        address: item.full_address_name ?? item.address_name ?? cityName,
        category: group.category,
        latitude,
        longitude,
      });
    }
  }

  return json({ source: "2GIS", city: cityName, places: [...unique.values()], fetchedAt: new Date().toISOString() }, 200, {
    "Cache-Control": "public, max-age=300, s-maxage=300",
  });
}));
