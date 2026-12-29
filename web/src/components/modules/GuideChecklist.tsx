"use client";

import { Check, FileText } from "lucide-react";
import { SharePlanButton } from "@/components/growth/SharePlanButton";
import { useI18n } from "@/i18n/client";
import { useStoredValue } from "@/lib/useStoredValue";

export type ChecklistStep = { id: string; title: string; detail: string; checklist: string[] };

/**
 * Step cards with completion toggles (GuideDetailView). Progress lives under "migrahelp.guides.progress" as a sorted
 * JSON array of "<guide id>.<step id>" — the same value iOS stores, so it syncs with the app.
 */
export function GuideChecklist({ guideID, steps, tint }: { guideID: string; steps: ChecklistStep[]; tint: string }) {
  const { t } = useI18n();
  const [completed, setCompleted] = useStoredValue<string[]>("migrahelp.guides.progress", []);
  const done = new Set(Array.isArray(completed) ? completed : []);
  const key = (step: ChecklistStep) => `${guideID}.${step.id}`;
  const doneCount = steps.filter((step) => done.has(key(step))).length;

  const toggle = (step: ChecklistStep) => {
    const next = new Set(done);
    if (next.has(key(step))) next.delete(key(step)); else next.add(key(step));
    setCompleted([...next].sort());
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-[18px] bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate">{t("Выполнено: %lld из %lld", doneCount, steps.length)}</p>
          <SharePlanButton done={doneCount} total={steps.length} />
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10" role="progressbar"
          aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}>
          <div className="h-full rounded-full transition-all" style={{ width: `${steps.length ? (doneCount / steps.length) * 100 : 0}%`, background: tint }} />
        </div>
      </div>
      <ol className="grid gap-3 md:grid-cols-2">
        {steps.map((step, index) => {
          const isDone = done.has(key(step));
          return (
            <li key={step.id} className="space-y-2.5 rounded-[18px] bg-card p-3.5">
              <button type="button" onClick={() => toggle(step)} aria-pressed={isDone} title={t("Нажмите, чтобы отметить шаг")}
                className="flex w-full items-start gap-3 text-left">
                <span className="grid size-[30px] shrink-0 place-items-center rounded-full text-[13px] font-bold"
                  style={isDone ? { background: tint, color: "#fff" } : { color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}>
                  {isDone ? <Check size={14} strokeWidth={3} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-semibold ${isDone ? "text-slate line-through" : ""}`}>{t(step.title)}</span>
                  <span className="mt-1 block text-[13px] text-slate">{t(step.detail)}</span>
                  <span className="sr-only">{t(isDone ? "Выполнено" : "Не выполнено")}</span>
                </span>
              </button>
              {step.checklist.length > 0 && (
                <ul className="ml-[42px] space-y-1.5 rounded-xl bg-canvas p-3">
                  {step.checklist.map((item) => (
                    <li key={item} className="flex gap-2 text-xs"><FileText size={12} className="mt-0.5 shrink-0" style={{ color: tint }} />{t(item)}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
