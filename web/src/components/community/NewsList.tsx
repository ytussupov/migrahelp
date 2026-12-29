"use client";

import { ArrowRight, CalendarCheck2, Newspaper } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { COMMUNITY_COUNTRIES, formatDate, type CommunityCountry, type LawUpdate } from "@/lib/community";
import { COUNTRY_INFO } from "@/lib/site";

export function CountryChips({ value, onChange, counts }: {
  value: CommunityCountry | "all"; onChange: (value: CommunityCountry | "all") => void; counts?: Partial<Record<CommunityCountry, number>>;
}) {
  const { t } = useI18n();
  const chip = (active: boolean) =>
    `inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
      active ? "border-brand bg-brand text-white" : "border-line bg-card text-ink/85 hover:border-brand/40 hover:text-brand"}`;
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t("Страна")}>
      <button type="button" className={chip(value === "all")} aria-pressed={value === "all"} onClick={() => onChange("all")}>{t("Все страны")}</button>
      {COMMUNITY_COUNTRIES.map((code) => {
        const info = COUNTRY_INFO[code.toUpperCase()];
        if (counts && !counts[code]) return null;
        return (
          <button key={code} type="button" className={chip(value === code)} aria-pressed={value === code} onClick={() => onChange(code)}>
            <span aria-hidden>{info.flag}</span>{t(info.name)}
          </button>
        );
      })}
    </div>
  );
}

export function NewsCard({ item, compact = false }: { item: LawUpdate; compact?: boolean }) {
  const { t, lang, href } = useI18n();
  const info = COUNTRY_INFO[item.country.toUpperCase()];
  return (
    <Link href={href(`/news/${item.id}`)}
      className="group flex h-full min-w-0 flex-col gap-2 rounded-2xl bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:bg-black/[0.03] md:p-5 dark:hover:bg-white/[0.04]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-slate">
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-brand"><span aria-hidden>{info?.flag}</span>{t(info?.name ?? item.country)}</span>
        <time dateTime={item.published_at}>{formatDate(item.published_at, lang)}</time>
      </div>
      <h3 className="text-[16px] font-bold leading-snug group-hover:text-brand">{item.title}</h3>
      {!compact && <p className="line-clamp-3 text-[14px] text-slate">{item.summary}</p>}
      {item.effective_date && (
        <p className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[12px] font-semibold text-ink/80">
          <CalendarCheck2 size={14} className="text-brand" aria-hidden />{t("Вступает в силу")}: {formatDate(item.effective_date, lang)}
        </p>
      )}
    </Link>
  );
}

/** Client-side country filter over the server-rendered list (keeps the page static / ISR). */
export function NewsList({ items }: { items: LawUpdate[] }) {
  const { t } = useI18n();
  const [country, setCountry] = useState<CommunityCountry | "all">("all");
  const counts = items.reduce<Partial<Record<CommunityCountry, number>>>((acc, item) => ({ ...acc, [item.country]: (acc[item.country] ?? 0) + 1 }), {});
  const visible = country === "all" ? items : items.filter((item) => item.country === country);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-card p-8 text-center">
        <Newspaper size={28} className="text-brand" aria-hidden />
        <p className="font-semibold">{t("Пока нет новостей")}</p>
        <p className="text-[14px] text-slate">{t("Загляните позже — мы публикуем только проверенные изменения со ссылкой на официальный источник.")}</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <CountryChips value={country} onChange={setCountry} counts={counts} />
      <ul className="grid gap-3 md:grid-cols-2">
        {visible.map((item) => <li key={item.id} className="min-w-0"><NewsCard item={item} /></li>)}
      </ul>
      <p className="flex items-center gap-1.5 text-[13px] text-slate"><ArrowRight size={14} aria-hidden />{t("Каждая новость содержит ссылку на официальный источник.")}</p>
    </div>
  );
}
