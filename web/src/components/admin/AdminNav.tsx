"use client";

import { Briefcase, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";

const LINKS = [
  { path: "/admin/payments", label: "Оплаты переводом", icon: Wallet },
  { path: "/admin/leads", label: "Заявки бизнеса", icon: Briefcase },
];

/** Switch between the owner's admin pages. */
export function AdminNav() {
  const { t, href } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
      {LINKS.map(({ path, label, icon: Icon }) => {
        const active = pathname === href(path);
        return (
          <Link key={path} href={href(path)} aria-current={active ? "page" : undefined}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${active ? "bg-ink text-surface" : "border border-line text-ink/80"}`}>
            <Icon size={15} aria-hidden />{t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
