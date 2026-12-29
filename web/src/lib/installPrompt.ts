"use client";

import { useEffect, useState } from "react";

/** Chromium's `beforeinstallprompt` event (not in the TS DOM typings). */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();
const notify = () => listeners.forEach((listener) => listener(!!deferred));

// The event can fire before React mounts, so capture it as soon as this module loads in the browser.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // show our own button instead of the mini-infobar
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => { deferred = null; notify(); });
}

/** `available` is true only on browsers that support installing the site (Chrome, Edge, Android) and haven't yet. */
export function useInstallPrompt() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    setAvailable(!!deferred);
    listeners.add(setAvailable);
    return () => { listeners.delete(setAvailable); };
  }, []);
  async function install() {
    const event = deferred;
    if (!event) return;
    deferred = null;
    notify();
    await event.prompt();
    await event.userChoice.catch(() => undefined);
  }
  return { available, install };
}
