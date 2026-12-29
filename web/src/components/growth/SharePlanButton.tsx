"use client";

import { Check, Loader2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { track } from "@vercel/analytics";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { fetchMyReferralCode } from "@/lib/growth";

/**
 * "Share my plan": "My relocation plan: X of Y steps done — <guide url>?ref=<code>" via the Web Share API, with a
 * clipboard fallback. Signed-in users' links carry their invite code (redeemed when a friend signs up).
 */
export function SharePlanButton({ done, total }: { done: number; total: number }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const userID = user?.id ?? null;
  const [state, setState] = useState<"idle" | "busy" | "copied">("idle");
  const [code, setCode] = useState<{ userID: string; code: string } | null>(null);

  // Fetched ahead of the click: Safari only opens the share sheet directly inside the user gesture.
  useEffect(() => {
    if (!userID) return;
    let cancelled = false;
    fetchMyReferralCode().then((value) => { if (!cancelled) setCode({ userID, code: value }); }).catch(() => { /* share without a code */ });
    return () => { cancelled = true; };
  }, [userID]);

  async function share() {
    setState("busy");
    const url = new URL(window.location.origin + window.location.pathname);
    if (code && code.userID === userID) url.searchParams.set("ref", code.code);
    const text = t("Мой план переезда: %lld из %lld шагов готово", done, total);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "MigraHelp", text, url: url.toString() });
        track("plan_shared", { channel: "native" });
        setState("idle");
        return;
      }
      await navigator.clipboard.writeText(`${text} — ${url.toString()}`);
      track("plan_shared", { channel: "copy" });
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("idle"); // share sheet cancelled or clipboard blocked
    }
  }

  return (
    <button type="button" onClick={share} disabled={state === "busy"}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand-soft px-3.5 text-[13px] font-semibold text-brand transition hover:opacity-90 disabled:opacity-60">
      {state === "busy" ? <Loader2 size={14} className="animate-spin" /> : state === "copied" ? <Check size={14} /> : <Share2 size={14} />}
      {t(state === "copied" ? "Ссылка скопирована" : "Поделиться планом")}
    </button>
  );
}
