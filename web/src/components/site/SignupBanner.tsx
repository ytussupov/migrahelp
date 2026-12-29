"use client";

import { CloudUpload, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";

const KEY = "migrahelp.signup-banner.dismissed";
const REMEMBER_MS = 30 * 86_400_000;
/** Content pages where progress can be saved (not the landing, auth, chat or full-screen map). */
const CONTENT_PREFIXES = ["/guides", "/services", "/city", "/phrasebook", "/tools", "/paths", "/almaty", "/kandas", "/medicine", "/work",
  "/family", "/auto", "/fraud", "/roadmap", "/calendar", "/sos", "/expenses"];

/** Sticky invitation for signed-out readers of content pages; dismissal is remembered for 30 days. */
export function SignupBanner({ aboveTabBar = false }: { aboveTabBar?: boolean }) {
  const { t, href, lang } = useI18n();
  const { session, ready } = useAuth();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const current = pathname.replace(new RegExp(`^/${lang}`), "") || "/";
  const eligible = ready && !session && CONTENT_PREFIXES.some((prefix) => current === prefix || current.startsWith(`${prefix}/`));

  useEffect(() => {
    if (!eligible) { setVisible(false); return; }
    let dismissedAt = 0;
    try { dismissedAt = Number(localStorage.getItem(KEY) ?? 0); } catch { /* storage blocked: still show */ }
    if (Date.now() - dismissedAt < REMEMBER_MS) return;
    const timer = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(timer);
  }, [eligible]);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
  }

  return (
    <>
      {/* In-flow spacer: the end of the page can always be scrolled out from under the fixed banner. */}
      <div aria-hidden className="h-24 md:h-28" />
      <div role="region" aria-label={t("Создайте бесплатный аккаунт — сохраните прогресс")}
        className={`fixed inset-x-0 z-30 px-3 motion-safe:animate-[banner-in_300ms_ease-out] md:bottom-0 md:px-6 md:pb-6 ${aboveTabBar
          ? "bottom-[calc(4rem+env(safe-area-inset-bottom))] pb-2"
          : "bottom-0 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"}`}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-line bg-card/95 py-1.5 pl-3.5 pr-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.16)] backdrop-blur md:gap-4 md:p-4">
          <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand md:grid"><CloudUpload size={20} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[13px] font-semibold leading-snug md:text-[15px] md:font-bold">{t("Создайте бесплатный аккаунт — сохраните прогресс")}</p>
            <p className="hidden text-[13px] text-slate md:block">{t("Отмеченные шаги, документы и сроки сохранятся и будут доступны на всех устройствах.")}</p>
          </div>
          <Link href={`${href("/login")}?mode=signup&next=${encodeURIComponent(pathname)}`}
            className="inline-flex h-11 shrink-0 items-center rounded-xl bg-brand px-3.5 text-[14px] font-semibold text-white transition hover:opacity-90 md:px-4">
            {t("Создать аккаунт")}
          </Link>
          <button type="button" onClick={dismiss} aria-label={t("Закрыть")} className="grid size-11 shrink-0 place-items-center rounded-full text-slate hover:bg-black/[0.05] dark:hover:bg-white/[0.08]">
            <X size={18} aria-hidden />
          </button>
        </div>
      </div>
    </>
  );
}
