"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, WifiOff } from "lucide-react";
import { localizedOffer, type PartnerOffer } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { PROFILE_LANG } from "@/i18n/config";
import { usePremiumAccess } from "@/lib/premium";
import { supabase } from "@/lib/supabase";

/** Loading / error placeholder for remote reference lists (LoadStateView). */
export function LoadState({ isLoading, error, retry }: { isLoading: boolean; error: string | null; retry: () => void }) {
  const { t } = useI18n();
  if (isLoading) return <div className="grid place-items-center p-7" role="status" aria-live="polite"><LoaderCircle className="animate-spin text-slate" /></div>;
  if (!error) return null;
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-[18px] bg-card p-6 text-center">
      <WifiOff size={26} className="text-slate" aria-hidden />
      <p className="text-[13px] text-slate">{t("Не удалось загрузить данные. Проверьте интернет.")}</p>
      <button type="button" onClick={retry} className="text-sm font-semibold text-brand">{t("Повторить")}</button>
    </div>
  );
}

/** Partner offers for a module. Always labelled as partner content; hidden when there are none. */
export function PartnerOffers({ module, tint }: { module: string; tint: string }) {
  const { t, lang } = useI18n();
  const language = PROFILE_LANG[lang];
  const [offers, setOffers] = useState<PartnerOffer[]>([]);

  useEffect(() => {
    let active = true;
    supabase().from("partner_offers").select("id,module,partner_name,title,description,url")
      .in("module", [module, "general"]).order("position", { ascending: true }).limit(5)
      .then(({ data }) => { if (active && data) setOffers(data as PartnerOffer[]); });
    return () => { active = false; };
  }, [module]);

  if (!offers.length) return null;
  const open = (offer: PartnerOffer) => {
    if (!offer.url.startsWith("https://")) return;
    // Anonymous click count for partner reporting (no user or device identifiers).
    void supabase().from("partner_offer_clicks").insert({ offer_id: offer.id }).then(() => undefined); // builders run only when then-ed
    window.open(offer.url, "_blank", "noopener,noreferrer");
  };
  return (
    <section className="space-y-2.5" aria-label={t("Предложения партнёров")}>
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">{t("Предложения партнёров")}</h2>
        <span className="rounded-full bg-slate/10 px-2 py-0.5 text-[10px] font-bold text-slate">{t("Реклама")}</span>
      </div>
      <div className="grid gap-2.5 md:grid-cols-2">
        {offers.map((offer) => {
          const description = localizedOffer(offer.description, language);
          return (
            <button key={offer.id} type="button" onClick={() => open(offer)} className="rounded-2xl bg-card p-3.5 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
              <p className="text-[11px] font-semibold" style={{ color: tint }}>{offer.partner_name}</p>
              <p className="text-sm font-semibold">{localizedOffer(offer.title, language)}</p>
              {description && <p className="text-xs text-slate">{description}</p>}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-slate">{t("MigraHelp может получать вознаграждение от партнёров. Условия услуг определяет партнёр.")}</p>
    </section>
  );
}

/**
 * Same rule as iOS PremiumAccess, extended to website purchases: a feature is locked only when Premium can actually
 * be bought (app-config `features.web_purchases || features.app_store_purchases`) and the account has no active
 * premium subscription. Shared with the tools gate `usePremiumLock` through `usePremiumAccess`.
 */
export function usePremiumGate() {
  const { canPurchase, isPremium, isLocked } = usePremiumAccess();
  return { canPurchase, isPremium, isLocked };
}
