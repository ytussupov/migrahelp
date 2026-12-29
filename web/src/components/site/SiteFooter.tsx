"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { AppLinks } from "@/components/account/links";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useI18n } from "@/i18n/client";
import { CITIES, CITY_IDS } from "@/lib/cities";
import { APP_STORE_URL, COUNTRY_INFO } from "@/lib/site";
import { Logo } from "./SiteHeader";

const PRODUCT = [
  { path: "/services", label: "Сервисы" },
  { path: "/chat", label: "MigraAI" },
  { path: "/documents", label: "Документы" },
  { path: "/calendar", label: "Календарь легализации" },
  { path: "/map", label: "Карта мест и услуг" },
  { path: "/phrasebook", label: "Разговорник" },
  { path: "/tools/salary", label: "Калькулятор зарплаты" },
  { path: "/tools/check", label: "AI-проверка документа" },
  { path: "/status", label: "Мой статус" },
  { path: "/community", label: "Сообщество" },
  { path: "/news", label: "Новости законов" },
  { path: "/premium", label: "Premium" },
];

export function SiteFooter() {
  const { t, href } = useI18n();
  const heading = "mb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-slate";
  const item = "inline-flex min-h-11 items-center text-[15px] text-ink/80 transition-colors hover:text-brand md:min-h-0 md:text-[14px]";
  return (
    <footer className="mt-16 border-t border-line bg-surface md:bg-card">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 md:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div className="col-span-2 space-y-4 lg:col-span-1">
          <Logo />
          <p className="max-w-sm text-[14px] leading-relaxed text-slate">{t("Пошаговый план легализации, сейф документов, MigraAI и карта нужных мест для переезда в Казахстан, Францию, Великобританию и США.")}</p>
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-black px-4 text-white transition hover:opacity-85 dark:bg-white dark:text-black">
            <svg width="16" height="16" viewBox="0 0 384 512" fill="currentColor" aria-hidden><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" /></svg>
            <span className="text-[14px] font-semibold">{t("Скачать в App Store")}</span>
          </a>
        </div>

        <nav aria-label={t("Продукт")}>
          <p className={heading}>{t("Продукт")}</p>
          <ul className="md:space-y-2.5">
            {PRODUCT.map(({ path, label }) => <li key={path}><Link href={href(path)} className={item}>{t(label)}</Link></li>)}
          </ul>
        </nav>

        <nav aria-label={t("Страны")}>
          <p className={heading}>{t("Страны")}</p>
          <ul className="md:space-y-2.5">
            {CITY_IDS.map((city) => (
              <li key={city}>
                <Link href={href(`/services/${city}`)} className={item}>
                  <span aria-hidden className="mr-1.5">{COUNTRY_INFO[CITIES[city].country]?.flag}</span>{t(CITIES[city].title)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t("Правовая информация")} className="col-span-2 md:col-span-1">
          <p className={heading}>{t("Правовая информация")}</p>
          <ul className="md:space-y-2.5">
            <li><Link href={href("/about")} className={item}>{t("О MigraHelp")}</Link></li>
            <li><Link href={href("/business")} className={item}>{t("Для бизнеса")}</Link></li>
            <li><Link href={href("/invite")} className={item}>{t("Пригласить друга")}</Link></li>
            <li><Link href={href("/support")} className={item}>{t("Поддержка")}</Link></li>
            <li><Link href={href("/privacy")} className={item}>{t("Конфиденциальность")}</Link></li>
            <li>
              <a href={AppLinks.termsURL} target="_blank" rel="noopener noreferrer" className={`${item} inline-flex items-center gap-1`}>
                {t("Условия использования")}<ArrowUpRight size={13} aria-hidden />
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[13px] text-slate md:flex-row md:items-center md:justify-between md:px-6 lg:px-8">
          <div className="space-y-1">
            <p suppressHydrationWarning>© {new Date().getFullYear()} MigraHelp</p>
            <p className="max-w-2xl text-[12px]">{t("Справочная информация, а не юридическая консультация. Проверяйте требования на официальных сайтах.")}</p>
          </div>
          <LanguageSwitcher />
        </div>
      </div>
    </footer>
  );
}
