"use client";

import { useId, useState } from "react";
import { KZPayroll2026, money, THEMES, gradient } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { ExternalLink, NoticeCard } from "./ModuleKit";
import { Segmented, Toggle } from "./Controls";

type Mode = "gross" | "net";
const tint = THEMES.work.tint;

export function SalaryCalculator() {
  const { t } = useI18n();
  const amountID = useId();
  const [mode, setMode] = useState<Mode>("gross");
  const [amountText, setAmountText] = useState("500000");
  const [contributions, setContributions] = useState(true);
  const [deduction, setDeduction] = useState(true);

  const amount = Number(amountText.replace(/\D/g, "")) || 0;
  const gross = mode === "gross" ? amount : KZPayroll2026.grossFor(amount, contributions, deduction);
  const result = KZPayroll2026.calculate(gross, contributions, deduction);

  const breakdown = (title: string, rows: [string, number][], total?: [string, number]) => (
    <section className="space-y-2.5 rounded-[18px] bg-card p-4">
      <h2 className="text-[15px] font-bold">{t(title)}</h2>
      <dl className="space-y-2.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-[13px]"><dt className="text-slate">{t(label)}</dt><dd className="font-semibold tabular-nums">{money(value)}</dd></div>
        ))}
        {total && (
          <div className="flex justify-between gap-3 border-t border-line pt-2.5 text-[13px]"><dt className="font-semibold">{t(total[0])}</dt><dd className="text-sm font-bold tabular-nums">{money(total[1])}</dd></div>
        )}
      </dl>
    </section>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <Segmented label={t("Режим")} value={mode} onChange={setMode} tint={tint}
          options={[{ value: "gross", label: t("Из «грязной» в «на руки»") }, { value: "net", label: t("Из «на руки» в «грязную»") }]} />
        <div className="rounded-[20px] bg-card p-4">
          <label htmlFor={amountID} className="text-xs font-semibold text-slate">
            {t(mode === "gross" ? "Начисленная зарплата в месяц" : "Желаемая сумма на руки в месяц")}
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input id={amountID} inputMode="numeric" value={amountText} placeholder="0"
              onChange={(e) => setAmountText(e.target.value.replace(/\D/g, "").slice(0, 12))}
              className="min-w-0 flex-1 bg-transparent text-[30px] font-bold tabular-nums outline-none" />
            <span className="text-[26px] font-bold text-slate">₸</span>
          </div>
        </div>
        <div className="divide-y divide-line rounded-[18px] bg-card">
          <Toggle checked={contributions} onChange={setContributions} tint={tint} title={t("Пенсионные и медицинские взносы")}
            detail={t("Для граждан РК, владельцев вида на жительство и работников из стран ЕАЭС")} />
          <Toggle checked={deduction} onChange={setDeduction} tint={tint} title={t("Базовый налоговый вычет 30 МРП")}
            detail={t("Применяется по заявлению у одного работодателя")} />
        </div>
        <NoticeCard>{t("Упрощённый расчёт по ставкам 2026 года: МРП 4 325 ₸, МЗП 85 000 ₸, ИПН 10% (15% с годового дохода свыше 8 500 МРП), базовый вычет 30 МРП в месяц, социальный налог 6% с дохода за вычетом ОПВ и ВОСМС. Не учитывает другие вычеты, льготы, налоговые договоры и особенности нерезидентов. С 2027 года МРП — 4 693 ₸, МЗП — 110 000 ₸. Для точного расчёта обратитесь к бухгалтеру или в КГД.")}</NoticeCard>
        <ExternalLink href="https://adilet.zan.kz/rus/docs/K2500000214">{t("Налоговый кодекс РК · Әділет")}</ExternalLink>
      </div>
      <div className="space-y-4">
        <div className="rounded-[22px] p-[18px] text-white" style={{ background: gradient(THEMES.work) }} aria-live="polite">
          <p className="text-xs font-semibold text-white/85">{t("На руки")}</p>
          <p className="text-[34px] font-bold tabular-nums">{money(result.net)}</p>
          <p className="text-[13px] text-white/90">{t("Начислено: %@", money(result.gross))}</p>
        </div>
        {breakdown("Удержания с работника", [
          ["ОПВ — пенсионные взносы 10%", result.pension],
          ["ВОСМС — медстрахование 2%", result.medical],
          ["ИПН — подоходный налог", result.incomeTax],
        ])}
        {breakdown("Платит работодатель сверху", [
          ["ОПВР — 3,5%", result.employerPension],
          ["Социальные отчисления — 5%", result.socialContribution],
          ["ООСМС — 3%", result.employerMedical],
          ["Социальный налог — 6%", result.socialTax],
        ], ["Итого расходы работодателя", result.employerCost])}
      </div>
    </div>
  );
}
