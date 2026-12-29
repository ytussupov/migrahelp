import type { Lang } from "./config";

export type Messages = Record<string, string>;

/**
 * Keys are the Russian source strings (shared with the iOS app). Placeholders follow the iOS
 * format: %@ for text, %lld / %d for integers, %lf for decimals — replaced in order.
 */
export function format(messages: Messages, key: string, ...args: (string | number)[]): string {
  const template = messages[key] ?? key;
  let index = 0;
  return template.replace(/%(?:lld|ld|d|@|lf|\.\d+f|f)/g, () => String(args[index++] ?? ""));
}

const loaders: Record<Lang, () => Promise<Messages>> = {
  ru: () => import("./messages/ru.json").then((m) => m.default as Messages),
  en: () => import("./messages/en.json").then((m) => m.default as Messages),
  kk: () => import("./messages/kk.json").then((m) => m.default as Messages),
  tr: () => import("./messages/tr.json").then((m) => m.default as Messages),
  zh: () => import("./messages/zh.json").then((m) => m.default as Messages),
  hi: () => import("./messages/hi.json").then((m) => m.default as Messages),
};

export function loadMessages(lang: Lang): Promise<Messages> {
  return loaders[lang]();
}

/** Server-side translator for pages and metadata. */
export async function getT(lang: Lang) {
  const messages = await loadMessages(lang);
  return (key: string, ...args: (string | number)[]) => format(messages, key, ...args);
}
