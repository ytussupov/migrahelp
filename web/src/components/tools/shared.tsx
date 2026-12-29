"use client";

import { Crown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HTML_LANG, type Lang } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { TrialLink } from "@/components/growth/PremiumTrial";
import { onLocalChange, readLocal, writeLocal } from "@/lib/cloudSync";
import { usePremiumAccess } from "@/lib/premium";

// MARK: - Dates shared with the iPhone

/** Swift `JSONEncoder` default date strategy: seconds since 2001-01-01 UTC. */
const SWIFT_EPOCH = 978307200;
export const fromSwiftDate = (value: number) => new Date((value + SWIFT_EPOCH) * 1000);
export const toSwiftDate = (date: Date) => date.getTime() / 1000 - SWIFT_EPOCH;
/** Uppercase like Swift `UUID().uuidString`. */
export const newSwiftUUID = () => crypto.randomUUID().toUpperCase();

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/**
 * Today's date, known only after hydration: pages are prerendered at build time (and on a server in another
 * time zone), so reading the clock during render bakes in a stale date and breaks hydration.
 */
export function useToday(): Date | null {
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => { setToday(startOfDay(new Date())); }, []);
  return today;
}
export const daysUntil = (date: Date) => Math.round((startOfDay(date).getTime() - startOfDay(new Date()).getTime()) / 86_400_000);

/** `<input type="date">` value ⇄ local midnight. */
export const toInputDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function fromInputDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

export function formatDate(date: Date, lang: Lang, style: "long" | "full" | "medium" = "long") {
  return new Intl.DateTimeFormat(HTML_LANG[lang], { dateStyle: style }).format(date);
}

/** Array stored by iOS as `JSONEncoder` output (Data). Re-renders when the value changes locally or via sync. */
export function useSwiftArray<T>(key: string): [T[], (next: T[]) => void] {
  const [value, setValue] = useState<T[]>([]);
  useEffect(() => {
    const read = () => {
      try { const parsed = JSON.parse(readLocal(key) ?? "[]"); setValue(Array.isArray(parsed) ? parsed : []); } catch { setValue([]); }
    };
    read();
    return onLocalChange((changed) => { if (changed === key) read(); });
  }, [key]);
  const update = (next: T[]) => { setValue(next); writeLocal(key, JSON.stringify(next)); };
  return [value, update];
}

// MARK: - Calendar files (web replacement for EventKit and local notifications)

type CalendarEvent = { uid: string; title: string; date: Date; notes?: string; url?: string; alarmDays?: number[] };

const icsEscape = (text: string) => text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsDay = (date: Date) => toInputDate(date).replace(/-/g, "");
/** RFC 5545 line folding at 75 octets. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    if (new TextEncoder().encode(current + char).length > (parts.length ? 74 : 75)) { parts.push(current); current = ""; }
    current += char;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** All-day events with reminders N days before at 10:00, like the iOS notifications. */
export function downloadICS(filename: string, events: CalendarEvent[], reminderText: string) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MigraHelp//Web//RU", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const event of events) {
    lines.push("BEGIN:VEVENT", `UID:${event.uid}@migrahelp`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDay(event.date)}`, `DTEND;VALUE=DATE:${icsDay(addDays(event.date, 1))}`,
      `SUMMARY:${icsEscape(event.title)}`);
    const notes = [event.notes, event.url].filter(Boolean).join("\n\n");
    if (notes) lines.push(`DESCRIPTION:${icsEscape(notes)}`);
    if (event.url) lines.push(`URL:${event.url}`);
    for (const days of event.alarmDays ?? []) {
      // All-day events start at 00:00, so 10:00 N days before = -(N days) + 10 hours.
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(reminderText)}`, `TRIGGER:-P${days - 1}DT14H`, "END:VALARM");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// MARK: - Premium (same rule as iOS PremiumAccess: locked only when Premium can actually be bought)

export type PremiumFeature = "reminders" | "photoCheck" | "templates";
const FEATURES: Record<PremiumFeature, { title: string; detail: string }> = {
  reminders: { title: "Напоминания о сроках документов", detail: "Уведомим заранее, когда истекает паспорт, виза или регистрация" },
  photoCheck: { title: "Проверка документов по фото", detail: "Сфотографируйте паспорт — приложение найдёт сроки прямо на устройстве" },
  templates: { title: "Шаблоны заявлений", detail: "Черновики заявлений и PDF-формы за минуту" },
};

/** Premium gate for the tools; same rule as `usePremiumGate` in the modules (see `usePremiumAccess`). */
export function usePremiumLock(): { locked: boolean; ready: boolean } {
  const { isLocked, ready } = usePremiumAccess();
  return { locked: isLocked, ready };
}

export function PremiumLockedCard({ feature, icon: Icon }: { feature: PremiumFeature; icon: LucideIcon }) {
  const { t, href } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 rounded-[22px] bg-card p-5 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon size={26} /></span>
      <p className="text-lg font-bold">{t(FEATURES[feature].title)}</p>
      <p className="text-[13px] text-slate">{t(FEATURES[feature].detail)}</p>
      <Link href={href("/premium")} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white hover:opacity-90">
        <Crown size={17} />{t("Открыть в Premium")}
      </Link>
      <TrialLink />
    </div>
  );
}

/** Lightweight modal sheet (iOS `.sheet`). */
export function Sheet({ title, open, onClose, closeLabel, children }: {
  title: string; open: boolean; onClose: () => void; closeLabel: string; children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas p-5 md:max-w-lg md:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="text-[15px] font-semibold text-brand">{closeLabel}</button>
        </div>
        {children}
      </div>
    </div>
  );
}
