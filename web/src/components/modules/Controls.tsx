"use client";

import { Minus, Plus } from "lucide-react";

/** Form controls styled like iOS segmented pickers, toggles and steppers. */

export function Segmented<T extends string>({ label, value, onChange, options, tint }: {
  label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; tint: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl bg-black/[0.06] p-1 dark:bg-white/10">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button key={option.value} type="button" role="radio" aria-checked={selected} onClick={() => onChange(option.value)}
            className={`flex-1 rounded-lg px-2 py-2 text-[13px] font-semibold transition ${selected ? "bg-card shadow-sm" : "text-slate"}`}
            style={selected ? { color: tint } : undefined}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, title, detail, tint }: {
  checked: boolean; onChange: (value: boolean) => void; title: string; detail?: string; tint: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 p-3.5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {detail && <span className="block text-[11px] text-slate">{detail}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-[31px] w-[51px] shrink-0 rounded-full bg-black/15 transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 dark:bg-white/20"
        style={checked ? { background: tint } : undefined}>
        <span className={`absolute top-[2px] size-[27px] rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-[2px]"}`} />
      </span>
    </label>
  );
}

export function Stepper({ label, value, onChange, min, max }: {
  label: string; value: number; onChange: (value: number) => void; min: number; max: number;
}) {
  const button = "grid size-9 place-items-center rounded-lg bg-black/[0.06] disabled:opacity-30 dark:bg-white/10";
  return (
    <div className="flex items-center gap-3 p-3.5">
      <span className="min-w-0 flex-1 text-sm font-semibold" aria-live="polite">{label}</span>
      <div className="flex gap-1.5">
        <button type="button" className={button} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label="−"><Minus size={16} /></button>
        <button type="button" className={button} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} aria-label="+"><Plus size={16} /></button>
      </div>
    </div>
  );
}
