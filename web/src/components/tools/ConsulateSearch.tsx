"use client";

import { Loader2, MapPinned } from "lucide-react";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

/** SOSSupportView consulate block: search for the user's embassy near them (country from the profile). */
export function ConsulateSearch() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [originCountry, setOriginCountry] = useState("");
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) { setOriginCountry(""); return; }
    supabase().from("profiles").select("origin_country").eq("id", user.id).maybeSingle()
      .then(({ data }) => setOriginCountry((data?.origin_country as string | null) ?? ""));
  }, [user]);

  const open = (point?: GeolocationCoordinates) => {
    const query = originCountry ? `${originCountry} embassy consulate` : "embassy consulate";
    const url = point
      ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${point.latitude},${point.longitude},12z`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const searchNearby = () => {
    if (!("geolocation" in navigator)) { open(); return; }
    setLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (position) => { setLocating(false); open(position.coords); },
      () => { setLocating(false); setMessage("Не удалось определить геопозицию. Можно искать без неё."); },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <div className="space-y-2.5">
      <p className="text-[13px] text-slate">
        {originCountry ? t("Ищем представительство для страны: %@", originCountry) : t("Выберите страну гражданства в профиле, затем найдите её посольство или консульство на карте.")}
      </p>
      <button type="button" onClick={searchNearby} disabled={locating}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-soft text-[14px] font-semibold text-brand disabled:opacity-60">
        {locating ? <Loader2 size={16} className="animate-spin" /> : <MapPinned size={16} />}{t("Найти консульство в Картах")}
      </button>
      <button type="button" onClick={() => open()} className="text-[12px] font-medium text-brand hover:underline">{t("Искать без геопозиции")}</button>
      {message && <div role="status"><Notice>{t(message)}</Notice></div>}
    </div>
  );
}
