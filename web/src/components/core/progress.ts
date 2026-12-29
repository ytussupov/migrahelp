"use client";

import type { CityID } from "@/lib/cities";
import { CITY_GUIDES, isCityGuideID } from "@/data/cityGuides";
import { KAZAKHSTAN_PATH } from "@/data/migrationPath";
import { useStoredValue } from "@/lib/useStoredValue";

/** Same route progress as DashboardView.completedRouteSteps (synced keys shared with iOS). */
export function useRouteProgress(city: CityID) {
  const isKazakhstan = city === "almaty" || city === "astana";
  const [migration] = useStoredValue<unknown>("migrahelp.migration-path.progress", {});
  const [newYork] = useStoredValue<unknown>("migrahelp.city-guide.progress.new-york", []);
  const [paris] = useStoredValue<unknown>("migrahelp.city-guide.progress.paris", []);
  const [london] = useStoredValue<unknown>("migrahelp.city-guide.progress.london", []);
  const [istanbul] = useStoredValue<unknown>("migrahelp.city-guide.progress.istanbul", []);
  const [dubai] = useStoredValue<unknown>("migrahelp.city-guide.progress.dubai", []);

  let done = 0;
  if (!isKazakhstan) {
    const byCity: Partial<Record<CityID, unknown>> = { "new-york": newYork, paris, london, istanbul, dubai };
    const ids = byCity[city];
    done = Array.isArray(ids) ? new Set(ids).size : 0;
  } else if (Array.isArray(migration)) {
    // Legacy format: one flat set of ids with a country prefix.
    done = new Set(migration.filter((id): id is string => typeof id === "string" && id.startsWith("kz."))).size;
  } else if (migration && typeof migration === "object") {
    const ids = (migration as Record<string, unknown>).kazakhstan;
    done = Array.isArray(ids) ? new Set(ids).size : 0;
  }
  // Same totals as iOS: the Kazakhstan migration path, or every checklist step of the city guide.
  const steps = isKazakhstan ? KAZAKHSTAN_PATH.length
    : isCityGuideID(city) ? CITY_GUIDES[city].sections.reduce((sum, section) => sum + section.steps.length, 0) : 0;
  const total = Math.max(steps, 1);
  done = Math.min(done, total);
  return { done, total, progress: Math.min(done / total, 1), isKazakhstan };
}
