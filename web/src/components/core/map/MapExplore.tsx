"use client";

import {
  ArrowLeft, Bookmark, BookmarkCheck, CircleCheck, Clock, ExternalLink, Info, LocateFixed, MapPin, Maximize2, Minimize2, Navigation, Search, ShieldCheck, Star, X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES, CITY_IDS, type CityID, isCityID } from "@/lib/cities";
import { useDestination } from "@/lib/destination";
import { useStoredValue } from "@/lib/useStoredValue";
import { Modal } from "../Modal";
import {
  categoryTitle, directionsURL, fetchAlmatyPlaces, fetchDirectoryPlaces, fetchOSMPlaces, mapsURL, mergePlaces,
  type MigraPlace, type PlaceCategory, type PlaceSource, SYMBOLS, visibleCategories,
} from "./places";
import { PlaceReviews } from "./PlaceReviews";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-black/5 dark:bg-white/5" />,
});

const SOURCE_TITLE: Record<PlaceSource, string> = { "2gis": "2ГИС", directory: "MigraHelp", osm: "OpenStreetMap" };
const SAVED_KEY = "migrahelp.saved_map_place_ids";

function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

/** Map of places and services, ported from MapExploreView.swift. */
export function MapExplore() {
  const { t, lang } = useI18n();
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [destination] = useDestination();
  const cityParam = params.get("city");
  const city: CityID = isCityID(cityParam) ? cityParam : destination;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState<PlaceCategory>("all");
  const [placesByCity, setPlacesByCity] = useState<Partial<Record<CityID, MigraPlace[]>>>({});
  const [sourceByCity, setSourceByCity] = useState<Partial<Record<CityID, PlaceSource>>>({});
  const [errorsByCity, setErrorsByCity] = useState<Partial<Record<CityID, string>>>({});
  const [loading, setLoading] = useState<Partial<Record<CityID, boolean>>>({});
  const [selected, setSelected] = useState<MigraPlace | null>(null);
  const [focus, setFocus] = useState<MigraPlace | null>(null);
  const [recenter, setRecenter] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const isDesktop = useIsDesktop();
  const inFlight = useRef(new Set<CityID>());

  const load = useCallback(async (target: CityID, force = false) => {
    if (inFlight.current.has(target)) return;
    if (!force && placesByCity[target]?.length && !(target === "almaty" && user && sourceByCity.almaty !== "2gis")) return;
    inFlight.current.add(target);
    setLoading((current) => ({ ...current, [target]: true }));
    let error: string | undefined;
    try {
      if (target === "almaty" && user) {
        try {
          const places = await fetchAlmatyPlaces();
          setPlacesByCity((current) => ({ ...current, [target]: places }));
          setSourceByCity((current) => ({ ...current, [target]: "2gis" }));
          setErrorsByCity((current) => ({ ...current, [target]: undefined }));
          return;
        } catch {
          error = "2ГИС пока недоступен. Показываем места из OpenStreetMap.";
        }
      }
      // Show our verified directory right away; OpenStreetMap results are merged in when they arrive.
      const directory = await fetchDirectoryPlaces(target).catch(() => [] as MigraPlace[]);
      if (directory.length) setPlacesByCity((current) => ({ ...current, [target]: directory }));
      const osm = await fetchOSMPlaces(target, lang).catch(() => [] as MigraPlace[]);
      const places = mergePlaces(directory, osm);
      setPlacesByCity((current) => ({ ...current, [target]: places }));
      setSourceByCity((current) => ({ ...current, [target]: "osm" }));
      if (!places.length) error = "Не удалось загрузить места. Проверьте интернет и попробуйте снова.";
      setErrorsByCity((current) => ({ ...current, [target]: error }));
    } finally {
      inFlight.current.delete(target);
      setLoading((current) => ({ ...current, [target]: false }));
    }
  }, [placesByCity, sourceByCity, user, lang]);

  // Load once auth is known; signing in upgrades Almaty to the 2GIS catalog like iOS.
  useEffect(() => { if (ready) void load(city); }, [ready, city, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectCity = (next: CityID) => {
    setSelected(null);
    setCategory("all");
    setQuery("");
    const search = new URLSearchParams(params.toString());
    search.set("city", next);
    search.delete("q");
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [fullscreen]);

  const cityPlaces = useMemo(() => placesByCity[city] ?? [], [placesByCity, city]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return cityPlaces.filter((place) => (category === "all" || place.category === category)
      && (!needle || place.name.toLocaleLowerCase().includes(needle) || place.address.toLocaleLowerCase().includes(needle)));
  }, [cityPlaces, category, query]);

  const isLoading = !!loading[city];
  const error = errorsByCity[city];
  const source = sourceByCity[city] ?? "osm";
  const choose = (place: MigraPlace) => { setSelected(place); setFocus(place); };

  const list = (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold tracking-tight">{t("Места на карте")}</h2>
        <button type="button" onClick={() => { setCategory("all"); setQuery(""); }} className="-mr-2 inline-flex min-h-11 items-center px-2 text-[13px] font-semibold text-brand">{t("Сбросить")}</button>
      </div>
      {!filtered.length && !isLoading && <p className="rounded-2xl bg-card p-4 text-[13px] text-slate">{t("Ничего не найдено. Попробуйте изменить запрос или фильтр.")}</p>}
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        {filtered.slice(0, 300).map((place) => (
          <li key={place.id}><PlaceCard place={place} city={city} selected={selected?.id === place.id} onSelect={() => choose(place)} /></li>
        ))}
      </ul>
      {filtered.length > 300 && <p className="text-center text-xs text-slate">{t("Места:")} 300 / {filtered.length}</p>}
      <p className="flex gap-2 text-xs text-slate"><Info size={14} className="mt-0.5 shrink-0" />{t("Результаты поиска карты могут быть неполными. Перед визитом проверьте адрес и часы работы у организации.")}</p>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 md:px-6 lg:flex lg:h-[calc(100dvh-6.5rem)] lg:gap-5 lg:py-6">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.11em] text-brand">{t("ВАШ ГОРОД")}</p>
            <h1 className="text-[25px] font-bold tracking-tight">{t(CITIES[city].title)}</h1>
          </div>
          <div role="radiogroup" aria-label={t("ВАШ ГОРОД")} className="-mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:w-auto md:px-0">
            {CITY_IDS.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={id === city} onClick={() => selectCity(id)}
                className={`min-h-11 shrink-0 rounded-full px-3.5 py-2 text-[14px] font-semibold md:min-h-0 md:text-[13px] ${id === city ? "bg-ink text-canvas" : "bg-card"}`}>{t(CITIES[id].title)}</button>
            ))}
          </div>
        </div>

        <label className="flex h-12 items-center gap-2 rounded-[14px] bg-card px-3.5 focus-within:ring-2 focus-within:ring-brand/30">
          <Search size={17} className="text-slate" aria-hidden />
          <span className="sr-only">{t("Места, услуги, жильё…")}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Места, услуги, жильё…")}
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none md:text-[14px] [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label={t("Сбросить")} className="-mr-2 grid size-11 shrink-0 place-items-center text-slate"><X size={16} aria-hidden /></button>}
        </label>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0" role="radiogroup" aria-label={t("Категории мест")}>
          {visibleCategories(city).map((item) => (
            <button key={item} type="button" role="radio" aria-checked={category === item} onClick={() => setCategory(item)}
              className={`min-h-11 shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors md:min-h-0 md:text-xs ${category === item ? "bg-brand text-white" : "bg-card"}`}>
              {t(categoryTitle(item, city))}
            </button>
          ))}
        </div>

        <div className={fullscreen ? "fixed inset-0 z-[1500] bg-canvas" : "relative h-[52dvh] min-h-[300px] max-h-[620px] overflow-hidden rounded-[22px] md:h-[60vh] md:min-h-[360px] md:max-h-none lg:h-auto lg:flex-1"}>
          <LeafletMap city={city} places={filtered} selectedID={selected?.id ?? null} onSelect={(place) => setSelected(place)}
            recenter={recenter} focus={focus} layoutKey={`${fullscreen}-${isDesktop}`} label={t("Карта мест и услуг")} />
          <div className={`pointer-events-none absolute inset-x-0 top-0 z-[1000] flex justify-end gap-2 p-3 ${fullscreen ? "pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))]" : ""}`}>
            <button type="button" onClick={() => setFullscreen(!fullscreen)} aria-label={t(fullscreen ? "Закрыть" : "Открыть карту на весь экран")}
              className="pointer-events-auto grid size-11 place-items-center rounded-full bg-card text-brand shadow-[0_3px_7px_rgba(0,0,0,0.12)]">
              {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button type="button" onClick={() => setRecenter((value) => value + 1)} aria-label={t("Показать выбранный город")}
              className="pointer-events-auto grid size-11 place-items-center rounded-full bg-card text-brand shadow-[0_3px_7px_rgba(0,0,0,0.12)]">
              <LocateFixed size={16} />
            </button>
          </div>
          {fullscreen && selected && (
            <div className="absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[1000] max-h-[45dvh] overflow-y-auto rounded-2xl bg-card p-4 shadow-xl sm:left-auto sm:w-[400px]">
              <PlaceDetail place={selected} onClose={() => setSelected(null)} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate" aria-live="polite">
          {isLoading
            ? <><span className="size-3 animate-spin rounded-full border-2 border-slate/40 border-t-transparent" />{t("Загрузка мест…")}</>
            : <>{t("Места:")} <b className="font-semibold">{filtered.length}</b> · {t(CITIES[city].title)} · {SOURCE_TITLE[source]}</>}
          {error && (
            <span className="flex basis-full items-center gap-2">
              {t(error)}
              <button type="button" className="font-semibold text-brand" onClick={() => { try { sessionStorage.removeItem(`migrahelp.map.osm.v1.${city}.${lang}`); } catch { /* ignore */ } void load(city, true); }}>{t("Повторить")}</button>
            </span>
          )}
        </div>
      </div>

      <aside className="mt-5 lg:mt-0 lg:w-[380px] lg:shrink-0 lg:overflow-y-auto lg:pr-1">
        {isDesktop && selected ? (
          <div className="space-y-3 rounded-2xl bg-card p-4">
            <button type="button" onClick={() => setSelected(null)} className="flex items-center gap-1 text-[13px] font-semibold text-brand"><ArrowLeft size={15} />{t("Места на карте")}</button>
            <PlaceDetail place={selected} />
          </div>
        ) : list}
      </aside>

      <Modal open={!isDesktop && !fullscreen && !!selected} onClose={() => setSelected(null)} title={t("Место на карте")} closeLabel={t("Закрыть")}>
        {selected && <PlaceDetail place={selected} />}
      </Modal>
    </div>
  );
}

function PlaceCard({ place, city, selected, onSelect }: { place: MigraPlace; city: CityID; selected: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  const Icon = SYMBOLS[place.symbol];
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected}
      className={`block w-full space-y-2 rounded-[17px] bg-card p-3.5 text-left transition-shadow ${selected ? "ring-2 ring-brand" : "ring-0 hover:ring-1 hover:ring-line"}`}>
      <span className="flex items-center gap-2">
        <span className="grid size-[31px] place-items-center rounded-[10px] bg-brand-soft text-brand"><Icon size={14} strokeWidth={2.5} /></span>
        <span className="text-[10px] font-semibold text-slate">{t(categoryTitle(place.category, city))}</span>
        <span className="flex-1" />
        {place.rating !== "—" && <span className="flex items-center gap-1 text-[11px] font-semibold"><Star size={11} className="text-amber" fill="currentColor" />{place.rating}</span>}
      </span>
      <span className="block text-[14px] font-bold line-clamp-2">{place.name}</span>
      <span className="block truncate text-[11px] text-slate">{t(place.detail)}</span>
      {place.registrationAvailable && <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald"><CircleCheck size={12} />{t("Регистрация гостей")}</span>}
    </button>
  );
}

function PlaceDetail({ place, onClose }: { place: MigraPlace; onClose?: () => void }) {
  const { t } = useI18n();
  const [saved, setSaved] = useStoredValue<string[]>(SAVED_KEY, []);
  const ids = Array.isArray(saved) ? saved : [];
  const isSaved = ids.includes(place.id);
  const toggleSaved = () => setSaved((isSaved ? ids.filter((id) => id !== place.id) : [...new Set([...ids, place.id])]).sort());
  const Icon = SYMBOLS[place.symbol];
  const sourceNote = place.source === "2gis" ? "Данные каталога 2ГИС. Уточните часы работы перед визитом."
    : place.source === "osm" ? "Данные OpenStreetMap. Проверьте часы работы перед визитом." : "Проверьте часы работы перед визитом";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-[52px] shrink-0 place-items-center rounded-[15px] bg-brand-soft text-brand"><Icon size={20} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-bold leading-tight">{place.name}</h2>
          <p className="text-xs text-slate">{t(place.detail)}</p>
        </div>
        {onClose && <button type="button" onClick={onClose} aria-label={t("Закрыть")} className="grid size-9 place-items-center rounded-full bg-canvas text-slate"><X size={16} /></button>}
      </div>
      <p className="flex gap-2 text-[14px]"><MapPin size={17} className="mt-0.5 shrink-0 text-brand" />{place.address}</p>
      <p className="flex gap-2 text-[13px] text-slate"><Clock size={16} className="mt-0.5 shrink-0" />{t("Проверьте часы работы перед визитом")}</p>
      <p className="flex gap-2 text-xs text-slate"><Info size={15} className="mt-0.5 shrink-0" />{t(sourceNote)}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {place.source === "2gis"
          ? <a href={`https://2gis.kz/almaty/firm/${place.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[13px] font-semibold text-brand">{t("Открыть карточку в 2ГИС")}<ExternalLink size={13} /></a>
          : <a href={mapsURL(place)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[13px] font-semibold text-brand">{t("Открыть место в Картах")}<ExternalLink size={13} /></a>}
        {place.osmURL && <a href={place.osmURL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[13px] font-semibold text-brand">OpenStreetMap<ExternalLink size={13} /></a>}
      </div>
      {place.registrationAvailable && <p className="flex gap-2 text-[13px] text-emerald"><ShieldCheck size={16} className="mt-0.5 shrink-0" />{t("Место указывает регистрацию гостей — подтвердите условия напрямую.")}</p>}
      <div className="flex gap-2.5">
        <a href={directionsURL(place)} target="_blank" rel="noopener noreferrer"
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-brand text-[14px] font-semibold text-white hover:opacity-90">
          <Navigation size={16} />{t("Маршрут")}
        </a>
        <button type="button" onClick={toggleSaved} aria-pressed={isSaved} aria-label={t(isSaved ? "Убрать из сохранённых" : "Сохранить место")}
          className="grid size-12 place-items-center rounded-[14px] bg-brand-soft text-brand">
          {isSaved ? <BookmarkCheck size={19} fill="currentColor" /> : <Bookmark size={19} />}
        </button>
      </div>
      <hr className="border-line" />
      <PlaceReviews key={place.id} placeKey={place.id} placeName={place.name} />
    </div>
  );
}
