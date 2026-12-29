"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { gradient, kandasSubsidy, money, THEMES, type KandasRegion, type Settlement } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { LoadState } from "./ClientKit";
import { Segmented, Stepper, Toggle } from "./Controls";
import { fetchKandasRegions } from "./KandasHub";
import { ExternalLink, NoticeCard } from "./ModuleKit";

const tint = THEMES.kandas.tint;

/** Relocation, rent and housing-certificate support for a family (KandasSubsidyView). */
export function KandasSubsidy({ initialRegions }: { initialRegions: KandasRegion[] | null }) {
  const { t } = useI18n();
  const selectID = useId();
  const [regions, setRegions] = useState<KandasRegion[]>(initialRegions ?? []);
  const [error, setError] = useState<string | null>(null);
  const [regionID, setRegionID] = useState<string | null>(null);
  const [familySize, setFamilySize] = useState(3);
  const [settlement, setSettlement] = useState<Settlement>("city");
  const [includeCertificate, setIncludeCertificate] = useState(true);

  const load = useCallback(async () => {
    setError(null);
    try { setRegions(await fetchKandasRegions()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { if (!initialRegions?.length) void load(); }, [initialRegions, load]);

  if (!regions.length) return <LoadState isLoading={!error} error={error} retry={load} />;

  const region = regions.find((item) => item.id === regionID) ?? regions[0];
  const calc = kandasSubsidy(familySize, settlement, includeCertificate, region);
  const row = (title: string, amount: number) => (
    <div className="flex justify-between gap-3 text-[13px]"><dt className="text-slate">{title}</dt><dd className="font-semibold tabular-nums">{money(calc.tenge(amount))}</dd></div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="divide-y divide-line rounded-[18px] bg-card">
        <div className="flex items-center gap-3 p-3.5">
          <label htmlFor={selectID} className="flex-1 text-sm font-semibold">{t("Регион")}</label>
          <select id={selectID} value={region.id} onChange={(e) => setRegionID(e.target.value)}
            className="max-w-[60%] rounded-lg bg-transparent py-1 text-right text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand/30" style={{ color: tint }}>
            {regions.map((item) => <option key={item.id} value={item.id}>{t(item.name_ru)}</option>)}
          </select>
        </div>
        <Stepper label={t("Членов семьи: %lld", familySize)} value={familySize} onChange={setFamilySize} min={1} max={15} />
        <div className="p-3.5">
          <Segmented label={t("Место жительства")} value={settlement} onChange={setSettlement} tint={tint}
            options={[{ value: "city", label: t("Город") }, { value: "rural", label: t("Село") }]} />
        </div>
        <Toggle checked={includeCertificate} onChange={setIncludeCertificate} tint={tint}
          title={t("Сертификат экономической мобильности")} detail={t("На покупку жилья или первоначальный взнос по ипотеке")} />
      </div>

      <div className="space-y-4">
        <div className="rounded-[22px] p-[18px] text-white" style={{ background: gradient(THEMES.kandas) }} aria-live="polite">
          <p className="text-xs font-semibold text-white/90">{t("Всего господдержки")}</p>
          <p className="text-[34px] font-bold tabular-nums">{money(calc.tenge(calc.totalMRP))}</p>
          <p className="text-[13px] text-white/90">{t("≈ %lld МРП", Math.trunc(calc.totalMRP))}</p>
        </div>
        <dl className="space-y-2.5 rounded-[18px] bg-card p-4">
          {row(t("На переезд — единовременно"), calc.relocationMRP)}
          {row(t("Аренда и коммунальные услуги — %lld мес.", calc.rentMonths), calc.rentTotalMRP)}
          <p className="text-[11px] text-slate">{t("%lld МРП в месяц", Math.trunc(calc.monthlyRentMRP))}</p>
          {includeCertificate && row(t("Сертификат на жильё"), calc.certificateMRP)}
        </dl>
      </div>

      <div className="space-y-3 lg:col-span-2">
        <NoticeCard>{t("Расчёт ориентировочный: МРП 2026 года — 4 325 ₸. По данным фонда «Отандастар», выплата на переезд — 70 МРП на каждого члена семьи, компенсация аренды и коммунальных услуг — ежемесячно, не дольше 12 месяцев. Размер сертификата экономической мобильности уточните в центре занятости. Выплаты положены только при включении в региональную квоту; окончательную сумму определяет центр занятости.")}</NoticeCard>
        <ExternalLink href="https://erulik.kz/faq">{t("Меры поддержки кандасов · erulik.kz")}</ExternalLink>
      </div>
    </div>
  );
}
