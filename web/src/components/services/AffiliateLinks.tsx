"use client";

import { track } from "@vercel/analytics";
import { ExternalLink } from "lucide-react";
import { AFFILIATE_CATEGORY_TITLES, affiliatesFor, goPath, isTracked, MODULE_AFFILIATE_CATEGORIES, type AffiliateCategory } from "@/data/affiliates";
import { useI18n } from "@/i18n/client";
import { CITIES } from "@/lib/cities";
import { useDestination } from "@/lib/destination";

/**
 * Useful outbound services from the `AFFILIATES` catalog for a module or explicit categories, filtered by the
 * destination country. Links go through /api/go (whitelisted redirect + anonymous click counter). A link is labelled
 * "Партнёрская ссылка" only when real affiliate tracking is configured for it.
 */
export function AffiliateLinks({ module, categories, country, tint = "var(--brand)", title }: {
  module?: string; categories?: readonly AffiliateCategory[]; country?: string | null; tint?: string; title?: string;
}) {
  const { t } = useI18n();
  const [city] = useDestination();
  const cats = categories ?? (module ? MODULE_AFFILIATE_CATEGORIES[module] : undefined) ?? [];
  const entries = affiliatesFor(cats, country ?? CITIES[city].country).slice(0, 6);
  if (!entries.length) return null;

  return (
    <section className="space-y-2.5">
      {title && <h2 className="text-[15px] font-bold">{t(title)}</h2>}
      <div className="grid gap-2 sm:grid-cols-2">
        {entries.map((entry) => {
          const tracked = isTracked(entry);
          return (
            <a key={entry.id} href={goPath(entry.id)} target="_blank" rel="sponsored noopener"
              onClick={() => track("affiliate_click", { id: entry.id })}
              className="flex min-w-0 items-start gap-2.5 rounded-2xl bg-card p-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold" style={{ color: tint }}>{t(AFFILIATE_CATEGORY_TITLES[entry.category])}</span>
                <span className="block text-sm font-semibold">{entry.name}</span>
                <span className="block text-xs text-slate">{t(entry.detail)}</span>
                {tracked && <span className="mt-1 inline-block rounded-full bg-slate/12 px-2 py-0.5 text-[10px] font-bold text-slate">{t("Партнёрская ссылка")}</span>}
              </span>
              <ExternalLink size={15} className="mt-0.5 shrink-0 text-slate" aria-hidden />
            </a>
          );
        })}
      </div>
      {entries.some(isTracked) && (
        <p className="text-[10px] text-slate">{t("Если вы воспользуетесь партнёрской ссылкой, MigraHelp может получить вознаграждение. Условия услуг определяет партнёр.")}</p>
      )}
    </section>
  );
}
