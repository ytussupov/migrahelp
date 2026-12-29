"use client";

import dynamic from "next/dynamic";
import { ArrowUpRight, ChevronDown, Info, MapPin, Navigation, Phone, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { callFunction } from "@/lib/supabase";
import { ALMATY_SECTIONS, ALMATY_SIGHTS, ALMATY_VIEWPORT, type AlmatySectionID } from "@/data/almaty";
import { MODULE_THEMES } from "@/data/moduleThemes";
import { iconFor } from "./icons";
import { googleMapsDirections, googleMapsSearch } from "./parts";
import { PartnerOffers } from "./PartnerOffers";

const AlmatyMap = dynamic(() => import("./AlmatyMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-card" /> });

const TINT = MODULE_THEMES.city.tint;

/** Edge Function `city-guide` (2GIS Catalog API): POST {section: "food" | "hotels" | "golden"}. */
type Place = { id: string; name: string; address: string; latitude: number; longitude: number; rating: number | null; review_count: number; rubric: string | null; phone: string | null };
type LiveSection = "food" | "hotels" | "golden";
const isLive = (section: AlmatySectionID): section is LiveSection => section === "food" || section === "hotels" || section === "golden";
const FALLBACK_QUERY: Record<LiveSection, string> = { food: "рестораны и кафе Алматы", hotels: "гостиницы Алматы", golden: "кафе Золотой квадрат Алматы" };

/**
 * iOS AlmatyGuideView: section chips, a map and either the curated sights (server-rendered, passed in as
 * `sights` / `trips`) or live 2GIS places sorted by rating.
 */
export function AlmatyGuide({ sights, trips }: { sights: React.ReactNode; trips: React.ReactNode }) {
  const { t } = useI18n();
  const [section, setSection] = useState<AlmatySectionID>("sights");
  const [places, setPlaces] = useState<Record<string, Place[]>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [openPlace, setOpenPlace] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive(section) || places[section] || failed[section]) return;
    let active = true;
    setLoading(true);
    callFunction<{ places?: Place[] }>("city-guide", { section })
      .then((response) => {
        if (!active) return;
        const list = response.places ?? [];
        if (list.length) setPlaces((current) => ({ ...current, [section]: list }));
        else setFailed((current) => ({ ...current, [section]: true }));
      })
      .catch(() => { if (active) setFailed((current) => ({ ...current, [section]: true })); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [section, places, failed]);

  const live = isLive(section) ? places[section] ?? [] : [];
  const pins = isLive(section)
    ? live.map((place) => ({ id: place.id, name: place.name, position: [place.latitude, place.longitude] as [number, number] }))
    : ALMATY_SIGHTS.filter((sight) => (section === "trips") === (sight.kind === "trip"))
      .map((sight) => ({ id: sight.id, name: t(sight.name), position: sight.position }));

  const selectPin = (id: string) => {
    if (isLive(section)) { setOpenPlace(id); document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const element = document.getElementById(`sight-${id}`) as HTMLDetailsElement | null;
    if (element) { element.open = true; element.scrollIntoView({ behavior: "smooth", block: "center" }); }
  };

  const viewport = ALMATY_VIEWPORT[section];
  const SectionIcon = iconFor(ALMATY_SECTIONS.find((item) => item.id === section)!.icon);

  return (
    <>
      <div role="tablist" aria-label={t("Гид по Алматы")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {ALMATY_SECTIONS.map((item) => {
          const selected = item.id === section;
          const Icon = iconFor(item.icon);
          return (
            <button key={item.id} type="button" role="tab" aria-selected={selected} onClick={() => setSection(item.id)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[13px] font-semibold transition-colors"
              style={selected ? { background: TINT, color: "white" } : { background: "var(--card)" }}>
              <Icon size={15} aria-hidden />{t(item.title)}
            </button>
          );
        })}
      </div>

      <div className="relative z-0 h-56 overflow-hidden rounded-[20px] md:h-80">
        <AlmatyMap key={section} center={viewport.center} zoom={viewport.zoom} pins={pins} color={TINT} onSelect={selectPin} />
      </div>

      {section === "golden" && (
        <div className="flex gap-2.5 rounded-2xl p-3.5 text-xs md:text-[13px]" style={{ background: `color-mix(in srgb, ${TINT} 10%, transparent)` }}>
          <Info size={16} className="mt-0.5 shrink-0" style={{ color: TINT }} aria-hidden />
          <p>{t("Золотым квадратом обычно называют престижный центральный район между проспектами Абая, Аль-Фараби, Назарбаева и Достык: старые кварталы, кафе, бутики и парки.")}</p>
        </div>
      )}

      <div role="tabpanel" hidden={section !== "sights"}>{sights}</div>
      <div role="tabpanel" hidden={section !== "trips"}>{trips}</div>

      {isLive(section) && (
        <div role="tabpanel" className="space-y-2.5">
          {loading && !live.length && <div className="flex justify-center p-6"><span className="size-6 animate-spin rounded-full border-2 border-line border-t-brand" aria-label="…" /></div>}
          <div className="grid gap-2.5 md:grid-cols-2">
            {live.map((place) => (
              <PlaceRow key={place.id} place={place} icon={SectionIcon} open={openPlace === place.id}
                onToggle={() => setOpenPlace((current) => (current === place.id ? null : place.id))} />
            ))}
          </div>
          {!loading && failed[section] && (
            <div className="space-y-2 rounded-2xl bg-card p-4 text-[13px] text-slate">
              <p>{t("Не удалось загрузить места. Проверьте интернет.")}</p>
              <a href={googleMapsSearch(FALLBACK_QUERY[section])} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                <ArrowUpRight size={14} aria-hidden />Google Maps
              </a>
            </div>
          )}
          {live.length > 0 && <p className="text-[11px] text-slate">{t("Данные и рейтинги 2ГИС, отсортировано по рейтингу. Мы не получаем плату за размещение.")}</p>}
        </div>
      )}

      <PartnerOffers module="general" tint={TINT} />
    </>
  );
}

function PlaceRow({ place, icon: Icon, open, onToggle }: { place: Place; icon: React.ComponentType<{ size?: number }>; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const detail = [place.rubric, place.address].filter(Boolean).join(" · ");
  const phoneHref = place.phone ? `tel:${place.phone.replace(/[^\d+]/g, "")}` : null;
  return (
    <div id={`place-${place.id}`} className="rounded-[18px] bg-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 p-3 text-left">
        <span className="grid size-11 shrink-0 place-items-center rounded-[13px]" style={{ color: TINT, background: `color-mix(in srgb, ${TINT} 12%, transparent)` }}><Icon size={17} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{place.name}</span>
          <span className="block text-xs text-slate">{detail}</span>
        </span>
        {place.rating !== null && (
          <span className="shrink-0 rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: TINT, background: `color-mix(in srgb, ${TINT} 12%, transparent)` }}>
            ★ {place.rating.toFixed(1)}
          </span>
        )}
        <ChevronDown size={14} className={`shrink-0 text-slate transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-line p-3.5 text-sm">
          {place.rating !== null && (
            <p className="flex items-center gap-1.5 font-semibold text-amber"><Star size={14} fill="currentColor" aria-hidden />
              {t("%@ · отзывов в 2ГИС: %lld", place.rating.toFixed(1), place.review_count)}</p>
          )}
          <p className="flex items-start gap-1.5"><MapPin size={15} className="mt-0.5 shrink-0 text-slate" aria-hidden />{place.address}</p>
          {phoneHref && <a href={phoneHref} className="flex items-center gap-1.5 font-semibold text-brand"><Phone size={14} aria-hidden />{place.phone}</a>}
          <div className="flex flex-wrap gap-2">
            <a href={`https://2gis.kz/almaty/firm/${encodeURIComponent(place.id)}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">
              <ArrowUpRight size={13} aria-hidden />{t("Открыть в 2ГИС")}
            </a>
            <a href={googleMapsDirections(`${place.latitude},${place.longitude}`)} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white" style={{ background: TINT }}>
              <Navigation size={13} aria-hidden />{t("Маршрут")}
            </a>
          </div>
          <p className="text-[11px] text-slate">{t("Данные 2ГИС. Часы работы и цены уточняйте у заведения.")}</p>
        </div>
      )}
    </div>
  );
}
