"use client";

import { useEffect, useState } from "react";
import { intlCountry, type IntlCountry } from "@/data/intlTools";
import { CITIES } from "@/lib/cities";
import { useDestination } from "@/lib/destination";

/** Country picker state that starts from the selected destination (US/GB/FR/TR/AE), USA otherwise. */
export function useIntlCountry(): [IntlCountry, (country: IntlCountry) => void] {
  const [city] = useDestination();
  const [country, setCountry] = useState<IntlCountry>("US");
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const fromDestination = intlCountry(CITIES[city].country);
    if (!touched && fromDestination) setCountry(fromDestination);
  }, [city, touched]);
  return [country, (next) => { setTouched(true); setCountry(next); }];
}
