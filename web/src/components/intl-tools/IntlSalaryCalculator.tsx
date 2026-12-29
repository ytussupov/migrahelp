"use client";

import { Info } from "lucide-react";
import { useId, useState } from "react";
import { ExternalLink, NoticeCard } from "@/components/modules/ModuleKit";
import { Segmented, Toggle } from "@/components/modules/Controls";
import { inputClass } from "@/components/ui";
import { gradient, THEMES } from "@/data/modules";
import {
  calculatePayroll, DEFAULT_PAYROLL_OPTIONS, grossForNet, hasSalaryCalculator, INTL_COUNTRIES, INTL_COUNTRY_TITLE, INTL_CURRENCY,
  intlMoney, PAYROLL_NOTICE, PAYROLL_SOURCES, UK_STUDENT_LOANS, type PayrollLine, type PayrollOptions, type UKStudentLoan,
} from "@/data/intlTools";
import { useI18n } from "@/i18n/client";
import { useIntlCountry } from "./useIntlCountry";

type Mode = "gross" | "net";
type Period = "month" | "year";
const tint = THEMES.work.tint;

/** iOS IntlSalaryCalculatorView: 2026 gross ↔ net estimate for USA (New York), UK, France; info for Turkey and UAE. */
export function IntlSalaryCalculator() {
  const { t } = useI18n();
  const amountID = useId();
  const countryID = useId();
  const [country, setCountry] = useIntlCountry();
  const [mode, setMode] = useState<Mode>("gross");
  const [period, setPeriod] = useState<Period>("month");
  const [amountText, setAmountText] = useState("5000");
  const [options, setOptions] = useState<PayrollOptions>(DEFAULT_PAYROLL_OPTIONS);
  const set = <K extends keyof PayrollOptions>(key: K, value: PayrollOptions[K]) => setOptions((current) => ({ ...current, [key]: value }));

  const currency = INTL_CURRENCY[country];
  const divisor = period === "month" ? 12 : 1;
  const annual = (Number(amountText.replace(/\D/g, "")) || 0) * divisor;
  const gross = mode === "gross" ? annual : grossForNet(annual, country, options);
  const result = calculatePayroll(country, gross, options);
  const format = (value: number) => intlMoney(value / divisor, currency);

  const breakdown = (title: string, rows: PayrollLine[], total?: [string, number]) => (
    <section className="space-y-2.5 rounded-[18px] bg-card p-4">
      <h2 className="text-[15px] font-bold">{t(title)}</h2>
      <dl className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3 text-[13px]"><dt className="text-slate">{t(row.label)}</dt><dd className="shrink-0 font-semibold tabular-nums">{format(row.annual)}</dd></div>
        ))}
        {total && (
          <div className="flex justify-between gap-3 border-t border-line pt-2.5 text-[13px]"><dt className="font-semibold">{t(total[0])}</dt><dd className="shrink-0 text-sm font-bold tabular-nums">{format(total[1])}</dd></div>
        )}
      </dl>
    </section>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <label htmlFor={countryID} className="block space-y-1 text-[13px] font-semibold text-slate">{t("Страна")}
          <select id={countryID} value={country} onChange={(event) => setCountry(event.target.value as typeof country)} className={inputClass + " text-ink"}>
            {INTL_COUNTRIES.map((code) => <option key={code} value={code}>{t(INTL_COUNTRY_TITLE[code])}</option>)}
          </select>
        </label>

        {hasSalaryCalculator(country) ? (
          <>
            <Segmented label={t("Режим")} value={mode} onChange={setMode} tint={tint}
              options={[{ value: "gross", label: t("Из «грязной» в «на руки»") }, { value: "net", label: t("Из «на руки» в «грязную»") }]} />
            <Segmented label={t("Период")} value={period} onChange={setPeriod} tint={tint}
              options={[{ value: "month", label: t("В месяц") }, { value: "year", label: t("В год") }]} />
            <div className="rounded-[20px] bg-card p-4">
              <label htmlFor={amountID} className="text-xs font-semibold text-slate">{t(mode === "gross" ? "Зарплата до вычетов" : "Желаемая сумма на руки")}</label>
              <div className="mt-2 flex items-center gap-2">
                <input id={amountID} inputMode="numeric" value={amountText} placeholder="0"
                  onChange={(event) => setAmountText(event.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="min-w-0 flex-1 bg-transparent text-[30px] font-bold tabular-nums outline-none" />
                <span className="text-xl font-bold text-slate">{currency}</span>
              </div>
            </div>
            <div className="divide-y divide-line rounded-[18px] bg-card">
              {country === "US" && (
                <>
                  <Toggle checked={options.married} onChange={(value) => set("married", value)} tint={tint}
                    title={t("Супруги, совместная декларация")} detail={t("Married filing jointly: весь доход у одного из супругов")} />
                  <Toggle checked={options.nycResident} onChange={(value) => set("nycResident", value)} tint={tint}
                    title={t("Живу в Нью-Йорке (NYC)")} detail={t("Городской налог платят жители пяти районов города")} />
                </>
              )}
              {country === "GB" && (
                <>
                  <label className="flex items-center gap-3 p-3.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{t("Студенческий кредит")}</span>
                      <span className="block text-[11px] text-slate">{t("Удерживается 9% сверх порога вашего плана")}</span>
                    </span>
                    <select value={options.studentLoan} onChange={(event) => set("studentLoan", event.target.value as UKStudentLoan)}
                      className="rounded-lg bg-black/[0.06] px-2 py-1.5 text-sm font-semibold dark:bg-white/10">
                      {UK_STUDENT_LOANS.map((plan) => <option key={plan.id} value={plan.id}>{t(plan.title)}</option>)}
                    </select>
                  </label>
                  <Toggle checked={options.postgraduateLoan} onChange={(value) => set("postgraduateLoan", value)} tint={tint}
                    title={t("Postgraduate Loan")} detail={t("6% сверх £21 000 в год")} />
                </>
              )}
              {country === "FR" && (
                <Toggle checked={options.cadre} onChange={(value) => set("cadre", value)} tint={tint}
                  title={t("Статус cadre")} detail={t("Добавляет взнос APEC; взносы prévoyance не учитываются")} />
              )}
            </div>
          </>
        ) : (
          <section className="space-y-2.5 rounded-[18px] bg-card p-4">
            <h2 className="flex items-center gap-2 text-[15px] font-bold" style={{ color: tint }}><Info size={17} />{t(country === "TR" ? "Зарплата в Турции" : "Зарплата в ОАЭ")}</h2>
            {country === "TR" ? (
              <dl className="space-y-2.5 text-[13px]">
                {([["Минимальная зарплата брутто", 33_030], ["SGK — 14% и страхование от безработицы — 1%", 4_954.5], ["Минимальная зарплата на руки", 28_075.5]] as const).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3"><dt className="text-slate">{t(label)}</dt><dd className="shrink-0 font-semibold tabular-nums">{intlMoney(value, "TRY")}</dd></div>
                ))}
              </dl>
            ) : (
              <p className="text-[13px]">{t("Подоходного налога на зарплату нет. Взносы GPSSA — только для граждан ОАЭ.")}</p>
            )}
          </section>
        )}
        <NoticeCard>{t(PAYROLL_NOTICE[country])}</NoticeCard>
        <div className="flex flex-col items-start gap-2">
          {PAYROLL_SOURCES[country].map(([title, href]) => <ExternalLink key={href} href={href}>{t(title)}</ExternalLink>)}
        </div>
      </div>

      {hasSalaryCalculator(country) && (
        <div className="space-y-4">
          <div className="rounded-[22px] p-[18px] text-white" style={{ background: gradient(THEMES.work) }} aria-live="polite">
            <p className="text-xs font-semibold text-white/85">{t(period === "month" ? "На руки в месяц" : "На руки в год")}</p>
            <p className="text-[34px] font-bold tabular-nums">{format(result.netAnnual)}</p>
            <p className="text-[13px] text-white/90">{t("Начислено: %@", format(result.grossAnnual))}</p>
            {result.withholdingRate !== undefined && (
              <p className="text-xs text-white/90">{t("Нейтральная ставка PAS: %@", `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(result.withholdingRate * 100)}%`)}</p>
            )}
          </div>
          {breakdown("Удержания с работника", result.deductions, ["Итого удержания", result.grossAnnual - result.netAnnual])}
          {result.milestones.length > 0 && breakdown("Промежуточные суммы", result.milestones)}
        </div>
      )}
    </div>
  );
}
