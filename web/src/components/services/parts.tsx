import Link from "next/link";
import { ArrowRight, ArrowUpRight, Map as MapIcon, Phone } from "lucide-react";
import { CITIES, type CityID } from "@/lib/cities";
import type { RelocationCategory, RelocationService } from "@/data/relocationServices";
import { iconFor, type IconName } from "./icons";

/** Presentational pieces shared by the services pages (work in server and client components). */
export type Translate = (key: string, ...args: (string | number)[]) => string;

/** Internal map page with a search (the map module reads `city` and `q`). */
export const mapHref = (lang: string, city: CityID, query?: string) =>
  `/${lang}/map?city=${city}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
export const googleMapsSearch = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
export const googleMapsDirections = (destination: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

/** iOS `ModuleHero`. */
export function ModuleHero({ eyebrow, title, subtitle, icon, gradient }: { eyebrow: string; title: string; subtitle: string; icon: IconName; gradient: string }) {
  const Icon = iconFor(icon);
  return (
    <header className="relative overflow-hidden rounded-3xl p-5 pr-16 text-white shadow-lg md:p-7" style={{ background: gradient }}>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/85">{eyebrow}</p>
      <h1 className="mt-2 text-[26px] font-bold leading-tight md:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-[13px] text-white/90 md:text-[15px]">{subtitle}</p>
      <Icon aria-hidden size={64} className="absolute right-4 top-4 text-white/20" />
    </header>
  );
}

/** Square gradient tile (iOS `ModuleTile` / `RelocationCategoryTile`). */
export function SquareTile({ href, icon, title, detail, gradient, shadow, badge }: {
  href: string; icon: IconName; title: string; detail: string; gradient: string; shadow: string; badge?: number;
}) {
  const Icon = iconFor(icon);
  return (
    <Link href={href} className="flex min-h-36 flex-col rounded-[22px] p-3.5 text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      style={{ background: gradient, boxShadow: `0 6px 18px color-mix(in srgb, ${shadow} 22%, transparent)` }}>
      <div className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-white/20"><Icon size={19} aria-hidden /></span>
        {badge !== undefined && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">{badge}</span>}
      </div>
      <div className="mt-auto pt-4">
        <p className="line-clamp-2 text-[15px] font-bold leading-tight">{title}</p>
        <p className="mt-1 line-clamp-2 text-[11px] text-white/88">{detail}</p>
      </div>
    </Link>
  );
}

/** Wide gradient tile with an arrow (iOS `ModuleWideTile`). */
export function WideTile({ href, icon, title, detail, gradient, shadow }: { href: string; icon: IconName; title: string; detail: string; gradient: string; shadow: string }) {
  const Icon = iconFor(icon);
  return (
    <Link href={href} className="flex items-center gap-3.5 rounded-[22px] p-3.5 text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      style={{ background: gradient, boxShadow: `0 6px 18px color-mix(in srgb, ${shadow} 22%, transparent)` }}>
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white/20"><Icon size={20} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold">{title}</span>
        <span className="block text-xs text-white/88">{detail}</span>
      </span>
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}

export const categoryGradient = (tint: string) => `linear-gradient(135deg, ${tint}, color-mix(in srgb, ${tint} 72%, transparent))`;

export function CategoryGrid({ lang, city, categories, t }: { lang: string; city: CityID; categories: RelocationCategory[]; t: Translate }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {categories.map((category) => (
        <SquareTile key={category.id} href={`/${lang}/services/${city}/${category.id}`} icon={category.icon} title={t(category.title)} detail={t(category.detail)}
          gradient={categoryGradient(category.tint)} shadow={category.tint} badge={category.services.length} />
      ))}
    </div>
  );
}

/** iOS `RelocationServiceRow`: site/call button and "nearby on map" for services with offices. */
export function ServiceRow({ item, city, lang, t }: { item: RelocationService; city: CityID; lang: string; t: Translate }) {
  const Icon = iconFor(item.icon);
  const isPhone = item.url?.startsWith("tel:");
  const mapQuery = item.mapQuery ? `${item.mapQuery} ${CITIES[city].queryName}` : undefined;
  const pill = "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition hover:opacity-85";
  return (
    <article className="rounded-2xl bg-card p-3">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={17} aria-hidden /></span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{t(item.title)}</h3>
          <p className="mt-0.5 text-xs text-slate">{t(item.detail)}</p>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2 pl-[52px]">
        {item.url && (
          <a href={item.url} {...(isPhone ? {} : { target: "_blank", rel: "noopener noreferrer" })} className={`${pill} bg-brand text-white`}>
            {isPhone ? <Phone size={13} aria-hidden /> : <ArrowUpRight size={13} aria-hidden />}
            {isPhone ? t("Позвонить") : t("Открыть сайт")}
          </a>
        )}
        {item.mapQuery && mapQuery && (
          <>
            <Link href={mapHref(lang, city, item.mapQuery)} className={`${pill} bg-brand-soft text-brand`}>
              <MapIcon size={13} aria-hidden />{t("Рядом на карте")}
            </Link>
            <a href={googleMapsSearch(mapQuery)} target="_blank" rel="noopener noreferrer" className={`${pill} bg-brand-soft text-brand`}
              aria-label={`${t(item.title)} · Google Maps`}>
              <ArrowUpRight size={13} aria-hidden />Google Maps
            </a>
          </>
        )}
      </div>
    </article>
  );
}

/** Thin progress bar (iOS `ProgressView`). */
export function ProgressBar({ value, total, color = "var(--emerald)", label }: { value: number; total: number; color?: string; label?: string }) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={label} className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}

