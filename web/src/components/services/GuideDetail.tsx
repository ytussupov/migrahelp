"use client";

import { Check, FileText } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useStoredValue } from "@/lib/useStoredValue";
import { GUIDE_PROGRESS_KEY, guideByID, guideStepKey } from "@/data/guides";
import { gradientOf, MODULE_THEMES } from "@/data/moduleThemes";
import { iconFor } from "./icons";
import { ProgressBar } from "./parts";

/** iOS GuideDetailView: header with progress and tappable step cards. Progress is synced with the app. */
export function GuideDetail({ guideID }: { guideID: string }) {
  const { t } = useI18n();
  const [stored, setStored] = useStoredValue<string[]>(GUIDE_PROGRESS_KEY, []);
  const guide = guideByID(guideID);
  if (!guide) return null;
  const completed = new Set(Array.isArray(stored) ? stored : []);
  const tint = MODULE_THEMES[guide.theme].tint;
  const doneCount = guide.steps.filter((step) => completed.has(guideStepKey(guide, step))).length;
  const Icon = iconFor(guide.icon);

  const toggle = (key: string) => {
    const next = new Set(completed);
    if (next.has(key)) next.delete(key); else next.add(key);
    setStored([...next].sort());
  };

  return (
    <>
      <header className="space-y-3 rounded-[20px] bg-card p-4 md:p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-[15px] text-white" style={{ background: gradientOf(guide.theme) }}><Icon size={21} aria-hidden /></span>
          <div>
            <h1 className="text-xl font-bold leading-tight md:text-2xl">{t(guide.title)}</h1>
            <p className="text-xs font-medium text-slate">{t("Выполнено: %lld из %lld", doneCount, guide.steps.length)}</p>
          </div>
        </div>
        <ProgressBar value={doneCount} total={guide.steps.length} color={tint} label={t(guide.title)} />
        <p className="text-[13px] text-slate md:text-[15px]">{t(guide.summary)}</p>
      </header>

      <ol className="space-y-3">
        {guide.steps.map((step, index) => {
          const key = guideStepKey(guide, step);
          const isDone = completed.has(key);
          return (
            <li key={step.id} className="rounded-[18px] bg-card p-3.5">
              <button type="button" onClick={() => toggle(key)} aria-pressed={isDone} title={t("Нажмите, чтобы отметить шаг")}
                className="flex w-full items-start gap-3 text-left">
                <span className="grid size-[30px] shrink-0 place-items-center rounded-full text-[13px] font-bold transition-colors"
                  style={isDone ? { background: tint, color: "white" } : { background: `color-mix(in srgb, ${tint} 12%, transparent)`, color: tint }}>
                  {isDone ? <Check size={14} strokeWidth={3} aria-hidden /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-semibold ${isDone ? "text-slate line-through" : ""}`}>{t(step.title)}</span>
                  <span className="mt-1 block text-[13px] text-slate">{t(step.detail)}</span>
                  <span className="sr-only">{isDone ? t("Выполнено") : t("Не выполнено")}</span>
                </span>
              </button>
              {step.checklist && step.checklist.length > 0 && (
                <ul className="ml-[42px] mt-2.5 space-y-1.5 rounded-xl bg-canvas p-3">
                  {step.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs">
                      <FileText size={12} className="mt-0.5 shrink-0" style={{ color: tint }} aria-hidden />{t(item)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
