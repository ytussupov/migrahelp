"use client";

import {
  BedDouble, Book, Briefcase, Building2, HeartPulse, House, Landmark, Library, Mail, MapPin, Pill, Scale, Smartphone, Sun,
  type LucideIcon,
} from "lucide-react";
import { CITIES, type CityID } from "@/lib/cities";
import { callFunction, supabase } from "@/lib/supabase";

/** Same categories as iOS `PlaceCategory` (raw values are the Russian translation keys). */
export const PLACE_CATEGORIES = ["all", "service", "housing", "bank", "health", "connection", "embassy", "legal", "education", "kandas"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];
export const CATEGORY_TITLE: Record<PlaceCategory, string> = {
  all: "Все", service: "ЦОН и госорганы", housing: "Жильё", bank: "Банки", health: "Медицина", connection: "Связь",
  embassy: "Посольства", legal: "Юристы и нотариусы", education: "Школы", kandas: "Центры адаптации кандасов",
};
export const isKazakhCity = (city: CityID) => city === "almaty" || city === "astana";
export const categoryTitle = (category: PlaceCategory, city: CityID) =>
  category === "service" && !isKazakhCity(city) ? "Миграционные и госслужбы" : CATEGORY_TITLE[category];
export const visibleCategories = (city: CityID) => PLACE_CATEGORIES.filter((item) => item !== "kandas" || isKazakhCity(city));

export const SYMBOLS = {
  landmark: Landmark, building: Building2, health: HeartPulse, bed: BedDouble, legal: Scale, school: Book, sun: Sun,
  phone: Smartphone, pill: Pill, mail: Mail, work: Briefcase, library: Library, house: House, pin: MapPin,
} satisfies Record<string, LucideIcon>;
export type PlaceSymbol = keyof typeof SYMBOLS;

/** "2gis" = 2GIS catalog via Edge Function, "directory" = MigraHelp verified places, "osm" = OpenStreetMap (web stand-in for Apple Maps search). */
export type PlaceSource = "2gis" | "directory" | "osm";

export type MigraPlace = {
  id: string; name: string; category: PlaceCategory; detail: string; address: string; rating: string; symbol: PlaceSymbol;
  latitude: number; longitude: number; registrationAvailable: boolean; source: PlaceSource; osmURL?: string;
};

export const pinColor = (category: PlaceCategory) =>
  category === "housing" ? "var(--emerald)" : category === "embassy" ? "#4f46e5" : "var(--brand)";

// --- 2GIS (Almaty, signed-in) — same mapping as TwoGISPlace.model ---
type TwoGISPlace = { id: string; name: string; address: string; category: string; latitude: number; longitude: number };
const TWO_GIS: Record<string, [PlaceCategory, PlaceSymbol]> = {
  bank: ["bank", "landmark"], government: ["service", "building"], health: ["health", "health"], housing: ["housing", "bed"],
  embassy: ["embassy", "landmark"], connectivity: ["connection", "phone"], legal: ["legal", "legal"], education: ["education", "school"],
};

export async function fetchAlmatyPlaces(): Promise<MigraPlace[]> {
  const { places } = await callFunction<{ places: TwoGISPlace[] }>("almaty-places", { category: "all" });
  return places.map((place) => {
    const [category, symbol] = TWO_GIS[place.category] ?? ["service", "pin"];
    return {
      id: place.id, name: place.name, category, symbol, detail: "Каталог 2ГИС", address: place.address || "Алматы", rating: "—",
      latitude: place.latitude, longitude: place.longitude, registrationAvailable: false, source: "2gis",
    };
  });
}

// --- MigraHelp directory (RPC search_places_nearby) — same mapping as PlaceRecord.model ---
type PlaceRecord = {
  id: string; category: string; name: string; description: string | null; address: string | null; city: string;
  rating: number | null; latitude: number; longitude: number; registration_available: boolean | null;
};

const DIRECTORY_SYMBOL: Partial<Record<PlaceCategory, PlaceSymbol>> = { housing: "bed", bank: "landmark", health: "health", connection: "phone", embassy: "landmark" };

export async function fetchDirectoryPlaces(city: CityID): Promise<MigraPlace[]> {
  const [latitude, longitude] = CITIES[city].center;
  const { data, error } = await supabase().rpc("search_places_nearby", {
    p_latitude: latitude, p_longitude: longitude, p_radius_meters: 10000, p_category: null, p_limit: 100,
  });
  if (error || !data) return [];
  return (data as PlaceRecord[]).map((row) => {
    const category: PlaceCategory = row.category === "housing" || row.category === "hotel" ? "housing"
      : row.category === "bank" ? "bank" : row.category === "healthcare" ? "health" : row.category === "connectivity" ? "connection"
      : row.category === "embassy" ? "embassy" : "service";
    const symbol = DIRECTORY_SYMBOL[category] ?? "building";
    return {
      id: row.id.toUpperCase(), name: row.name, category, symbol, detail: row.description ?? CATEGORY_TITLE[category],
      address: row.address ?? row.city, rating: (row.rating ?? 0).toFixed(1), latitude: row.latitude, longitude: row.longitude,
      registrationAvailable: !!row.registration_available, source: "directory",
    };
  });
}

function distanceMeters(a: MigraPlace, b: MigraPlace) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

export async function fetchOSMPlaces(city: CityID, lang: string): Promise<MigraPlace[]> {
  const cacheKey = `migrahelp.map.osm.v1.${city}.${lang}`;
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached) as MigraPlace[];
  } catch { /* storage unavailable */ }

  const response = await fetch(`/api/places?city=${city}&lang=${lang}`);
  if (!response.ok) throw new Error("Places unavailable");
  const results = (await response.json()) as MigraPlace[];
  if (results.length) try { sessionStorage.setItem(cacheKey, JSON.stringify(results)); } catch { /* quota */ }
  return results;
}

/** Merges sources, dropping duplicates within 45 m that share a name (like the iOS de-duplication). */
export function mergePlaces(...lists: MigraPlace[][]): MigraPlace[] {
  const merged: MigraPlace[] = [];
  for (const place of lists.flat()) {
    if (!merged.some((other) => other.id === place.id || (other.name.toLowerCase() === place.name.toLowerCase() && distanceMeters(other, place) < 45))) merged.push(place);
  }
  return merged;
}

export const directionsURL = (place: MigraPlace) =>
  `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;
export const mapsURL = (place: MigraPlace) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.latitude},${place.longitude}`)}`;
