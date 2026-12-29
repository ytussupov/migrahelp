"use client";

import { Check, Copy, Gift, Loader2, Send, Share2, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@vercel/analytics";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { fetchMyReferralCode, fetchReferralStats, referralLink } from "@/lib/growth";

type Loaded = { userID: string; code: string; invited: number; daysEarned: number; maxDays: number };

/** "Invite a friend — a week of Premium": personal code, link, sharing and the referrer's rewards. */
export function ReferralCard() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const userID = user?.id ?? null;
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!userID) return;
    let cancelled = false;
    Promise.all([fetchMyReferralCode(), fetchReferralStats()])
      .then(([code, stats]) => { if (!cancelled) { setData({ userID, code, ...stats }); setFailed(null); } })
      .catch(() => { if (!cancelled) setFailed(userID); });
    return () => { cancelled = true; };
  }, [userID]);

  if (!ready) return <div className="h-48 animate-pulse rounded-[22px] bg-card" aria-hidden />;

  if (!user) {
    return (
      <div className="space-y-3 rounded-[22px] bg-card p-5 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Gift size={26} /></span>
        <p className="text-lg font-bold">{t("Пригласи друга — неделя Premium")}</p>
        <p className="text-[14px] text-slate">{t("Войдите, чтобы получить личную ссылку-приглашение. Когда друг зарегистрируется по ней, вы оба получите 7 дней Premium.")}</p>
        <Link href={`${href("/login")}?mode=signup&next=${encodeURIComponent(href("/invite"))}`}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white hover:opacity-90">
          <UserPlus size={17} />{t("Войти и пригласить")}
        </Link>
      </div>
    );
  }

  const current = data?.userID === userID ? data : null;
  if (!current) {
    return failed === userID
      ? <p role="alert" className="rounded-2xl bg-card p-4 text-center text-[14px] text-slate">{t("Не удалось загрузить приглашение. Проверьте интернет и обновите страницу.")}</p>
      : <div className="grid h-48 place-items-center rounded-[22px] bg-card"><Loader2 className="animate-spin text-brand" aria-label={t("Загрузка…")} /></div>;
  }

  const link = referralLink(current.code);
  const message = t("Я переезжаю с MigraHelp — там план, документы и ИИ-помощник. По моей ссылке ты получишь неделю Premium бесплатно:");
  const shareURL = (channel: string) => `${link}?utm_source=${channel}&utm_medium=referral`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      track("referral_share", { channel: "copy" });
    } catch { /* clipboard blocked: the link stays selectable */ }
  }

  async function share() {
    if (!navigator.share) { await copy(); return; }
    try {
      await navigator.share({ title: "MigraHelp", text: message, url: shareURL("share") });
      track("referral_share", { channel: "native" });
    } catch { /* cancelled */ }
  }

  const pill = "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-semibold transition hover:opacity-90";
  const telegram = `https://t.me/share/url?url=${encodeURIComponent(shareURL("telegram"))}&text=${encodeURIComponent(message)}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${message} ${shareURL("whatsapp")}`)}`;
  const capped = current.daysEarned >= current.maxDays;

  return (
    <div className="space-y-4 rounded-[22px] bg-card p-4 md:p-5">
      <div className="space-y-1">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">{t("Ваш код приглашения")}</p>
        <p className="font-mono text-[28px] font-bold tracking-[0.18em] text-brand">{current.code}</p>
      </div>

      <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-canvas p-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate text-[14px] select-all">{link}</span>
        <button type="button" onClick={copy} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white">
          {copied ? <Check size={15} /> : <Copy size={15} />}{t(copied ? "Скопировано" : "Копировать")}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className={`${pill} bg-brand-soft text-brand`}><Share2 size={16} />{t("Поделиться")}</button>
        <a href={telegram} target="_blank" rel="noopener noreferrer" onClick={() => track("referral_share", { channel: "telegram" })}
          className={`${pill} bg-[#229ED9]/12 text-[#229ED9]`}><Send size={16} />Telegram</a>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => track("referral_share", { channel: "whatsapp" })}
          className={`${pill} bg-[#25D366]/12 text-[#1DA851]`}><Share2 size={16} />WhatsApp</a>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Stat icon={Users} value={current.invited} label={t("Друзей приглашено")} />
        <Stat icon={Gift} value={current.daysEarned} label={t("Дней Premium получено")} />
      </div>
      {capped && <p className="text-[12px] text-slate">{t("Вы получили максимум бонусов за приглашения — 52 недели. Спасибо, что рассказываете о MigraHelp!")}</p>}
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: typeof Users; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-canvas p-3.5">
      <Icon size={16} className="text-brand" aria-hidden />
      <p className="mt-1.5 text-[24px] font-bold leading-none">{value}</p>
      <p className="mt-1 text-[12px] text-slate">{label}</p>
    </div>
  );
}
