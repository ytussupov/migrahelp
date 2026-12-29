"use client";

import { BellRing, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/client";

/** Invites users to server-side reminders (email + push) from the calendar and document pages. */
export function ReminderCta({ className = "" }: { className?: string }) {
  const { t, href } = useI18n();
  return (
    <Link href={href("/reminders")}
      className={`flex items-center gap-3 rounded-2xl bg-brand-soft p-3.5 transition-opacity hover:opacity-90 ${className}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white"><BellRing size={19} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{t("Получайте напоминания о сроках на email и телефон")}</span>
        <span className="block text-[12px] text-slate">{t("Даже когда сайт и приложение закрыты")}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-brand" />
    </Link>
  );
}
