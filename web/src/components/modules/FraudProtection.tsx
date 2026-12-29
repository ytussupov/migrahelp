"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { ArrowUpRight, BadgeCheck, CircleCheck, Crown, Megaphone, OctagonX, ShieldCheck, X } from "lucide-react";
import { BINValidator, EMPLOYER_REGISTRIES, FRAUD_CATEGORIES, THEMES } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { inputClass } from "@/components/ui";
import { TrialLink } from "@/components/growth/PremiumTrial";
import { usePremiumGate } from "./ClientKit";

const tint = THEMES.safety.tint;

/** Employer check by BIN (Premium when purchasable) and the report button (FraudProtectionView). */
export function EmployerCheck() {
  const { t, lang, href } = useI18n();
  const premium = usePremiumGate();
  const binID = useId();
  const [bin, setBin] = useState("");
  const [showReport, setShowReport] = useState(false);

  const valid = BINValidator.isValid(bin);
  const month = BINValidator.registrationMonth(bin);
  const registered = month ? new Date(month.year, month.month - 1, 1) : null;
  const yearAgo = new Date(); yearAgo.setFullYear(yearAgo.getFullYear() - 1);

  const openRegistry = (url: string) => {
    if (bin) void navigator.clipboard?.writeText(bin).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <section className="space-y-3" aria-labelledby="employer-check">
        <div className="flex items-center justify-between">
          <h2 id="employer-check" className="text-lg font-bold">{t("Проверка работодателя")}</h2>
          {premium.canPurchase && <span className="flex items-center gap-1 text-[11px] font-bold text-orange-500"><Crown size={13} />Premium</span>}
        </div>
        {premium.isLocked ? (
          <div className="flex flex-col items-center gap-3 rounded-[22px] bg-card p-5 text-center">
            <span className="grid size-[58px] place-items-center rounded-[17px] bg-brand-soft text-brand"><ShieldCheck size={26} /></span>
            <p className="text-lg font-bold">{t("Проверка работодателя по БИН")}</p>
            <p className="text-[13px] text-slate">{t("Проверка БИН и официальные реестры перед подписанием договора")}</p>
            <Link href={href("/premium")} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-brand text-[15px] font-bold text-white">
              <Crown size={16} />{t("Открыть в Premium")}
            </Link>
            <TrialLink />
          </div>
        ) : (
          <>
            <label htmlFor={binID} className="sr-only">{t("БИН компании (12 цифр)")}</label>
            <input id={binID} inputMode="numeric" autoComplete="off" value={bin} placeholder={t("БИН компании (12 цифр)")}
              onChange={(e) => setBin(e.target.value.replace(/\D/g, "").slice(0, 12))}
              className="h-[52px] w-full rounded-[14px] bg-card px-3.5 font-mono text-lg font-semibold outline-none focus:ring-2" style={{ ["--tw-ring-color" as string]: `color-mix(in srgb, ${tint} 30%, transparent)` }} />
            {bin.length === 12 && (
              <div className="space-y-1.5 rounded-2xl bg-card p-3.5" aria-live="polite">
                <p className={`flex items-center gap-1.5 text-sm font-semibold ${valid ? "text-emerald" : "text-red-600"}`}>
                  {valid ? <BadgeCheck size={16} /> : <OctagonX size={16} />}
                  {t(valid ? "Номер БИН корректный" : "Такого БИН не существует — проверьте цифры")}
                </p>
                {registered && (
                  <>
                    <p className="text-[13px]">{t("Зарегистрирован: %@", new Intl.DateTimeFormat(lang, { month: "long", year: "numeric" }).format(registered))}</p>
                    {registered > yearAgo && <p className="text-xs text-amber">{t("Компания зарегистрирована меньше года назад — будьте особенно внимательны.")}</p>}
                  </>
                )}
                {valid && <p className="text-[11px] text-slate">{t("Корректный номер ещё не значит, что компания действует. Проверьте статус и руководителя в официальных реестрах ниже.")}</p>}
              </div>
            )}
            <div className="space-y-2.5 rounded-2xl bg-card p-3.5">
              <p className="text-xs font-semibold text-slate">{t("Проверьте компанию в официальных реестрах:")}</p>
              {EMPLOYER_REGISTRIES.map((registry) => (
                <button key={registry.url} type="button" onClick={() => openRegistry(registry.url)} title={t("БИН будет скопирован для вставки на сайте")}
                  className="flex w-full items-center gap-2 text-left text-[13px] font-semibold hover:underline">
                  <BadgeCheck size={16} style={{ color: tint }} className="shrink-0" />
                  <span className="min-w-0 flex-1">{t(registry.title)}</span>
                  <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      <button type="button" onClick={() => setShowReport(true)}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[15px] text-base font-bold text-white" style={{ background: tint }}>
        <Megaphone size={18} />{t("Пожаловаться на мошенника")}
      </button>
      {showReport && <FraudReportDialog prefilledBIN={bin} onClose={() => setShowReport(false)} />}
    </>
  );
}

/** Anonymous report to `fraud_reports` (owner_id defaults to the signed-in user). */
function FraudReportDialog({ prefilledBIN, onClose }: { prefilledBIN: string; onClose: () => void }) {
  const { t } = useI18n();
  const [category, setCategory] = useState("employer");
  const [company, setCompany] = useState("");
  const [bin, setBin] = useState(prefilledBIN);
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const canSend = details.trim().length >= 10 && !isSending;
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    setIsSending(true); setErrorMessage(null);
    const body: Record<string, string> = { category, description: details.slice(0, 2000) };
    const cleanBIN = bin.replace(/\D/g, "");
    if (cleanBIN.length === 12) body.bin = cleanBIN;
    if (company) body.company_name = company.slice(0, 200);
    if (contact) body.contact = contact.slice(0, 200);
    const { error } = await supabase().from("fraud_reports").insert(body);
    setIsSending(false);
    if (error) setErrorMessage(error.message); else setSent(true);
  };

  const field = "space-y-1 block";
  const label = "text-xs font-semibold text-slate";
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-canvas p-5 md:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="report-title" className="text-lg font-bold">{t("Пожаловаться")}</h2>
          <button type="button" onClick={onClose} aria-label={t("Отмена")} className="grid size-8 place-items-center rounded-full bg-card text-slate"><X size={16} /></button>
        </div>
        {sent ? (
          <div className="space-y-3 rounded-2xl bg-card p-5 text-center" role="status">
            <CircleCheck size={32} className="mx-auto text-emerald" />
            <p className="text-lg font-bold">{t("Спасибо!")}</p>
            <p className="text-[13px] text-slate">{t("Мы проверим жалобу. Если сведения подтвердятся, предупредим других пользователей.")}</p>
            <button type="button" onClick={onClose} className="h-11 w-full rounded-xl bg-brand font-semibold text-white">{t("Готово")}</button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-3">
            <fieldset className="space-y-3 rounded-2xl bg-card p-4">
              <legend className="sr-only">{t("Что случилось")}</legend>
              <p className="text-xs font-bold uppercase text-slate">{t("Что случилось")}</p>
              <label className={field}><span className={label}>{t("Тип")}</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                  {FRAUD_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{t(item.title)}</option>)}
                </select>
              </label>
              <label className={field}><span className="sr-only">{t("Название компании или имя (если знаете)")}</span>
                <input value={company} maxLength={200} onChange={(e) => setCompany(e.target.value)} placeholder={t("Название компании или имя (если знаете)")} className={inputClass} />
              </label>
              <label className={field}><span className="sr-only">{t("БИН (если знаете)")}</span>
                <input value={bin} inputMode="numeric" onChange={(e) => setBin(e.target.value.replace(/\D/g, "").slice(0, 12))} placeholder={t("БИН (если знаете)")} className={inputClass} />
              </label>
              <label className={field}><span className="sr-only">{t("Опишите ситуацию")}</span>
                <textarea value={details} maxLength={2000} rows={5} required minLength={10} onChange={(e) => setDetails(e.target.value)} placeholder={t("Опишите ситуацию")}
                  className={`${inputClass} h-auto py-2.5`} />
              </label>
            </fieldset>
            <div className="space-y-2 rounded-2xl bg-card p-4">
              <label className={field}><span className="sr-only">{t("Как с вами связаться (необязательно)")}</span>
                <input value={contact} maxLength={200} onChange={(e) => setContact(e.target.value)} placeholder={t("Как с вами связаться (необязательно)")} className={inputClass} />
              </label>
              <p className="text-[11px] text-slate">{t("Не указывайте номера паспорта и банковских карт. Жалоба не заменяет заявление в полицию (102).")}</p>
            </div>
            {errorMessage && (
              <p role="alert" className="rounded-xl bg-red-600/10 p-3 text-[13px] text-red-600"><b>{t("Не удалось отправить")}</b> · {t(errorMessage)}</p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl bg-card font-semibold">{t("Отмена")}</button>
              <button type="submit" disabled={!canSend} className="h-11 flex-1 rounded-xl font-semibold text-white disabled:opacity-40" style={{ background: tint }}>
                {t(isSending ? "Отправляем…" : "Отправить")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
