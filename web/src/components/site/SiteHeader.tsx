"use client";

import { Activity, ArrowRight, BellRing, Briefcase, ChevronDown, Crown, Download, FileSearch, Gift, LayoutGrid, Map, MessagesSquare, Newspaper, Sparkles, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LanguagePills, LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES, CITY_IDS } from "@/lib/cities";
import { useInstallPrompt } from "@/lib/installPrompt";
import { COUNTRY_INFO } from "@/lib/site";

export const NAV = [
  { path: "/services", label: "Сервисы", icon: LayoutGrid },
  { path: "/chat", label: "MigraAI", icon: Sparkles },
  { path: "/map", label: "Карта", icon: Map },
  { path: "/premium", label: "Premium", icon: Crown },
] as const;

/** Secondary pages: the desktop "Ещё" dropdown and the small links block in the phone menu. */
export const EXTRA_NAV = [
  { path: "/status", label: "Мой статус", icon: Activity },
  { path: "/tools/check", label: "AI-проверка документа", icon: FileSearch },
  { path: "/community", label: "Сообщество", icon: MessagesSquare },
  { path: "/news", label: "Новости законов", icon: Newspaper },
  { path: "/reminders", label: "Напоминания о сроках", icon: BellRing },
  { path: "/invite", label: "Пригласить друга", icon: Gift },
  { path: "/business", label: "Для бизнеса", icon: Briefcase },
] as const;

/** App icon + wordmark, linking home. */
export function Logo({ className = "", priority = false, onClick }: { className?: string; priority?: boolean; onClick?: () => void }) {
  const { href } = useI18n();
  return (
    <Link href={href("/")} onClick={onClick} className={`flex min-h-11 shrink-0 items-center gap-2.5 font-bold tracking-tight ${className}`} aria-label="MigraHelp">
      <Image src="/icon-192.png" alt="MigraHelp" width={32} height={32} priority={priority}
        className="size-8 rounded-xl shadow-[0_3px_8px_rgba(88,86,214,0.3)]" />
      <span className="text-[17px]">MigraHelp</span>
    </Link>
  );
}

function useCurrentPath() {
  const { lang } = useI18n();
  const pathname = usePathname();
  const current = pathname.replace(new RegExp(`^/${lang}`), "") || "/";
  const isActive = (path: string) => (path === "/" ? current === "/" : current === path || current.startsWith(`${path}/`));
  return { current, isActive, pathname };
}

