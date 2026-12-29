"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Info, Landmark } from "lucide-react";
import { INSTITUTION_COLUMNS, readsRussian, THEMES, type EducationInstitution } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { LoadState } from "./ClientKit";
import { NoticeCard } from "./ModuleKit";

const tint = THEMES.family.tint;

/** Official university websites grouped by city (UniversitiesView). */
export function Universities({ initial }: { initial: EducationInstitution[] | null }) {
  const { t, lang } = useI18n();
  const [institutions, setInstitutions] = useState<EducationInstitution[]>(initial ?? []);
  const [isLoading, setIsLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError(null);
    const { data, error } = await supabase().from("education_institutions").select(INSTITUTION_COLUMNS)
      .eq("kind", "university").order("city").order("name_ru");
    if (error) setError(error.message); else setInstitutions((data ?? []) as EducationInstitution[]);
    setIsLoading(false);
  }, []);
  useEffect(() => { if (!initial) void load(); }, [initial, load]);

  const cities = [...new Set(institutions.map((item) => item.city))].sort();
  return (
    <section className="space-y-4" aria-labelledby="universities">
      <h2 id="universities" className="flex items-center gap-2 text-lg font-bold"><Landmark size={19} style={{ color: tint }} />{t("Университеты")}</h2>
      <LoadState isLoading={isLoading && institutions.length === 0} error={error} retry={load} />
      {cities.map((city) => (
        <div key={city} className="space-y-2">
          <h3 className="text-[15px] font-bold">{t(city)}</h3>
          <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {institutions.filter((item) => item.city === city).map((item) => {
              let host = item.website;
              try { host = new URL(item.website).host; } catch { /* keep raw */ }
              return (
                <li key={item.id}>
                  <a href={item.website} target="_blank" rel="noopener noreferrer"
                    className="flex h-full items-center gap-3 rounded-2xl bg-card p-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[11px]" style={{ color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}><Landmark size={17} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{readsRussian(lang) ? item.name_ru : item.name_en}</span>
                      <span className="block text-[11px] text-slate">{host}</span>
                    </span>
                    <ArrowUpRight size={13} className="text-slate" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {institutions.length > 0 && (
        <NoticeCard icon={Info} tint={tint}>{t("Условия поступления для иностранцев, стоимость и сроки уточняйте на сайте университета.")}</NoticeCard>
      )}
    </section>
  );
}
