import { ShieldCheck } from "lucide-react";
import type { Translate } from "@/components/services/parts";
import { HTML_LANG, type Lang } from "@/i18n/config";
import { CONTENT_VERIFIED_AT, formatVerifiedAt } from "@/lib/company";

const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
};

/**
 * «Проверено: <месяц год> · Источники: egov.kz, vmp.gov.kz» — the date the content was last fact-checked and the
 * official sites it was checked against (taken from the guide's own links; works in server and client components).
 */
export function VerifiedLine({ lang, t, verifiedAt = CONTENT_VERIFIED_AT, sources }: {
  lang: Lang; t: Translate; verifiedAt?: string; sources: { title: string; url: string }[];
}) {
  const seen = new Set<string>();
  const hosts = sources.flatMap((source) => {
    const host = hostOf(source.url);
    if (!host || seen.has(host)) return [];
    seen.add(host);
    return [{ host, url: source.url, title: source.title }];
  });
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-emerald/10 px-3.5 py-2.5 text-[12px] text-ink/90 md:text-[13px]">
      <ShieldCheck size={15} className="shrink-0 text-emerald" aria-hidden />
      <span className="font-semibold">{t("Проверено: %@", formatVerifiedAt(verifiedAt, HTML_LANG[lang]))}</span>
      {hosts.length > 0 && (
        <span className="min-w-0 break-words text-slate">
          · {t("Официальные источники")}:{" "}
          {hosts.map((item, index) => (
            <span key={item.host}>
              {index > 0 && ", "}
              <a href={item.url} target="_blank" rel="noopener noreferrer" title={t(item.title)} className="font-medium text-brand hover:underline">{item.host}</a>
            </span>
          ))}
        </span>
      )}
    </p>
  );
}