/** Browser-style top bar: logo, main navigation, destinations menu, language and account. */
export function SiteHeader() {
  const { t, href } = useI18n();
  const { isActive, pathname } = useCurrentPath();
  const [drawer, setDrawer] = useState(false);
  const [countries, setCountries] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeDrawer = useCallback(() => setDrawer(false), []);
  const countriesActive = isActive("/city") || CITY_IDS.some((city) => isActive(`/services/${city}`)) || isActive("/almaty");

  // Close menus on navigation.
  useEffect(() => { setDrawer(false); setCountries(false); setMore(false); }, [pathname]);

  useEffect(() => {
    if (!countries && !more) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setCountries(false);
      if (!moreRef.current?.contains(event.target as Node)) setMore(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setCountries(false); setMore(false); } };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [countries, more]);

  const link = (active: boolean) =>
    `inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium transition-colors ${active ? "bg-brand-soft text-brand" : "text-ink/80 hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.07]"}`;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl supports-[backdrop-filter]:bg-surface/70 md:bg-card/85 md:supports-[backdrop-filter]:bg-card/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:h-16 md:px-6 lg:px-8">
        <Logo priority />

        <nav aria-label={t("Главное меню")} className="ml-4 hidden items-center gap-0.5 md:flex">
          <Link href={href("/services")} className={link(isActive("/services") && !countriesActive)}>{t("Сервисы")}</Link>
          <div className="relative" ref={menuRef}>
            <button type="button" aria-expanded={countries} aria-haspopup="true" onClick={() => setCountries((value) => !value)} className={link(countriesActive || countries)}>
              {t("Страны")}<ChevronDown size={15} className={`transition-transform ${countries ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {countries && (
              <div className="absolute left-0 top-full mt-2 w-[min(560px,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-2 shadow-[0_18px_50px_rgba(0,0,0,0.14)]">
                <ul className="grid gap-1 sm:grid-cols-2">
                  {CITY_IDS.map((city) => {
                    const info = COUNTRY_INFO[CITIES[city].country];
                    return (
                      <li key={city}>
                        <Link href={href(`/services/${city}`)}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${isActive(`/services/${city}`) ? "bg-brand-soft" : ""}`}>
                          <span className="text-2xl leading-none" aria-hidden>{info?.flag}</span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold">{t(CITIES[city].title)}</span>
                            <span className="block text-[12px] text-slate">{t(info?.name ?? "")}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
          {NAV.slice(1).map(({ path, label }) => (
            <Link key={path} href={href(path)} className={link(isActive(path))}>{t(label)}</Link>
          ))}
          <div className="relative" ref={moreRef}>
            <button type="button" aria-expanded={more} aria-haspopup="true" onClick={() => setMore((value) => !value)}
              className={link(more || EXTRA_NAV.some(({ path }) => isActive(path)))}>
              {t("Ещё")}<ChevronDown size={15} className={`transition-transform ${more ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {more && (
              <ul className="absolute right-0 top-full mt-2 w-72 rounded-2xl border border-line bg-card p-2 shadow-[0_18px_50px_rgba(0,0,0,0.14)]">
                {EXTRA_NAV.map(({ path, label, icon: Icon }) => (
                  <li key={path}>
                    <Link href={href(path)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${isActive(path) ? "bg-brand-soft text-brand" : ""}`}>
                      <Icon size={17} className="shrink-0 text-brand" aria-hidden />{t(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <InstallButton className="hidden lg:inline-flex" />
          <div className="hidden md:block"><LanguageSwitcher compact /></div>
          <div className="hidden md:flex"><AccountButtons /></div>
          {/* Two-line menu button (phones). The menu itself is portalled to <body>: the header's backdrop-filter
              would otherwise become the containing block of the fixed overlay and clip it to the header height. */}
          <button ref={triggerRef} type="button" onClick={() => setDrawer(true)} aria-label={t("Открыть меню")} aria-expanded={drawer}
            aria-controls="mobile-menu" aria-haspopup="dialog" className="-mr-2 grid size-11 place-items-center rounded-xl text-ink md:hidden">
            <span aria-hidden className="flex w-[22px] flex-col gap-[7px]">
              <span className="h-[2px] rounded-full bg-current" />
              <span className="h-[2px] rounded-full bg-current" />
            </span>
          </button>
        </div>
      </div>
      {drawer && <MobileMenu onClose={closeDrawer} returnFocus={triggerRef} />}
    </header>
  );
}

function AccountButtons() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const { current } = useCurrentPath();
  if (ready && user) {
    const initial = (user.email ?? user.user_metadata?.name ?? "M").trim().charAt(0).toUpperCase() || "M";
    return (
      <Link href={href("/profile")} aria-label={t("Профиль")} title={user.email ?? undefined}
        className="grid size-9 place-items-center rounded-full bg-linear-to-br from-[#5856d6] to-[#5c6bf2] text-[15px] font-bold text-white ring-2 ring-transparent transition hover:ring-brand/30">
        {initial}
      </Link>
    );
  }
  const loginNext = current !== "/" && !current.startsWith("/login") ? `&next=${encodeURIComponent(href(current))}` : "";
  // Hidden before hydration for visitors with a stored session (no "Sign in" flash), see lib/sessionHint.ts.
  return (
    <div className="signed-out-only flex items-center gap-2">
      <Link href={`${href("/login")}?mode=signin${loginNext}`} className="hidden h-9 items-center rounded-lg px-3 text-[14px] font-semibold text-ink/80 hover:bg-black/[0.05] hover:text-ink sm:inline-flex dark:hover:bg-white/[0.07]">
        {t("Войти")}
      </Link>
      <Link href={`${href("/login")}?mode=signup${loginNext}`} className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[14px] font-semibold text-white shadow-[0_2px_8px_rgba(88,86,214,0.3)] transition hover:opacity-90">
        {t("Начать бесплатно")}
      </Link>
    </div>
  );
}

