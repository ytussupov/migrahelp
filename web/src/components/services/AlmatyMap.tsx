"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";

export type MapPin = { id: string; name: string; position: [number, number] };

/** Small preview map with pins (iOS AlmatyGuideView map). Remounted per section via `key`. */
export default function AlmatyMap({ center, zoom, pins, color, onSelect }: {
  center: [number, number]; zoom: number; pins: MapPin[]; color: string; onSelect?: (id: string) => void;
}) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} className="h-full w-full" attributionControl>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      {pins.map((pin) => (
        <CircleMarker key={pin.id} center={pin.position} radius={8}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 1 }}
          eventHandlers={onSelect ? { click: () => onSelect(pin.id) } : undefined}>
          <Tooltip>{pin.name}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
