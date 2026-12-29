/** Destinations supported by the app (same set as iOS `MapCity`). */
export const CITIES = {
  almaty: { id: "almaty", country: "KZ", title: "Алматы", queryName: "Almaty", center: [43.238, 76.945], bounds: [[43.0, 76.55], [43.55, 77.2]] },
  astana: { id: "astana", country: "KZ", title: "Астана", queryName: "Astana", center: [51.1694, 71.4491], bounds: [[50.9, 71.1], [51.45, 71.85]] },
  paris: { id: "paris", country: "FR", title: "Париж", queryName: "Paris", center: [48.8566, 2.3522], bounds: [[48.65, 2.05], [49.05, 2.65]] },
  london: { id: "london", country: "GB", title: "Лондон", queryName: "London", center: [51.5072, -0.1276], bounds: [[51.25, -0.55], [51.8, 0.35]] },
  "new-york": { id: "new-york", country: "US", title: "Нью-Йорк", queryName: "New York", center: [40.7128, -74.006], bounds: [[40.45, -74.35], [41.0, -73.65]] },
  istanbul: { id: "istanbul", country: "TR", title: "Стамбул", queryName: "Istanbul", center: [41.0082, 28.9784], bounds: [[40.8, 28.5], [41.35, 29.45]] },
  dubai: { id: "dubai", country: "AE", title: "Дубай", queryName: "Dubai", center: [25.2048, 55.2708], bounds: [[24.75, 54.9], [25.4, 55.65]] },
} as const satisfies Record<string, { id: string; country: string; title: string; queryName: string; center: [number, number]; bounds: [[number, number], [number, number]] }>;

export type CityID = keyof typeof CITIES;
export const CITY_IDS = Object.keys(CITIES) as CityID[];
export const isCityID = (value: string | null | undefined): value is CityID => !!value && value in CITIES;

/** Same mapping as iOS `MapCity.destination(countryCode:cityName:)`. */
export function cityFromProfile(country?: string | null, city?: string | null): CityID {
  switch ((country ?? "KZ").toUpperCase()) {
    case "FR": return "paris";
    case "US": return "new-york";
    case "GB": case "UK": return "london";
    case "TR": return "istanbul";
    case "AE": return "dubai";
    default: return /almaty|алматы/i.test(city ?? "") ? "almaty" : "astana";
  }
}
