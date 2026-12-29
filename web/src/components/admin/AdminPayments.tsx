"use client";

import { Check, Clock, Loader2, RefreshCw, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import {
  adminDecideManualPayment, adminListManualPayments, fetchIsAdmin, type AdminManualPaymentRow, type ManualPaymentStatus,
} from "@/lib/manualPayments";
import { formatPrice } from "@/lib/premium";

const REFRESH_MS = 30_000;
const TABS: { status: ManualPaymentStatus; label: string }[] = [
  { status: "pending", label: "Ожидают" },
  { status: "confirmed", label: "Подтверждённые" },
  { status: "rejected", label: "Отклонённые" },
  { status: "expired", label: "Истёкшие" },
];

type Decision = { row: AdminManualPaymentRow; approve: boolean };

/** Owner's queue of manual Kaspi transfers: confirm (extends Premium by 30 days per month paid) or reject. */
export function AdminPayments() {
  const { t, href, lang } = useI18n();
  const { user, ready } = useAuth();
  const locale = HTML_LANG[lang];
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<ManualPaymentStatus>("pending");
  const [rows, setRows] = useState<AdminManualPaymentRow[] | null>(null);
  const [pendingCount, setPendingCount] = useState<{ total: number; claimed: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!user) { setAdmin(false); return; }
    let cancelled = false;
    fetchIsAdmin().then((value) => { if (!cancelled) setAdmin(value); });
    return () => { cancelled = true; };
  }, [user, ready]);

  const load = useCallback(async (status: ManualPaymentStatus) => {
    setLoading(true); setError(null);
    try {
      const list = await adminListManualPayments(status);
      setRows(list);
      const pending = status === "pending" ? list : await adminListManualPayments("pending");
      setPendingCount({ total: pending.length, claimed: pending.filter((row) => row.paidClaimedAt).length });
    } catch {
      setError("Не удалось загрузить платежи. Попробуйте обновить.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!admin) return;
    void load(tab);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void load(tab); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [admin, tab, load]);

  async function decide() {
    if (!decision) return;
    setDeciding(true);
    try {
      const result = await adminDecideManualPayment(decision.row.id, decision.approve);
      if (!result.ok) setNotice(t("Платёж уже обработан."));
      else if (decision.approve && result.premiumUntil) {
        setNotice(t("Платёж %@ подтверждён. Premium до %@.", decision.row.code, result.premiumUntil.toLocaleDateString(locale)));
      } else setNotice(t("Платёж %@ отклонён.", decision.row.code));
      setDecision(null);
      await load(tab);
    } catch {
      setNotice(t("Не удалось сохранить решение. Попробуйте ещё раз."));
    } finally { setDeciding(false); }
  }

  const header = <PageHeader eyebrow="Admin" title={t("Оплаты переводом")} />;

  if (!ready || admin === null) {
    return <>{header}<div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div></>;
  }
  if (!user) {
    return (
      <>{header}
        <Link href={`${href("/login")}?next=${encodeURIComponent(href("/admin/payments"))}`}
          className="flex h-12 items-center justify-center rounded-2xl bg-brand font-semibold text-white">{t("Войти")}</Link>
      </>
    );
  }
  if (!admin) {
    return (
      <>{header}
        <p className="flex items-center gap-2.5 rounded-2xl bg-card p-4 text-[15px] font-semibold">
          <ShieldAlert size={18} className="shrink-0 text-red-600" />{t("Нет доступа")}
        </p>
      </>
    );
  }

  const time = (value: Date) => value.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      {header}
      <div className="flex items-center gap-2">
        <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-1">
          {TABS.map((item) => (
            <button key={item.status} type="button" onClick={() => { setTab(item.status); setRows(null); }}
              aria-pressed={tab === item.status}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[14px] font-semibold ${tab === item.status ? "bg-brand text-white" : "bg-card text-ink"}`}>
              {t(item.label)}
              {item.status === "pending" && !!pendingCount?.total && (
                <span className={`min-w-5 rounded-full px-1.5 text-[12px] ${tab === "pending" ? "bg-white/25" : "bg-brand text-white"}`}>{pendingCount.total}</span>
              )}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void load(tab)} aria-label={t("Обновить")}
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-slate">
          <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {tab === "pending" && !!pendingCount?.claimed && (
        <p className="text-[13px] text-slate">{t("Отмечено «Я оплатил»: %@", String(pendingCount.claimed))}</p>
      )}
      {notice && <p role="status" className="rounded-2xl bg-brand-soft p-3 text-[14px] font-semibold text-brand">{notice}</p>}
      {error && <p role="alert" className="rounded-2xl bg-red-600/10 p-3 text-[14px] text-red-600">{t(error)}</p>}

      {rows === null ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-[14px] text-slate">{t("Платежей нет.")}</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li key={row.id} className="space-y-2.5 rounded-2xl border border-line bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[18px] font-bold tracking-wide">{row.code}</p>
                  <p className="break-all text-[13px] text-slate">{row.email ?? row.phone ?? row.ownerID}</p>
                </div>
                <p className="shrink-0 text-[17px] font-bold">{formatPrice(row.amountKZT, "KZT", locale)}</p>
              </div>
              {row.status === "pending" && (
                <p className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold ${row.paidClaimedAt ? "bg-emerald/10 text-emerald" : "bg-amber/15 text-ink"}`}>
                  <Clock size={13} />{row.paidClaimedAt ? t("Отмечено «Я оплатил»") : t("Ещё не отмечено как оплаченное")}
                </p>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                {row.payerName && <><dt className="text-slate">{t("Отправитель")}</dt><dd className="break-words font-semibold">{row.payerName}</dd></>}
                <dt className="text-slate">{t("Создан")}</dt><dd>{time(row.createdAt)}</dd>
                {row.paidClaimedAt && <><dt className="text-slate">{t("Оплачен (со слов)")}</dt><dd>{time(row.paidClaimedAt)}</dd></>}
                {row.decidedAt && <><dt className="text-slate">{t("Решение")}</dt><dd>{time(row.decidedAt)}</dd></>}
                {row.months > 1 && <><dt className="text-slate">{t("Месяцев")}</dt><dd>{row.months}</dd></>}
                {row.premiumUntil && <><dt className="text-slate">{t("Premium до")}</dt><dd>{row.premiumUntil.toLocaleDateString(locale)}</dd></>}
              </dl>
              {row.status !== "confirmed" && (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setNotice(null); setDecision({ row, approve: true }); }}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald text-[15px] font-semibold text-white">
                    <Check size={16} />{t("Подтвердить")}
                  </button>
                  {row.status !== "rejected" ? (
                    <button type="button" onClick={() => { setNotice(null); setDecision({ row, approve: false }); }}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-red-600/10 text-[15px] font-semibold text-red-600">
                      <X size={16} />{t("Отклонить")}
                    </button>
                  ) : <span />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {decision && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true"
          onClick={() => { if (!deciding) setDecision(null); }}>
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-card p-5" onClick={(event) => event.stopPropagation()}>
            <p className="text-[17px] font-bold">
              {decision.approve ? t("Подтвердить платёж %@?", decision.row.code) : t("Отклонить платёж %@?", decision.row.code)}
            </p>
            <p className="text-[14px] text-slate">
              {decision.approve
                ? t("Проверьте, что в Kaspi пришёл перевод %@ с этим кодом. Premium продлится на %@ дн.", formatPrice(decision.row.amountKZT, "KZT", locale), String(30 * decision.row.months))
                : t("Пользователь увидит, что перевод не найден.")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDecision(null)} disabled={deciding}
                className="h-11 rounded-xl bg-canvas text-[15px] font-semibold">{t("Отмена")}</button>
              <button type="button" onClick={decide} disabled={deciding}
                className={`inline-flex h-11 items-center justify-center rounded-xl text-[15px] font-semibold text-white ${decision.approve ? "bg-emerald" : "bg-red-600"}`}>
                {deciding ? <Loader2 size={18} className="animate-spin" /> : decision.approve ? t("Подтвердить") : t("Отклонить")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
