"use client";

import { createContext, use, useCallback, useContext } from "react";
import { HTML_LANG, LANGS, type Lang } from "./config";
import { format, loadMessages, type Messages } from "./translate";

const I18nContext = createContext<{ lang: Lang; messages: Messages }>({ lang: "ru", messages: {} });

/**
 * The client dictionary is not passed through RSC props (that inlined ~3300 strings into every HTML document).
 * Instead it is a lazily imported, content-hashed JS chunk per language: the browser caches it across pages and
 * visits, and during SSR the same import resolves on the server, so the HTML is still fully translated.
 */
const cache = new Map<Lang, Promise<Messages>>();

function messagesFor(lang: Lang): Promise<Messages> {
  let promise = cache.get(lang);
  if (!promise) {
    promise = loadMessages(lang).catch(() => {
      cache.delete(lang); // chunk failed to load (offline): fall back to the Russian keys, retry next time
      return {} as Messages;
    });
    cache.set(lang, promise);
  }
  return promise;
}

// Start downloading the dictionary as soon as this module runs in the browser, in parallel with hydration code.
if (typeof document !== "undefined") {
  const htmlLang = document.documentElement.lang;
  const lang = LANGS.find((code) => HTML_LANG[code] === htmlLang);
  if (lang) void messagesFor(lang);
}

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const messages = use(messagesFor(lang));
  return <I18nContext.Provider value={{ lang, messages }}>{children}</I18nContext.Provider>;
}

/** Client translator: `t("Русский ключ", ...args)`; `href("/services")` adds the language prefix. */
export function useI18n() {
  const { lang, messages } = useContext(I18nContext);
  const t = useCallback((key: string, ...args: (string | number)[]) => format(messages, key, ...args), [messages]);
  const href = useCallback((path: string) => `/${lang}${path === "/" ? "" : path}`, [lang]);
  return { lang, t, href };
}
