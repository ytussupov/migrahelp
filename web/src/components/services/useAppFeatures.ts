"use client";

import { useEffect, useState } from "react";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

/** Server-configured features (Edge Function `app-config`, same as iOS AppConfig); unknown until loaded. */
export type AppFeatures = { letter_drafts?: boolean; places_2gis?: boolean; [key: string]: boolean | undefined };

let cached: Promise<AppFeatures> | null = null;
function loadFeatures(): Promise<AppFeatures> {
  cached ??= fetch(`${SUPABASE_URL}/functions/v1/app-config`, { headers: { apikey: SUPABASE_ANON_KEY } })
    .then((response): Promise<{ features?: AppFeatures }> => (response.ok ? response.json() : Promise.resolve({})))
    .then((payload) => payload?.features ?? {})
    .catch(() => { cached = null; return {}; });
  return cached;
}

export function useAppFeatures(): AppFeatures | null {
  const [features, setFeatures] = useState<AppFeatures | null>(null);
  useEffect(() => {
    let active = true;
    loadFeatures().then((value) => { if (active) setFeatures(value); });
    return () => { active = false; };
  }, []);
  return features;
}
