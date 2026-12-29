"use client";

import { Banknote, CalendarClock } from "lucide-react";
import { Row, SectionTitle } from "@/components/ui";
import { hasSalaryCalculator, intlCountry, SALARY_DETAIL } from "@/data/intlTools";
import { MODULE_THEMES } from "@/data/moduleThemes";
import { useI18n } from "@/i18n/client";

/** "Инструменты" block of the services hub for US/GB/FR/TR/AE destinations (iOS InternationalToolsSection). */
export function IntlToolsSection({ countryCode }: { countryCode: string }) {
  const { t, href } = useI18n();
  const country = intlCountry(countryCode);
  if (!country) return null;
  return (
    <section className="space-y-2.5">
      <SectionTitle>{t("Инструменты")}</SectionTitle>
      <div className="grid gap-2.5 md:grid-cols-2">
        <Row href={href("/tools/salary")} icon={Banknote} color={MODULE_THEMES.work.tint} title={t("Зарплата на руки")} detail={t(SALARY_DETAIL[country])}
          badge={hasSalaryCalculator(country) ? "2026" : undefined} />
        <Row href={href("/tools/status")} icon={CalendarClock} color="var(--emerald)" title={t("Сроки статуса")} detail={t("Напоминания о продлении визы, ВНЖ и документов")} />
      </div>
    </section>
  );
}
