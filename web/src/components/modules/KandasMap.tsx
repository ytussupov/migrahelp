"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import type { KandasRegion } from "@/data/modules";

const escapeHTML = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Resettlement regions on an OpenStreetMap map; each pin shows the quota and the regional centre. */
export default function KandasMap({ regions, tint, labelFor, onSelect }: {
  regions: KandasRegion[]; tint: string; labelFor: (region: KandasRegion) => { name: string; center: string }; onSelect: (region: KandasRegion) => void;
}) {
  return (
    <MapContainer bounds={[[42.9, 47.5], [58.9, 87.5]]} scrollWheelZoom={false} className="h-[260px] w-full md:h-[380px]" attributionControl>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      {regions.map((region) => {
        const label = labelFor(region);
        const icon = L.divIcon({
          className: "",
          iconSize: [90, 44],
          iconAnchor: [45, 22],
          html: `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer">
            <span style="background:${tint};color:#fff;font:700 11px/1 system-ui;padding:5px 7px;border-radius:999px;border:1.5px solid #fff">${region.quota_kandas}</span>
            <span style="background:rgba(255,255,255,.85);color:#111827;font:600 9px/1.4 system-ui;padding:0 4px;border-radius:999px;white-space:nowrap">${escapeHTML(label.center)}</span>
          </div>`,
        });
        return <Marker key={region.id} position={[region.latitude, region.longitude]} icon={icon} title={label.name} alt={label.name}
          keyboard eventHandlers={{ click: () => onSelect(region) }} />;
      })}
    </MapContainer>
  );
}
