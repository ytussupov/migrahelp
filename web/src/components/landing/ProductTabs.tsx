"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

export type ProductTab = { id: string; label: string; icon: React.ReactNode; detail: string; href: string; cta: string; panel: React.ReactNode };

/**
 * Segmented control that swaps a framed product preview (landing page). All panels are server-rendered into the
 * HTML (inactive ones `hidden`), so crawlers and no-JS visitors still get the content.
 */
export function ProductTabs({ tabs, label }: { tabs: ProductTab[]; label: string }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number, focus = false) {
    const next = (index + tabs.length) % tabs.length;
    setActive(next);
    const button = buttons.current[next];
    if (focus) button?.focus();
    button?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const keys: Record<string, number> = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: tabs.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    select(keys[event.key], true);
  }

  return (
    <div className="space-y-5">
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <div role="tablist" aria-label={label} onKeyDown={onKeyDown}
          className="mx-auto flex w-max gap-1 rounded-full border border-line bg-card p-1 dark:bg-white/[0.04]">
          {tabs.map((tab, index) => (
            <button key={tab.id} ref={(node) => { buttons.current[index] = node; }} type="button" role="tab" id={`${base}-tab-${tab.id}`}
              aria-selected={index === active} aria-controls={`${base}-panel-${tab.id}`} tabIndex={index === active ? 0 : -1}
              onClick={() => select(index)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors ${index === active ? "bg-ink text-surface" : "text-slate"}`}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>
      </div>

      {tabs.map((tab, index) => (
        <div key={tab.id} role="tabpanel" id={`${base}-panel-${tab.id}`} aria-labelledby={`${base}-tab-${tab.id}`} hidden={index !== active}
          className="mx-auto max-w-xl space-y-4 motion-safe:animate-[overlay-item-in_320ms_ease-out]">
          {tab.panel}
          <div className="flex flex-col items-center gap-2 px-2 text-center">
            <p className="text-[15px] leading-relaxed text-slate">{tab.detail}</p>
            <Link href={tab.href} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand">
              {tab.cta}<ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
