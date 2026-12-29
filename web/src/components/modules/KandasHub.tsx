"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Banknote, BookA, ChevronRight, MapPin, Map as MapIcon, Route, ShieldCheck, X } from "lucide-react";
import { KANDAS_REGIONS_SELECT, KANDAS_ROADMAP_PATH, normalizeRegion, THEMES, type KandasRegion, type RoadmapRecord } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { LoadState } from "./ClientKit";
import { ModuleRow } from "./ModuleKit";

const tint = THEMES.kandas.tint;
const KandasMap = dynamic(() => import("./KandasMap"), {
  ssr: false,
  loading: () => <div className="h-[260px] animate-pulse rounded-[20px] bg-card md:h-[380px]" />,
});

export async function fetchKandasRegions(): Promise<KandasRegion[]> {
  const { data, error } = await supabase().from("kandas_regions").select(KANDAS_REGIONS_SELECT).order("quota_kandas", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as KandasRegion[]).map(normalizeRegion);
}

/** Roadmap link, subsidy calculator and the regions map (KandasHubView). */
export function KandasHub({ initialRegions, initialStepCount }: { initialRegions: KandasRegion[] | null; initialStepCount: number | null }) {
  const { t, href } = useI18n();
  const [regions, setRegions] = useState<KandasRegion[]>(initialRegions ?? []);
  const [stepCount, setStepCount] = useState<number | null>(initialStepCount);
  const [isLoading, setIsLoading] = useState(!initialRegions);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<KandasRegion | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError(null);
    try {
      const [loadedRegions, roadmap] = await Promise.all([
        fetchKandasRegions(),
        supabase().from("roadmaps").select(KANDAS_ROADMAP_PATH.split("select=")[1]).eq("slug", "kandas_flow").maybeSingle(),
      ]);
      setRegions(loadedRegions);
      const record = roadmap.data as unknown as RoadmapRecord | null;
      if (record) setStepCount(record.roadmap_steps.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setIsLoading(false);
  }, []);
  useEffect(() => { if (!initialRegions) void load(); }, [initialRegions, load]);

  const labelFor = useCallback((region: KandasRegion) => ({ name: t(region.name_ru), center: t(region.admin_center_ru) }), [t]);
  const year = regions[0]?.quota_year;
  const total = regions.reduce((sum, region) => sum + region.quota_kandas, 0);

  return (
    <div className="space-y-5">
      <LoadState isLoading={isLoading && regions.length === 0} error={error} retry={load} />
      <div className="grid gap-3 md:grid-cols-2">
        {stepCount !== null && (
          <ModuleRow href={href("/kandas/path")} icon={Route} tint={tint} badge={String(stepCount)}
            title={t("Путь кандаса")} detail={t("Статус → ВНЖ → гражданство · документы и переводы")} />
        )}
        {regions.length > 0 && (
          <ModuleRow href={href("/kandas/subsidy")} icon={Banknote} tint={tint}
            title={t("Калькулятор субсидий")} detail={t("Переезд, аренда и сертификат на жильё")} />
        )}
        <ModuleRow href={href("/guides/kandas.language")} icon={BookA} tint={tint}
          title={t("Язык и алфавит")} detail={t("Кириллица, латиница и написание ФИО")} />
        <ModuleRow href={href("/guides/family.nostrification")} icon={BadgeCheck} tint={tint}
          title={t("Признание дипломов")} detail={t("Нострификация документов об образовании")} />
        <ModuleRow href="https://egov.kz/ru/services/presale/P663" external icon={ShieldCheck} tint={tint}
          title={t("Статус кандаса · eGov.kz")} detail={t("Бесплатно · присвоение до 30 рабочих дней, продление до 3")} />
        <ModuleRow href="https://egov.kz/ru/services/presale/P666" external icon={MapPin} tint={tint}
          title={t("Включение в региональную квоту · eGov.kz")} detail={t("Бесплатно · до 14 рабочих дней")} />
        <ModuleRow href="https://erulik.kz/faq" external icon={MapIcon} tint={tint}
          title={t("Контакты центров адаптации")} detail={t("Фонд «Отандастар» · erulik.kz · горячая линия 1404")} />
      </div>

      {regions.length > 0 && (
        <section className="space-y-2.5" aria-labelledby="kandas-regions">
          <div className="flex items-center justify-between gap-3">
            <h2 id="kandas-regions" className="text-lg font-bold">{t("Регионы расселения")}</h2>
            {year !== undefined && (
              <span className="rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}>
                {t("Квота %@: %lld", String(year), total)}
              </span>
            )}
          </div>
          <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
            <div className="isolate overflow-hidden rounded-[20px]">
              <KandasMap regions={regions} tint={tint} labelFor={labelFor} onSelect={setSelected} />
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {regions.map((region) => (
                <li key={region.id}>
                  <button type="button" onClick={() => setSelected(region)}
                    className="flex w-full items-center gap-2.5 rounded-[15px] bg-card p-3 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
                    <MapPin size={18} style={{ color: tint }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{t(region.name_ru)}</span>
                      <span className="block text-[11px] text-slate">{t(region.admin_center_ru)}</span>
                    </span>
                    <span className="text-[15px] font-bold tabular-nums">{region.quota_kandas}</span>
                    <ChevronRight size={13} className="text-slate" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {selected && <RegionDialog region={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function RegionDialog({ region, onClose }: { region: KandasRegion; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const centers = `https://maps.apple.com/?${new URLSearchParams({ q: "центр адаптации кандасов", ll: `${region.latitude},${region.longitude}` })}`;
  const stat = (title: string, value: string) => (
    <div className="flex-1 rounded-[13px] bg-canvas p-3">
      <p className="text-[10px] font-semibold text-slate">{title}</p>
      <p className="text-[15px] font-bold">{value}</p>
    </div>
  );
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="region-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-3.5 rounded-t-3xl bg-card p-5 md:rounded-3xl">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="region-title" className="text-[22px] font-bold">{t(region.name_ru)}</h2>
            <p className="text-[13px] text-slate">{t("Административный центр: %@", t(region.admin_center_ru))}</p>
          </div>
          <button type="button" onClick={onClose} autoFocus aria-label={t("Закрыть")} className="grid size-8 place-items-center rounded-full bg-canvas text-slate"><X size={16} /></button>
        </div>
        <div className="flex gap-2.5">
          {stat(t("Квота %@", String(region.quota_year)), String(region.quota_kandas))}
          {stat(t("На переезд"), t("%lld МРП", Math.trunc(region.relocation_payment_mrp)))}
          {stat(t("Сертификат"), t("%lld МРП", Math.trunc(region.mobility_certificate_mrp)))}
        </div>
        <a href={centers} target="_blank" rel="noopener noreferrer"
          className="flex h-[50px] items-center justify-center gap-2 rounded-[14px] text-[15px] font-bold text-white" style={{ background: tint }}>
          <MapIcon size={17} />{t("Центры адаптации рядом")}
        </a>
        <p className="text-[11px] text-slate">{t("Поиск в Картах Apple. Адреса и часы приёма уточняйте по телефону или на eGov.kz.")}</p>
      </div>
    </div>
  );
}
