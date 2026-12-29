import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, ChevronRight, ShieldAlert } from "lucide-react";
import { gradient, type ModuleTheme } from "@/data/modules";

/** Building blocks shared by the daily-life modules (ModuleHero, ModuleRow, NoticeCard in GuideKit.swift). */

export function ModuleHero({ theme, icon: Icon, eyebrow, title, subtitle }: {
  theme: ModuleTheme; icon: LucideIcon; eyebrow: string; title: string; subtitle: string;
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl p-5 pr-16 text-white md:p-7 md:pr-24"
      style={{ background: gradient(theme), boxShadow: `0 8px 24px color-mix(in srgb, ${theme.tint} 25%, transparent)` }}>
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-white/85">{eyebrow}</p>
      <h1 className="mt-2 text-[26px] font-bold leading-tight md:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-[13px] text-white/90 md:text-[15px]">{subtitle}</p>
      <Icon aria-hidden className="absolute right-4 top-4 size-14 text-white/20 md:size-20" strokeWidth={2.2} />
    </header>
  );
}

export function ModuleRow({ href, icon: Icon, tint, title, detail, badge, external }: {
  href: string; icon: LucideIcon; tint: string; title: string; detail: string; badge?: string; external?: boolean;
}) {
  const body = (
    <div className="flex h-full items-center gap-3 rounded-[18px] bg-card p-3 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
      <span className="grid size-11 shrink-0 place-items-center rounded-[13px]" style={{ color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}>
        <Icon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{title}</span>
        <span className="block text-xs text-slate">{detail}</span>
      </span>
      {badge && <span className="rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: tint, background: `color-mix(in srgb, ${tint} 12%, transparent)` }}>{badge}</span>}
      {external ? <ArrowUpRight size={15} className="text-slate/60" /> : <ChevronRight size={15} className="text-slate/60" />}
    </div>
  );
  return external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="block">{body}</a>
    : <Link href={href} className="block">{body}</Link>;
}

/** Caution card used for legal/medical disclaimers (amber by default). */
export function NoticeCard({ children, icon: Icon = ShieldAlert, tint = "var(--amber)" }: { children: React.ReactNode; icon?: LucideIcon; tint?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[15px] p-3.5 text-xs text-ink md:text-[13px]" style={{ background: `color-mix(in srgb, ${tint} 10%, transparent)` }}>
      <Icon size={16} className="mt-0.5 shrink-0" style={{ color: tint }} aria-hidden />
      <p>{children}</p>
    </div>
  );
}

export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline">
      {children}<ArrowUpRight size={13} />
    </a>
  );
}
