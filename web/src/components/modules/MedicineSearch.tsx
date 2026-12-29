"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, CircleX, FileText, LoaderCircle, Search, ShoppingCart } from "lucide-react";
import { capitalizeWords, medicineGroupTitle, readsRussian, THEMES, type Medicine } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";

const tint = THEMES.health.tint;

/** Matches a brand name from another country to its active ingredient (INN) and links to Kazakhstan's sources. */
export function MedicineSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const { t } = useI18n();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Medicine[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) { setResults([]); setFailed(false); return; }
    let cancelled = false;
    const timer = setTimeout(async () => { // debounce typing
      setIsSearching(true);
      const { data, error } = await supabase().rpc("search_medicines", { p_query: trimmed });
      if (cancelled) return;
      setIsSearching(false);
      if (error) setFailed(true); else { setResults((data ?? []) as Medicine[]); setFailed(false); }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); setIsSearching(false); };
  }, [trimmed]);

  return (
    <section className="space-y-3" aria-labelledby="medicine-search">
      <h2 id="medicine-search" className="text-lg font-bold">{t("Аналоги лекарств")}</h2>
      <p className="text-xs text-slate md:text-[13px]">{t("Введите название препарата из вашей страны или действующее вещество — например, Tylenol, Nurofen, омепразол.")}</p>
      <div className="flex h-[50px] items-center gap-2.5 rounded-[15px] border-[1.5px] border-transparent bg-card px-3.5 focus-within:border-[var(--health)]"
        style={{ ["--health" as string]: tint }}>
        <Search size={18} className="text-slate" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Название лекарства")}
          aria-label={t("Название лекарства")} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none md:text-[15px] [&::-webkit-search-cancel-button]:hidden" />
        {isSearching ? <LoaderCircle size={16} className="animate-spin text-slate" />
          : query && <button type="button" onClick={() => setQuery("")} aria-label={t("Очистить")}><CircleX size={18} className="text-slate/60" /></button>}
      </div>

      <div aria-live="polite">
        {failed ? (
          <p className="text-xs text-red-600">{t("Не удалось выполнить поиск. Проверьте интернет.")}</p>
        ) : trimmed.length >= 2 && !isSearching && results.length === 0 ? (
          <div className="rounded-[15px] bg-card p-3.5">
            <p className="text-sm font-semibold">{t("Ничего не найдено")}</p>
            <p className="text-xs text-slate">{t("Посмотрите действующее вещество (МНН) на упаковке или в инструкции и введите его.")}</p>
          </div>
        ) : null}
      </div>
      {results.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {results.map((medicine) => <MedicineCard key={medicine.id} medicine={medicine} />)}
        </div>
      )}
    </section>
  );
}

function MedicineCard({ medicine }: { medicine: Medicine }) {
  const { t, lang } = useI18n();
  // Russian INN for Russian/Kazakh UI (as printed on local packaging), international INN otherwise.
  const local = readsRussian(lang);
  const ingredientName = local ? capitalizeWords(medicine.inn_ru, "ru") : capitalizeWords(medicine.inn, "en");
  const open = (url: string) => {
    void navigator.clipboard?.writeText(medicine.inn_ru).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  };
  const button = (title: string, Icon: typeof BadgeCheck, url: string) => (
    <button type="button" onClick={() => open(url)} title={t("Название вещества будет скопировано для поиска")}
      className="flex flex-1 items-center justify-center gap-1.5 rounded-[11px] py-2.5 text-xs font-semibold"
      style={{ color: tint, background: `color-mix(in srgb, ${tint} 10%, transparent)` }}>
      <Icon size={14} />{t(title)}
    </button>
  );
  return (
    <article className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase text-slate">{t("Действующее вещество")}</p>
          <h3 className="text-lg font-bold">{ingredientName}</h3>
          <p className="text-xs text-slate">{local ? medicine.inn : medicine.inn_ru}</p>
        </div>
        <span className="rounded-full px-2 py-1 text-right text-[10px] font-semibold" style={{ color: tint, background: `color-mix(in srgb, ${tint} 10%, transparent)` }}>
          {t(medicineGroupTitle(medicine.therapeutic_group))}
        </span>
      </div>
      <p className="text-xs">{t("Ищите в аптеках Казахстана препараты с этим действующим веществом (МНН) — дозировку и форму сверяйте с прежним лекарством.")}</p>
      {medicine.brand_names.length > 0 && <p className="text-[11px] text-slate">{t("Известные торговые названия: %@", medicine.brand_names.join(", "))}</p>}
      {medicine.prescription_usually && (
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber"><FileText size={13} />{t("Обычно отпускается по рецепту врача")}</p>
      )}
      <div className="mt-auto flex gap-2">
        {button("Госреестр", BadgeCheck, "https://www.ndda.kz")}
        {button("Цены в аптеках", ShoppingCart, "https://i-teka.kz")}
      </div>
    </article>
  );
}
