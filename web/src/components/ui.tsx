import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, ChevronRight, Info } from "lucide-react";

/** Shared building blocks that mirror the iOS design (cards, gradient tiles, rows, notices). */

export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <div className={`mx-auto w-full px-4 py-6 md:px-6 md:py-10 lg:px-8 ${wide ? "max-w-7xl" : "max-w-5xl"} space-y-6`}>{children}</div>;
}

export function PageHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <header className="space-y-1.5">
      {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand">{eyebrow}</p>}
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="text-slate text-[15px] max-w-2xl">{subtitle}</p>}
    </header>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="text-lg md:text-xl font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-card p-4 md:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className}`}>{children}</div>;
}

export function GradientTile({ href, title, detail, icon: Icon, color, badge, external }: {
  href: string; title: string; detail?: string; icon: LucideIcon; color: string; badge?: string | number; external?: boolean;
}) {
  const content = (
    <div className="flex h-full min-h-36 flex-col rounded-[22px] p-4 text-white shadow-lg transition-transform hover:-translate-y-0.5"
      style={{ background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 72%, white))`, boxShadow: `0 8px 22px color-mix(in srgb, ${color} 25%, transparent)` }}>
      <div className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-white/20"><Icon size={20} /></span>
        {badge !== undefined && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">{badge}</span>}
      </div>
      <div className="mt-auto pt-4">
        <p className="text-[15px] font-bold leading-tight">{title}</p>
        {detail && <p className="mt-1 line-clamp-2 text-xs text-white/85">{detail}</p>}
      </div>
    </div>
  );
  return external ? <a href={href} target="_blank" rel="noopener noreferrer">{content}</a> : <Link href={href}>{content}</Link>;
}

export function Row({ href, icon: Icon, title, detail, color = "var(--brand)", badge, external, onClick }: {
  href?: string; icon: LucideIcon; title: string; detail?: string; color?: string; badge?: string; external?: boolean; onClick?: () => void;
}) {
  const body = (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}><Icon size={19} /></span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[15px] font-semibold">{title}{badge && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">{badge}</span>}</p>
        {detail && <p className="text-[13px] text-slate">{detail}</p>}
      </div>
      {external ? <ArrowUpRight size={16} className="text-slate" /> : <ChevronRight size={16} className="text-slate" />}
    </div>
  );
  if (onClick) return <button type="button" onClick={onClick} className="block w-full text-left">{body}</button>;
  if (!href) return body;
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" className="block">{body}</a> : <Link href={href} className="block">{body}</Link>;
}

export function Notice({ children, tone = "amber" }: { children: React.ReactNode; tone?: "amber" | "brand" | "red" }) {
  const color = tone === "amber" ? "var(--amber)" : tone === "red" ? "#dc2626" : "var(--brand)";
  return (
    <div className="flex gap-2.5 rounded-2xl p-3.5 text-[13px]" style={{ background: `color-mix(in srgb, ${color} 10%, transparent)` }}>
      <Info size={17} className="mt-0.5 shrink-0" style={{ color }} />
      <div className="text-ink/90">{children}</div>
    </div>
  );
}

export function Button({ children, onClick, type = "button", disabled, variant = "primary", className = "" }: {
  children: React.ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean; variant?: "primary" | "soft" | "danger"; className?: string;
}) {
  const style = variant === "primary" ? "bg-brand text-white hover:opacity-90" : variant === "danger" ? "bg-red-600/10 text-red-600" : "bg-brand-soft text-brand";
  return <button type={type} onClick={onClick} disabled={disabled}
    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 h-11 text-[15px] font-semibold transition disabled:opacity-40 ${style} ${className}`}>{children}</button>;
}

export const inputClass = "w-full rounded-xl border border-line bg-card px-3.5 h-11 text-[16px] md:text-[15px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
