"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { PROFILE_LANG } from "@/i18n/config";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";
import { AffiliateLinks } from "./AffiliateLinks";

type Localized = Record<string, string>;
type Offer = { id: string; partner_name: string; title: Localized; description: Localized; url: string };

const headers = { apikey: SUPABASE_ANON_KEY, Accept: "application/json" };
/** Adds utm_source=migrahelp unless the partner URL already carries its own utm_source. */
const withUTM = (url: string) => { try { const target = new URL(url); if (!target.searchParams.has("utm_source")) target.searchParams.set("utm_source", "migrahelp"); return target.toString(); } catch { return url; } };
const pick = (value: Localized | null | undefined, code: string) => value?.[code] ?? value?.en ?? value?.ru ?? Object.values(value ?? {})[0] ?? "";

/** iOS PartnerOffersSection: partner offers for a module, always labelled as advertising; hidden when empty. */
export function PartnerOffers({ module, tint }: { module: string; tint: string }) {
  const { t, lang } = useI18n();
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => {
    let active = true;
    const modules = module === "general" ? "general" : `${module},general`;
    fetch(`${SUPABASE_URL}/rest/v1/partner_offers?select=id,module,partner_name,title,description,url&module=in.(${modules})&order=position.asc&limit=5`, { headers })
      .then((response) => (response.ok ? response.json() : []))
      .then((rows: Offer[]) => { if (active) setOffers(rows.filter((offer) => offer.url.startsWith("https://"))); })
      .catch(() => {});
    return () => { active = false; };
  }, [module]);
  // Without database offers, still show useful services from the affiliate catalog (data/affiliates.ts).
  if (!offers.length) return <AffiliateLinks module={module} tint={tint} title="Полезные сервисы" />;

  const code = PROFILE_LANG[lang];
  const logClick = (id: string) => {
    // Anonymous click count (no user or device identifiers), like iOS.
    void fetch(`${SUPABASE_URL}/rest/v1/partner_offer_clicks`, {
      method: "POST", keepalive: true,
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ offer_id: id }),
    }).catch(() => {});
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">{t("Предложения партнёров")}</h2>
        <span className="rounded-full bg-slate/12 px-2 py-0.5 text-[10px] font-bold text-slate">{t("Реклама")}</span>
      </div>
      {offers.map((offer) => {
        const description = pick(offer.description, code);
        return (
          <a key={offer.id} href={withUTM(offer.url)} target="_blank" rel="sponsored noopener noreferrer" onClick={() => logClick(offer.id)}
            className="block rounded-2xl bg-card p-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
            <span className="block text-[11px] font-semibold" style={{ color: tint }}>{offer.partner_name}</span>
            <span className="block text-sm font-semibold">{pick(offer.title, code)}</span>
            {description && <span className="block text-xs text-slate">{description}</span>}
          </a>
        );
      })}
      <AffiliateLinks module={module} tint={tint} />
      <p className="text-[10px] text-slate">{t("MigraHelp может получать вознаграждение от партнёров. Условия услуг определяет партнёр.")}</p>
    </section>
  );
}
