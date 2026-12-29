"use client";

import { useCallback, useEffect, useState } from "react";
import { cityFromProfile, CITIES, isCityID, type CityID } from "./cities";

const KEY = "migrahelp.web.destination";
const EVENT = "migrahelp:destination";

/** The user's destination city, shared across pages; signed-in users also save it to their profile. */
export function useDestination(): [CityID, (city: CityID) => void] {
  const [city, setCity] = useState<CityID>("astana");
  useEffect(() => {
    const read = () => {
      let stored: string | null = null;
      try { stored = localStorage.getItem(KEY); } catch { /* storage blocked (Safari private mode, disabled cookies) */ }
      setCity(isCityID(stored) ? stored : "astana");
    };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  const update = useCallback((next: CityID) => {
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [city, update];
}

export function applyProfileDestination(country?: string | null, cityName?: string | null) {
  const id = cityFromProfile(country, cityName);
  try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVENT));
}

export const profileFieldsFor = (city: CityID) => ({ destination_country: CITIES[city].country, city: CITIES[city].queryName });
