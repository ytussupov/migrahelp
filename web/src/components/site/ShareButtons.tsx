"use client";

import { Check, Link2, Send, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { SITE_URL } from "@/lib/site";

/** Share the current page: native share sheet (where supported), copy link, WhatsApp and Telegram. */
export function ShareButtons({ title, path }: { title: string; path: string }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(`${SITE_URL}${path}`);
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
    setCanShare(typeof navigator.share === "function");
  }, [path]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    try { await navigator.share({ title, url }); } catch { /* cancelled */ }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt(t("Скопировать ссылку"), url); }
  }

  const button = "inline-flex h-11 items-center md:h-9 gap-1.5 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-ink/85 transition-colors hover:border-brand/40 hover:text-brand";
  const text = encodeURIComponent(`${title} — MigraHelp`);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-[13px] font-semibold text-slate">{t("Поделиться")}:</span>
      {canShare && <button type="button" onClick={() => void share()} className={button}><Share2 size={14} aria-hidden />{t("Поделиться")}</button>}
      <button type="button" onClick={() => void copy()} className={button} aria-live="polite">
        {copied ? <Check size={14} className="text-emerald" aria-hidden /> : <Link2 size={14} aria-hidden />}
        {t(copied ? "Ссылка скопирована" : "Скопировать ссылку")}
      </button>
      <a href={`https://wa.me/?text=${text}%20${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" className={button}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366" aria-hidden><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.94.95-3.47-.23-.36a9.42 9.42 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.9.99 6.68 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44zm8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.68-1.49a11.33 11.33 0 0 0 5.78 1.47h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.04-1.18-5.89-3.32-8.04z" /></svg>
        WhatsApp
      </a>
      <a href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${text}`} target="_blank" rel="noopener noreferrer" className={button}>
        <Send size={14} className="text-[#229ED9]" aria-hidden />Telegram
      </a>
    </div>
  );
}
