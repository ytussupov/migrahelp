"use client";

import { ArrowRight, Newspaper } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { localizeLaw, type LawUpdate, type LawUpdateRow } from "@/lib/community";
import { supabase } from "@/lib/supabase";
import { NewsCard } from "./NewsList";

/**
 * Compact "latest law changes" widget (3 newest) for the landing page or dashboard. Pass `items` when the parent
 * already fetched them on the server (e.g. `fetchLawUpdates(3)` + `localizeLaw`); otherwise it loads them itself.
 * Renders nothing when there are no published updates.
 */
export function LatestNews({ items: initial, limit = 3 }: { items?: LawUpdate[]; limit?: number }) {
  const { t, lang, href } = useI18n();
  const [items, setItems] = useState<LawUpdate[] | null>(initial ?? null);

  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    supabase().from("law_updates")
      .select("id,country,title,summary,source_url,effective_date,published_at")
      .eq("published", true).order("published_at", { ascending: false }).limit(limit)
      .then(({ data }) => { if (!cancelled) setItems(((data ?? []) as LawUpdateRow[]).map((row) => localizeLaw(row, lang))); });
    return () => { cancelled = true; };
  }, [initial, lang, limit]);

  if (items && items.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="latest-news-title">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="latest-news-title" className="flex items-center gap-2 text-lg font-bold tracking-tight md:text-xl">
          <Newspaper size={19} className="text-brand" aria-hidden />{t("Изменения в законах")}
        </h2>
        <Link href={href("/news")} className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-brand">{t("Все новости")}<ArrowRight size={14} aria-hidden /></Link>
      </div>
      {items === null ? (
        <div className="grid gap-3 md:grid-cols-3" aria-busy="true">
          {Array.from({ length: limit }, (_, index) => <div key={index} className="h-32 animate-pulse rounded-2xl bg-card" />)}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-3">
          {items.slice(0, limit).map((item) => <li key={item.id} className="min-w-0"><NewsCard item={item} compact /></li>)}
        </ul>
      )}
    </section>
  );
}
