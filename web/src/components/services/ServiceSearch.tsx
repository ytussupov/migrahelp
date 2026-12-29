"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { CityID } from "@/lib/cities";
import { relocationCategories } from "@/data/relocationServices";
import { ServiceRow } from "./parts";

/** Search over all services of the city (title, translated and Russian description); shows `children` when empty. */
export function ServiceSearch({ city, children }: { city: CityID; children: React.ReactNode }) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const text = query.trim().toLocaleLowerCase();
  const results = useMemo(() => {
    if (!text) return [];
    return relocationCategories(city).flatMap((category) => category.services).filter((item) =>
      [item.title, t(item.title), t(item.detail), item.detail].some((value) => value.toLocaleLowerCase().includes(text)));
  }, [city, text, t]);

  return (
    <>
      <div className="flex h-12 items-center gap-2.5 rounded-2xl bg-card px-3.5">
        <Search size={17} className="text-slate" aria-hidden />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Найти сервис…")} aria-label={t("Найти сервис…")}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none md:text-[15px] placeholder:text-slate [&::-webkit-search-cancel-button]:hidden" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={t("Очистить")} className="text-slate hover:text-ink"><X size={17} /></button>
        )}
      </div>
      {!text ? children : results.length === 0 ? (
        <p className="text-[13px] text-slate">{t("Ничего не найдено. Попробуйте изменить запрос или фильтр.")}</p>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {results.map((item) => <ServiceRow key={item.id} item={item} city={city} lang={lang} t={t} />)}
        </div>
      )}
    </>
  );
}