export function InstallButton({ className = "", full = false }: { className?: string; full?: boolean }) {
  const { t } = useI18n();
  const { available, install } = useInstallPrompt();
  if (!available) return null;
  return (
    <button type="button" onClick={() => void install()}
      className={`${full ? "flex h-11 w-full justify-center" : "h-9"} items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-semibold text-ink/80 transition-colors hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.07] ${className}`}>
      <Download size={15} aria-hidden />{t("Установить приложение")}
    </button>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Full-screen phone menu (dialog): scroll lock, Escape / link tap closes, focus is trapped and then restored. */
function MobileMenu({ onClose, returnFocus }: { onClose: () => void; returnFocus: React.RefObject<HTMLButtonElement | null> }) {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const { isActive, current } = useCurrentPath();
  const panel = useRef<HTMLDivElement>(null);
  const countriesActive = CITY_IDS.some((city) => isActive(`/services/${city}`));
  const [countries, setCountries] = useState(countriesActive);

  useEffect(() => {
    const root = document.documentElement;
    const previous = [root.style.overflow, document.body.style.overflow];
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const trigger = returnFocus.current;
    panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    // Closing the menu when the phone rotates / the window grows past the md breakpoint.
    const wide = window.matchMedia("(min-width: 768px)");
    const onWide = () => { if (wide.matches) onClose(); };
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      [root.style.overflow, document.body.style.overflow] = previous;
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      trigger?.focus();
    };
  }, [onClose, returnFocus]);

  // Any link tap closes the menu (also when it points at the current page, where the route does not change).
  const onClick = (event: React.MouseEvent) => { if ((event.target as HTMLElement).closest("a")) onClose(); };
  const loginNext = current !== "/" && !current.startsWith("/login") ? `&next=${encodeURIComponent(href(current))}` : "";
  const big = (active: boolean) =>
    `flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left text-[26px] font-semibold leading-tight tracking-tight transition-colors ${active ? "text-brand" : "text-ink"}`;

  return createPortal(
    <div id="mobile-menu" ref={panel} role="dialog" aria-modal="true" aria-label={t("Главное меню")} onClick={onClick}
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-surface pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-ink motion-safe:animate-[overlay-in_200ms_ease-out] md:hidden">
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <Logo />
        <button type="button" data-autofocus onClick={onClose} aria-label={t("Закрыть")} className="-mr-2 grid size-11 place-items-center rounded-xl">
          <X size={24} aria-hidden />
        </button>
      </div>

      <nav aria-label={t("Главное меню")} className="flex-1 px-5 pb-6 pt-4 motion-safe:animate-[overlay-item-in_320ms_ease-out]">
        <ul className="divide-y divide-line border-b border-line">
          <li><Link href={href("/services")} className={big(isActive("/services") && !countriesActive)}>{t("Сервисы")}<ArrowRight size={22} className="shrink-0 text-slate" aria-hidden /></Link></li>
          <li>
            <button type="button" aria-expanded={countries} aria-controls="mobile-menu-countries" onClick={() => setCountries((value) => !value)} className={big(countriesActive)}>
              {t("Страны")}<ChevronDown size={24} className={`shrink-0 text-slate transition-transform ${countries ? "rotate-180" : ""}`} aria-hidden />
            </button>
            <ul id="mobile-menu-countries" hidden={!countries} className="grid grid-cols-1 gap-1 pb-4 min-[380px]:grid-cols-2">
              {CITY_IDS.map((city) => (
                <li key={city}>
                  <Link href={href(`/services/${city}`)}
                    className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-[16px] font-medium ${isActive(`/services/${city}`) ? "bg-brand-soft text-brand" : "bg-card"}`}>
                    <span className="text-xl leading-none" aria-hidden>{COUNTRY_INFO[CITIES[city].country]?.flag}</span>
                    <span className="min-w-0">{t(CITIES[city].title)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
          {NAV.slice(1).map(({ path, label }) => (
            <li key={path}><Link href={href(path)} className={big(isActive(path))}>{t(label)}<ArrowRight size={22} className="shrink-0 text-slate" aria-hidden /></Link></li>
          ))}
          <li>
            {ready && user ? (
              <Link href={href("/profile")} className={big(isActive("/profile"))}>{t("Профиль")}<ArrowRight size={22} className="shrink-0 text-slate" aria-hidden /></Link>
            ) : (
              <Link href={`${href("/login")}?mode=signin${loginNext}`} className={big(false)}>{t("Войти")}<ArrowRight size={22} className="shrink-0 text-slate" aria-hidden /></Link>
            )}
          </li>
        </ul>

        <ul className="mt-6 grid grid-cols-1 gap-1 min-[380px]:grid-cols-2">
          {EXTRA_NAV.map(({ path, label, icon: Icon }) => (
            <li key={path}>
              <Link href={href(path)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-[15px] font-medium ${isActive(path) ? "bg-brand-soft text-brand" : "bg-card"}`}>
                <Icon size={17} className="shrink-0 text-brand" aria-hidden /><span className="min-w-0">{t(label)}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-8 space-y-3">
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-slate">{t("Язык интерфейса")}</p>
          <LanguagePills />
          <InstallButton full />
        </div>
      </nav>

      {!(ready && user) && (
        <div className="signed-out-only sticky bottom-0 border-t border-line bg-surface px-5 py-4">
          <Link href={`${href("/login")}?mode=signup${loginNext}`}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-ink text-[16px] font-semibold text-surface">
            {t("Начать бесплатно")}<ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      )}
    </div>,
    document.body,
  );
}
