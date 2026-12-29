"use client";

import { useState } from "react";
import { Button, inputClass } from "@/components/ui";
import { PROFILE_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import type { BackendProfile } from "./api";
import { Modal } from "./Modal";

export const COUNTRY_TITLES: Record<string, string> = { KZ: "Казахстан", FR: "Франция", US: "США", GB: "Великобритания", TR: "Турция", AE: "ОАЭ" };
const DEFAULT_CITY: Record<string, string> = { KZ: "Astana", FR: "Paris", US: "New York", GB: "London", TR: "Istanbul", AE: "Dubai" };
const CITY_OPTIONS: Record<string, [string, string][]> = {
  KZ: [["Astana", "Астана"], ["Almaty", "Алматы"]],
  FR: [["Paris", "Париж"]],
  US: [["New York", "Нью-Йорк"]],
  GB: [["London", "Лондон"]],
  TR: [["Istanbul", "Стамбул"]],
  AE: [["Dubai", "Дубай"]],
};

export const countryTitle = (code: string | null | undefined) => {
  const value = (code ?? "KZ").toUpperCase();
  return COUNTRY_TITLES[value === "UK" ? "GB" : value] ?? "Казахстан";
};

/** iOS ProfileEditor: route (origin, destination, city) and current status. */
export function ProfileEditor({ open, profile, onClose, onSave }: {
  open: boolean; profile: BackendProfile; onClose: () => void; onSave: (profile: BackendProfile) => void;
}) {
  const { t, lang } = useI18n();
  const initialCountry = (() => { const c = (profile.destination_country ?? "KZ").toUpperCase(); return c === "UK" ? "GB" : c in DEFAULT_CITY ? c : "KZ"; })();
  const initialCity = initialCountry === "KZ" && /almaty|алматы/i.test(profile.city ?? "") ? "Almaty" : DEFAULT_CITY[initialCountry];
  const [origin, setOrigin] = useState(profile.origin_country ?? "");
  const [country, setCountry] = useState(initialCountry);
  const [city, setCity] = useState(initialCity);
  const [status, setStatus] = useState(profile.migration_status ?? "");

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (origin.length === 1) return; // ISO codes have two letters
    onSave({
      ...profile,
      origin_country: origin.trim() ? origin.trim().slice(0, 2).toUpperCase() : null,
      destination_country: country,
      city: city || null,
      migration_status: status.trim() ? status.trim() : null,
      preferred_language: PROFILE_LANG[lang],
    });
  }

  const label = "block text-[12px] font-semibold text-slate mb-1.5";
  return (
    <Modal open={open} onClose={onClose} title={t("Ваш профиль переезда")}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate">{t("Маршрут")}</p>
        <div>
          <label htmlFor="origin" className={label}>{t("Страна исхода (код ISO, например KG)")}</label>
          <input id="origin" value={origin} maxLength={2} autoCapitalize="characters" autoComplete="off"
            onChange={(event) => setOrigin(event.target.value.replace(/[^A-Za-z]/g, "").toUpperCase())} className={inputClass} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="destination" className={label}>{t("Страна назначения")}</label>
            <select id="destination" value={country} className={inputClass}
              onChange={(event) => { setCountry(event.target.value); setCity(DEFAULT_CITY[event.target.value] ?? "Astana"); }}>
              {Object.entries(COUNTRY_TITLES).map(([code, title]) => <option key={code} value={code}>{t(title)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="city" className={label}>{t("Город")}</label>
            <select id="city" value={city} onChange={(event) => setCity(event.target.value)} className={inputClass}>
              {(CITY_OPTIONS[country] ?? CITY_OPTIONS.KZ).map(([value, title]) => <option key={value} value={value}>{t(title)}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="status" className={label}>{t("Текущий статус / тип документов")}</label>
          <input id="status" value={status} maxLength={80} onChange={(event) => setStatus(event.target.value)} className={inputClass} />
        </div>
        <p className="text-[12px] text-slate">{t("Эти сведения MigraAI использует как контекст. Не добавляйте номера паспортов или другие чувствительные данные.")}</p>
        <div className="flex justify-end gap-2">
          <Button variant="soft" onClick={onClose}>{t("Отмена")}</Button>
          <Button type="submit" disabled={origin.length === 1}>{t("Сохранить")}</Button>
        </div>
      </form>
    </Modal>
  );
}
