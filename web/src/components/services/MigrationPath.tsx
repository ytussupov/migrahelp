"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { CITIES } from "@/lib/cities";
import { useDestination } from "@/lib/destination";
import { useStoredValue } from "@/lib/useStoredValue";
import { KAZAKHSTAN_PATH, MIGRATION_PATH_DISCLAIMER, MIGRATION_PATH_KEY, MIGRATION_PATH_PREFIX, MIGRATION_PATH_STORAGE } from "@/data/migrationPath";
import { Checklist } from "./Checklist";
import { ProgressBar } from "./parts";

type Stored = Record<string, string[]> | string[];

/** Per-country progress; older iOS builds stored one flat array of prefixed ids (migrated on first change). */
function progressMap(stored: Stored | null): Record<string, string[]> {
  if (Array.isArray(stored)) return { [MIGRATION_PATH_STORAGE]: stored.filter((id) => id.startsWith(MIGRATION_PATH_PREFIX)).sort() };
  return stored && typeof stored === "object" ? stored : {};
}

/** iOS MigrationPathsView: the Kazakhstan route for KZ destinations. */
export function MigrationPath() {
  const { t, href } = useI18n();
  const [city] = useDestination();
  const [stored, setStored] = useStoredValue<Stored>(MIGRATION_PATH_KEY, {});
  const all = progressMap(stored);
  const completed = new Set(all[MIGRATION_PATH_STORAGE] ?? []);
  const doneCount = KAZAKHSTAN_PATH.filter((step) => completed.has(step.id)).length;

  const toggle = (id: string) => {
    const next = new Set(completed);
    if (next.has(id)) next.delete(id); else next.add(id);
    setStored({ ...all, [MIGRATION_PATH_STORAGE]: [...next].sort() });
  };

  if (CITIES[city].country !== "KZ") {
    return (
      <>
        <PageHeader eyebrow={t("Пункт назначения")} title={t("Маршрут миграции")} />
        <p className="rounded-[15px] bg-card p-4 text-[13px] text-slate">
          {t("Откройте маршрут выбранного города в разделе «Сервисы». Здесь показывается только маршрут Казахстана.")}{" "}
          <Link href={href("/services")} className="font-semibold text-brand hover:underline">{t("Сервисы")}</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow={t("Переезд и адаптация")} title={t("Маршрут миграции")}
        subtitle={t("Шаги и источники показаны только для выбранного пункта назначения. Проверьте требования для своей ситуации на официальных сайтах.")} />
      <div className="flex items-center gap-2.5 rounded-[14px] bg-card p-3.5">
        <MapPin size={18} className="text-brand" aria-hidden />
        <span className="flex-1 text-base font-semibold">{t(CITIES[city].title)}</span>
        <span className="text-xs font-bold text-brand">{doneCount}/{KAZAKHSTAN_PATH.length}</span>
      </div>
      <ProgressBar value={doneCount} total={KAZAKHSTAN_PATH.length} label={t("Маршрут миграции")} />
      <Checklist steps={KAZAKHSTAN_PATH} completed={completed} onToggle={toggle} t={t} />
      <p className="rounded-[14px] bg-amber/10 p-3.5 text-[11px] text-slate md:text-xs">{t(MIGRATION_PATH_DISCLAIMER)}</p>
    </>
  );
}
