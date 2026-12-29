"use client";

import { useI18n } from "@/i18n/client";
import { useStoredValue } from "@/lib/useStoredValue";
import { CITY_GUIDES, cityGuideProgressKey, type CityGuideID } from "@/data/cityGuides";
import { Checklist } from "./Checklist";
import { ProgressBar } from "./parts";

/** Checklist sections of a city guide; progress is kept per city, in the same format as iOS. */
export function CityGuideSections({ city }: { city: CityGuideID }) {
  const { t } = useI18n();
  const [stored, setStored] = useStoredValue<string[]>(cityGuideProgressKey(city), []);
  const completed = new Set(Array.isArray(stored) ? stored : []);
  const toggle = (id: string) => {
    const next = new Set(completed);
    if (next.has(id)) next.delete(id); else next.add(id);
    setStored([...next].sort());
  };

  return (
    <>
      {CITY_GUIDES[city].sections.map((section) => {
        const done = section.steps.filter((step) => completed.has(step.id)).length;
        return (
          <section key={section.id} className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-bold tracking-tight md:text-xl">{t(section.title)}</h2>
              <span className="text-xs font-bold text-brand">{done} / {section.steps.length}</span>
            </div>
            <ProgressBar value={done} total={Math.max(section.steps.length, 1)} label={t(section.title)} />
            <Checklist steps={section.steps} completed={completed} onToggle={toggle} t={t} />
          </section>
        );
      })}
    </>
  );
}
