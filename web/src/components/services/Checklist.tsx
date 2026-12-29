"use client";

import { CheckCircle2, Circle, SquareArrowOutUpRight } from "lucide-react";
import type { Translate } from "./parts";

export type ChecklistStep = { id: string; title: string; detail: string; url: string };

/** Numbered steps with a check circle and an official link (iOS migration path / city guide rows). */
export function Checklist({ steps, completed, onToggle, t }: { steps: ChecklistStep[]; completed: Set<string>; onToggle: (id: string) => void; t: Translate }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((step, index) => {
        const done = completed.has(step.id);
        return (
          <li key={step.id} className="flex items-start gap-3 rounded-2xl bg-card p-3.5">
            <button type="button" onClick={() => onToggle(step.id)} aria-pressed={done}
              aria-label={`${t(done ? "Отметить незавершённым" : "Отметить выполненным")}: ${t(step.title)}`}
              className={`mt-0.5 shrink-0 rounded-full ${done ? "text-emerald" : "text-brand"}`}>
              {done ? <CheckCircle2 size={23} aria-hidden /> : <Circle size={23} aria-hidden />}
            </button>
            <div className="min-w-0 space-y-1.5">
              <h3 className="text-sm font-semibold">{index + 1}. {t(step.title)}</h3>
              <p className="text-xs text-slate md:text-[13px]">{t(step.detail)}</p>
              <a href={step.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline md:text-xs">
                <SquareArrowOutUpRight size={12} aria-hidden />{t("Официальная инструкция")}
              </a>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
