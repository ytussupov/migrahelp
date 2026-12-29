"use client";

import { track } from "@vercel/analytics";
import { Bell, BellOff, Loader2, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { detectPushState, subscribePush, unsubscribePush, type PushState } from "@/lib/webPush";

/**
 * "Turn on browser notifications" for this device. The subscription is per device and per account
 * (public.push_subscriptions); which alerts arrive is decided server-side by the caller's context.
 */
export function BrowserPushCard({ description, source }: { description: string; source: string }) {
  const { t } = useI18n();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "red" | "amber"; text: string } | null>(null);

  useEffect(() => {
    void detectPushState().then(setState).catch(() => setState("unsupported"));
  }, []);

  const enable = async () => {
    setBusy(true); setMessage(null);
    try {
      const result = await subscribePush();
      if (result === "not-configured") setMessage({ tone: "amber", text: "Push-уведомления пока не настроены на сайте." });
      else setState(result);
      if (result === "on") track("push_enabled", { source });
    } catch {
      setMessage({ tone: "red", text: "Не удалось включить push-уведомления. Проверьте разрешения браузера и попробуйте ещё раз." });
    } finally { setBusy(false); }
  };

  const disable = async () => {
    setBusy(true); setMessage(null);
    try { await unsubscribePush(); setState("off"); } catch { setState(await detectPushState().catch(() => "off" as const)); } finally { setBusy(false); }
  };

  const status = state === "on" ? t("Включены на этом устройстве.")
    : state === "denied" ? t("Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и обновите страницу.")
    : state === "needs-install" ? t("На iPhone добавьте сайт на экран «Домой» (Поделиться → На экран «Домой»), откройте его оттуда и включите уведомления.")
    : state === "unsupported" ? t("Этот браузер не поддерживает push-уведомления.")
    : t(description);

  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Smartphone size={20} className="mt-0.5 shrink-0 text-brand" />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">{t("Включить уведомления в браузере")}</p>
            <p className="text-[13px] text-slate">{state === null ? "…" : status}</p>
          </div>
        </div>
        {state === "on" ? (
          <button type="button" disabled={busy} onClick={() => void disable()}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-red-600 disabled:opacity-40">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <BellOff size={15} />}{t("Выключить")}
          </button>
        ) : state === "off" ? (
          <button type="button" disabled={busy} onClick={() => void enable()}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand px-3.5 text-[13px] font-semibold text-white disabled:opacity-40">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Bell size={15} />}{t("Включить")}
          </button>
        ) : null}
      </div>
      {message && <p className={`text-[13px] ${message.tone === "red" ? "text-red-600" : "text-amber"}`}>{t(message.text)}</p>}
    </Card>
  );
}
