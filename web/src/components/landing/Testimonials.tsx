import { Quote, Star } from "lucide-react";
import type { Translate } from "@/components/services/parts";
import { HTML_LANG, type Lang } from "@/i18n/config";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

type Testimonial = { id: string; rating: number; text: string; display_name: string; country: string | null; lang: string; created_at: string };

/** Approved reviews only (RLS: the public can read `approved = true` rows). Cached for an hour. */
async function fetchApproved(): Promise<Testimonial[]> {
  try {
    const query = "select=id,rating,text,display_name,country,lang,created_at&order=created_at.desc&limit=12";
    const response = await fetch(`${SUPABASE_URL}/rest/v1/testimonials?${query}`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      next: { revalidate: 3600, tags: ["testimonials"] },
    });
    if (!response.ok) return [];
    const rows = (await response.json()) as Testimonial[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/**
 * Real user reviews from the database. Renders NOTHING when there are no approved reviews —
 * no placeholders, no sample quotes. Reviews in the visitor's language come first.
 */
export async function Testimonials({ lang, t, className = "" }: { lang: Lang; t: Translate; className?: string }) {
  const rows = await fetchApproved();
  if (rows.length === 0) return null;
  const sorted = [...rows.filter((row) => row.lang === lang), ...rows.filter((row) => row.lang !== lang)].slice(0, 6);
  const dateFormat = new Intl.DateTimeFormat(HTML_LANG[lang], { month: "long", year: "numeric" });

  return (
    <section aria-labelledby="testimonials-title" className={className}>
      <div className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 id="testimonials-title" className="text-[28px] font-bold leading-tight tracking-tight md:text-[36px]">{t("Отзывы пользователей")}</h2>
          <p className="text-[15px] text-slate md:text-base">{t("Настоящие отзывы пользователей MigraHelp, опубликованные после проверки.")}</p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sorted.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-5 dark:bg-white/[0.03]">
              <div className="flex items-center justify-between">
                <span className="flex gap-0.5" role="img" aria-label={t("Оценка: %lld из 5", row.rating)}>
                  {[1, 2, 3, 4, 5].map((index) => <Star key={index} size={15} className={index <= row.rating ? "fill-amber text-amber" : "text-line"} aria-hidden />)}
                </span>
                <Quote size={18} className="text-brand/40" aria-hidden />
              </div>
              <blockquote className="flex-1 whitespace-pre-line break-words text-[14px] leading-relaxed" lang={HTML_LANG[row.lang as Lang] ?? undefined}>{row.text}</blockquote>
              <p className="text-[12px] text-slate">
                <span className="font-semibold text-ink">{row.display_name}</span>
                {row.country ? ` · ${row.country}` : ""} · {dateFormat.format(new Date(row.created_at))}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
