"use client";

import { FileText, Home, LayoutGrid, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { SignupBanner } from "./site/SignupBanner";
import { SiteFooter } from "./site/SiteFooter";
import { SiteHeader } from "./site/SiteHeader";

const TABS = [
  { path: "/", label: "Главная", icon: Home },
  { path: "/services", label: "Сервисы", icon: LayoutGrid },
  { path: "/chat", label: "MigraAI", icon: Sparkles },
  { path: "/documents", label: "Документы", icon: FileText },
  { path: "/profile", label: "Профиль", icon: UserRound },
] as const;

/**
 * Website layout: sticky top header, content and footer. Signed-in visitors on phones also get the app-style
 * bottom tab bar for quick access to their personal sections.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, href, lang } = useI18n();
  const { session, ready } = useAuth();
  const pathname = usePathname();
  const current = pathname.replace(new RegExp(`^/${lang}`), "") || "/";
  const isActive = (path: string) => (path === "/" ? current === "/" : current.startsWith(path));
  const tabBar = ready && !!session;
  // App-like full-height screens: no footer under them on phones.
  const fullScreen = current === "/chat" || current.startsWith("/chat/");

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-white">
        {t("Перейти к содержимому")}
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <div className={`${fullScreen ? "hidden md:block" : ""} ${tabBar ? "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}><SiteFooter /></div>
      <SignupBanner aboveTabBar={tabBar} />

      {tabBar && (
        <nav aria-label={t("Главное меню")} className="hide-while-typing fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
          {TABS.map(({ path, label, icon: Icon }) => (
            <Link key={path} href={href(path)} aria-current={isActive(path) ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium ${isActive(path) ? "text-brand" : "text-slate"}`}>
              <Icon size={22} aria-hidden /><span className="max-w-full truncate px-1">{t(label)}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
