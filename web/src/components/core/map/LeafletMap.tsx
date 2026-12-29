"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { CityID } from "@/lib/cities";
import { CITIES } from "@/lib/cities";
import { type MigraPlace, pinColor, SYMBOLS } from "./places";

type Pin = { id: string; places: MigraPlace[]; latitude: number; longitude: number };

const iconCache = new Map<string, L.DivIcon>();
function placeIcon(place: MigraPlace, selected: boolean) {
  const key = `${place.symbol}:${place.category}:${selected}`;
  let icon = iconCache.get(key);
  if (!icon) {
    const Symbol = SYMBOLS[place.symbol];
    const color = pinColor(place.category);
    const size = selected ? 42 : 35;
    icon = L.divIcon({
      className: "",
      iconSize: [size, size + 7],
      iconAnchor: [size / 2, size + 7],
      html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 4px rgba(0,0,0,.18))">
        <div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid white;display:grid;place-items:center;color:white">${renderToStaticMarkup(<Symbol size={selected ? 17 : 14} strokeWidth={2.5} />)}</div>
        <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${color};margin-top:-1px"></div></div>`,
    });
    iconCache.set(key, icon);
  }
  return icon;
}

function clusterIcon(count: number) {
  return L.divIcon({
    className: "",
    iconSize: [38, 38],
    html: `<div style="width:38px;height:38px;border-radius:50%;background:#4f46e5;border:2px solid white;color:white;display:grid;place-items:center;font:700 12px/1 var(--font-sans);box-shadow:0 2px 4px rgba(0,0,0,.18)">${count}</div>`,
  });
}

/** Groups pins like MapExploreView.pinGroups: bucket = clamp(latitude span / 3, 0.0015…0.01). */
function groupPins(places: MigraPlace[], latitudeSpan: number): Pin[] {
  const bucket = Math.max(0.0015, Math.min(latitudeSpan / 3, 0.01));
  const groups = new Map<string, MigraPlace[]>();
  for (const place of places) {
    const key = `${Math.floor(place.latitude / bucket)}:${Math.floor(place.longitude / bucket)}`;
    const group = groups.get(key);
    if (group) group.push(place); else groups.set(key, [place]);
  }
  return [...groups.entries()].map(([id, items]) => ({
    id, places: items,
    latitude: items.reduce((sum, item) => sum + item.latitude, 0) / items.length,
    longitude: items.reduce((sum, item) => sum + item.longitude, 0) / items.length,
  }));
}

function Pins({ places, selectedID, onSelect }: { places: MigraPlace[]; selectedID: string | null; onSelect: (place: MigraPlace) => void }) {
  const map = useMap();
  const read = () => ({ span: map.getBounds().getNorth() - map.getBounds().getSouth(), zoom: map.getZoom() });
  const [view, setView] = useState(read);
  useMapEvents({ moveend: () => setView(read()) });
  // At street level every place gets its own pin.
  const pins = useMemo(() => (view.zoom >= 17
    ? places.map((p) => ({ id: p.id, places: [p], latitude: p.latitude, longitude: p.longitude }))
    : groupPins(places, view.span)), [places, view]);
  return (
    <>
      {pins.map((pin) => {
        const single = pin.places.length === 1 ? pin.places[0] : null;
        const selected = !!single && single.id === selectedID;
        return (
          <Marker key={pin.id} position={[pin.latitude, pin.longitude]} zIndexOffset={selected ? 1000 : 0}
            title={single ? single.name : String(pin.places.length)} alt={single ? single.name : String(pin.places.length)}
            icon={single ? placeIcon(single, selected) : clusterIcon(pin.places.length)}
            eventHandlers={{
              click: () => {
                if (single) onSelect(single);
                else map.flyTo([pin.latitude, pin.longitude], Math.min(map.getZoom() + 1.5, 18), { duration: 0.4 });
              },
            }} />
        );
      })}
    </>
  );
}

function Controller({ city, recenter, focus, layoutKey }: { city: CityID; recenter: number; focus: MigraPlace | null; layoutKey: string }) {
  const map = useMap();
  useEffect(() => { map.fitBounds(CITIES[city].bounds, { animate: false, padding: [8, 8] }); }, [city, map]);
  useEffect(() => { if (recenter) map.flyToBounds(CITIES[city].bounds, { duration: 0.35 }); }, [recenter, city, map]);
  useEffect(() => { if (focus) map.flyTo([focus.latitude, focus.longitude], Math.max(map.getZoom(), 15), { duration: 0.4 }); }, [focus, map]);
  useEffect(() => { const timer = setTimeout(() => map.invalidateSize(), 60); return () => clearTimeout(timer); }, [layoutKey, map]);
  return null;
}

export default function LeafletMap({ city, places, selectedID, onSelect, recenter, focus, layoutKey, label }: {
  city: CityID; places: MigraPlace[]; selectedID: string | null; onSelect: (place: MigraPlace) => void;
  recenter: number; focus: MigraPlace | null; layoutKey: string; label: string;
}) {
  return (
    <MapContainer center={CITIES[city].center} zoom={11} className="size-full" zoomControl aria-label={label} worldCopyJump={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      <Controller city={city} recenter={recenter} focus={focus} layoutKey={layoutKey} />
      <Pins places={places} selectedID={selectedID} onSelect={onSelect} />
    </MapContainer>
  );
}
