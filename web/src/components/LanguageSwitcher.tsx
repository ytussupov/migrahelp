"use client";

import { Globe } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { LANG_NAMES, LANGS, PROFILE_LANG, type Lang } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";

/** Switches the URL language prefix, remembers it in a cookie and saves it to the profile when signed in. */
export function useChangeLanguage() {
  const { lang } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  return useCallback(async (next: Lang) => {
    if (next === lang) return;
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    // Keep the query (map city/search, login `next`, …) when switching language.
    router.push(pathname.replace(new RegExp(`^/${lang}`), `/${next}`) + window.location.search);
    try {
      const { data } = await supabase().auth.getSession();
      if (data.session) await supabase().from("profiles").update({ preferred_language: PROFILE_LANG[next] }).eq("id", data.session.user.id);
    } catch { /* offline: the cookie and URL already carry the choice */ }
  }, [lang, pathname, router]);
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, t } = useI18n();
  const change = useChangeLanguage();

  return (
    <label className={`flex items-center gap-2 rounded-xl bg-card text-sm ${compact ? "h-9 px-2" : "min-h-11 border border-line px-3"}`}>
      <Globe size={16} className="shrink-0 text-brand" aria-hidden />
      <span className="sr-only">{t("Язык интерфейса")}</span>
      <select value={lang} onChange={(event) => void change(event.target.value as Lang)} className="min-h-9 bg-transparent font-medium outline-none">
        {LANGS.map((code) => <option key={code} value={code}>{LANG_NAMES[code]}</option>)}
      </select>
    </label>
  );
}

/** Compact grid of language buttons (mobile menu). */
export function LanguagePills() {
  const { lang, t } = useI18n();
  const change = useChangeLanguage();
  return (
    <div role="group" aria-label={t("Язык интерфейса")} className="grid grid-cols-3 gap-2">
      {LANGS.map((code) => (
        <button key={code} type="button" lang={code} aria-pressed={code === lang} onClick={() => void change(code)}
          className={`h-11 truncate rounded-xl border px-2 text-[14px] font-semibold transition-colors ${code === lang ? "border-ink bg-ink text-surface" : "border-line text-ink/80"}`}>
          {LANG_NAMES[code]}
        </button>
      ))}
    </div>
  );
}
