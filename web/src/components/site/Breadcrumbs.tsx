import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";
import { JsonLd } from "./JsonLd";

export type Crumb = { label: string; href?: string };

/**
 * Visible breadcrumb trail plus BreadcrumbList structured data. `items` excludes the home crumb, which is added
 * automatically; the last item is the current page (no link).
 */
export function Breadcrumbs({ lang, homeLabel, items }: { lang: string; homeLabel: string; items: Crumb[] }) {
  const all: Crumb[] = [{ label: homeLabel, href: `/${lang}` }, ...items];
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.href ? { item: `${SITE_URL}${crumb.href}` } : {}),
    })),
  };
  return (
    <nav aria-label="Breadcrumb" className="-mt-1">
      <JsonLd data={data} />
      <ol className="flex flex-wrap items-center gap-1 text-[13px] text-slate">
        {all.map((crumb, index) => {
          const last = index === all.length - 1;
          return (
            <li key={`${index}-${crumb.label}`} className="flex min-w-0 items-center gap-1">
              {index > 0 && <ChevronRight size={14} className="shrink-0 opacity-60" aria-hidden />}
              {crumb.href && !last ? (
                <Link href={crumb.href} className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium transition-colors hover:bg-black/[0.04] hover:text-brand dark:hover:bg-white/[0.06]">
                  {index === 0 && <Home size={13} aria-hidden />}{crumb.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="truncate px-1 font-semibold text-ink">{crumb.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
