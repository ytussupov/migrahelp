"use client";

import { supabase } from "@/lib/supabase";

// Browser Web Push subscription shared by every notification surface (deadline reminders, business HR alerts,
// owner alerts). One subscription per device, stored in public.push_subscriptions via register_push_subscription;
// the Edge Functions (send-reminders, org-reminders, admin-alerts) decide who gets what.

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

export function urlBase64ToUint8Array(value: string) {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/** iPhone/iPad Safari tab: Web Push works only after "Add to Home Screen" (iOS 16.4+). */
export function isIOSBrowserTab() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export async function detectPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return isIOSBrowserTab() ? "needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return subscription ? "on" : "off";
}

export type SubscribeResult = "on" | "denied" | "off" | "not-configured";

/** Asks for permission, subscribes this device and stores the subscription for the signed-in user. Throws on failure. */
export async function subscribePush(): Promise<SubscribeResult> {
  if (!VAPID_PUBLIC_KEY) return "not-configured";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
  const keys = subscription.toJSON().keys ?? {};
  const { error } = await supabase().rpc("register_push_subscription", {
    p_endpoint: subscription.endpoint, p_p256dh: keys.p256dh ?? "", p_auth: keys.auth ?? "", p_user_agent: navigator.userAgent.slice(0, 300),
  });
  if (error) throw error;
  return "on";
}

/** Removes this device's subscription (server row first, then the browser subscription). */
export async function unsubscribePush(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await supabase().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  await subscription.unsubscribe();
}
