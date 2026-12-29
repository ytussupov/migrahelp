"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { EXPENSE_ITEMS, EXPENSES_KEY, gradient, money, THEMES } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { useStoredValue } from "@/lib/useStoredValue";
import { Stepper } from "./Controls";

const tint = THEMES.budget.tint;

/** Relocation budget; amounts sync with the iOS app under "migrahelp.expenses.v1" ({itemID: amount}). */
export function ExpensePlanner() {
  const { t } = useI18n();
  const [stored, setStored] = useStoredValue<Record<string, number>>(EXPENSES_KEY, {});
  const amounts = stored && typeof stored === "object" ? stored : {};
  const [months, setMonths] = useState(12);
  const [people, setPeople] = useState(1);

  const amount = (id: string) => Number(amounts[id]) || 0;
  const oneTime = EXPENSE_ITEMS.filter((item) => !item.monthly).reduce((sum, item) => sum + amount(item.id), 0) * people;
  const perMonth = EXPENSE_ITEMS.filter((item) => item.monthly).reduce((sum, item) => sum + amount(item.id), 0);
  const total = oneTime + perMonth * months;

  const update = (id: string, text: string) => {
    setStored({ ...amounts, [id]: Number(text.replace(/\D/g, "").slice(0, 10)) || 0 });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_3fr] lg:items-start">
      <div className="space-y-4 lg:sticky lg:top-6">
        <div className="rounded-[22px] p-[18px] text-white" style={{ background: gradient(THEMES.budget) }} aria-live="polite">
          <p className="text-xs font-semibold text-white/90">{t("Итого за %lld мес.", months)}</p>
          <p className="text-[32px] font-bold tabular-nums">{money(total)}</p>
          <p className="text-xs text-white/90">{t("Разово: %@ · Ежемесячно: %@", money(oneTime), money(perMonth))}</p>
        </div>
        <div className="divide-y divide-line rounded-[18px] bg-card">
          <Stepper label={t("Период: %lld мес.", months)} value={months} onChange={setMonths} min={1} max={36} />
          <Stepper label={t("Человек (для разовых расходов): %lld", people)} value={people} onChange={setPeople} min={1} max={10} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {EXPENSE_ITEMS.map((item) => {
          const value = amount(item.id);
          const inputID = `expense-${item.id}`;
          return (
            <div key={item.id} className="space-y-2 rounded-2xl bg-card p-3.5">
              <div className="flex items-start gap-2">
                <label htmlFor={inputID} className="flex-1 text-sm font-semibold">{t(item.title)}</label>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}>
                  {t(item.monthly ? "в месяц" : "разово")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input id={inputID} inputMode="numeric" placeholder="0" value={value > 0 ? String(Math.trunc(value)) : ""}
                  onChange={(e) => update(item.id, e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums outline-none" />
                <span className="text-slate">₸</span>
                <a href={item.source} target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 text-[11px] font-semibold text-brand hover:underline">
                  {t("Уточнить")}<ArrowUpRight size={12} />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
