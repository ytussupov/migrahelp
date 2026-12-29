"use client";

/** One-shot message shown by the profile page after a redirect (iOS `authNotice`). Value is a translation key. */
const KEY = "migrahelp.web.notice";

export function postNotice(message: string) {
  try { sessionStorage.setItem(KEY, message); } catch { /* ignore */ }
}

export function takeNotice(): string | null {
  try {
    const value = sessionStorage.getItem(KEY);
    if (value) sessionStorage.removeItem(KEY);
    return value;
  } catch { return null; }
}
