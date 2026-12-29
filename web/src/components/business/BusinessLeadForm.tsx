"use client";

import { track } from "@vercel/analytics";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useRef, useState } from "react";
import { inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { attributionSource } from "@/lib/attribution";
import {
  LEAD_LIMITS, LEAD_SEGMENTS, LEAD_SIZES, SEGMENT_LABELS, submitBusinessLead, type LeadSegment, type LeadSize,
} from "@/lib/businessLeads";

const COOLDOWN_KEY = "migrahelp.businessLead.sentAt";
const COOLDOWN_MS = 60_000;
const MIN_FILL_MS = 2_500;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const phoneDigits = (value: string) => value.replace(/\D/g, "").length;

/** Lead form on /business: validates on the client, stores through the submit_business_lead RPC. */
export function BusinessLeadForm() {
  const { t, lang } = useI18n();
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [segment, setSegment] = useState<LeadSegment>("employer");
  const [size, setSize] = useState<LeadSize>("1-10");
  const [comment, setComment] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const openedAt = useRef(Date.now());

  const phoneValid = !phone.trim() || (/^\+?[0-9 ().-]+$/.test(phone.trim()) && phoneDigits(phone) >= 7 && phoneDigits(phone) <= 15);
  const emailValid = !email.trim() || EMAIL_RE.test(email.trim());
  const problems: string[] = [];
  if (company.trim().length < 2) problems.push("Укажите название организации.");
  if (contactName.trim().length < 2) problems.push("Укажите контактное лицо.");
  if (!phone.trim() && !email.trim()) problems.push("Укажите телефон или email.");
  if (!phoneValid) problems.push("Проверьте номер телефона.");
  if (!emailValid) problems.push("Проверьте email.");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    setError(null);
    if (problems.length) return;
    // Bots: hidden field filled or the form submitted instantly — pretend success, send nothing.
    if (honeypot || Date.now() - openedAt.current < MIN_FILL_MS) { setState("sent"); return; }
    try {
      const last = Number(localStorage.getItem(COOLDOWN_KEY) ?? 0);
      if (Date.now() - last < COOLDOWN_MS) { setError(t("Заявка уже отправлена. Подождите минуту перед следующей.")); return; }
    } catch { /* storage unavailable */ }

    setState("sending");
    let source = `business/${lang}`;
    try {
      const params = new URLSearchParams(window.location.search);
      const utm = params.get("utm_source");
      source += ` · ${utm ? `utm:${utm.slice(0, 40)}` : attributionSource()}`;
    } catch { /* ignore */ }

    const result = await submitBusinessLead({
      company, contactName, phone, email, city, segment, sizeBucket: size, comment, source, honeypot,
    });
    if (!result.ok) { setState("idle"); setError(t(result.reason)); return; }
    try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch { /* ignore */ }
    track("business_lead_submitted", { segment, size });
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-card p-8 text-center dark:bg-white/[0.03]">
        <CheckCircle2 size={44} className="text-emerald" aria-hidden />
        <p className="text-[20px] font-bold">{t("Спасибо! Мы свяжемся с вами в течение рабочего дня.")}</p>
      </div>
    );
  }

  const label = "block space-y-1.5";
  const caption = "text-[13px] font-semibold text-ink/80";

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-line bg-card p-5 dark:bg-white/[0.03] md:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          <span className={caption}>{t("Название организации")} *</span>
          <input className={inputClass} value={company} onChange={(e) => setCompany(e.target.value)} maxLength={LEAD_LIMITS.company}
            autoComplete="organization" required />
        </label>
        <label className={label}>
          <span className={caption}>{t("Контактное лицо")} *</span>
          <input className={inputClass} value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={LEAD_LIMITS.contactName}
            autoComplete="name" required />
        </label>
        <label className={label}>
          <span className={caption}>{t("Телефон")}</span>
          <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={LEAD_LIMITS.phone}
            type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 7__ ___ __ __" aria-invalid={touched && !phoneValid} />
        </label>
        <label className={label}>
          <span className={caption}>Email</span>
          <input className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={LEAD_LIMITS.email}
            type="email" inputMode="email" autoComplete="email" aria-invalid={touched && !emailValid} />
        </label>
        <p className="-mt-2 text-[12px] text-slate sm:col-span-2">{t("Укажите телефон или email — хотя бы одно.")}</p>
        <label className={label}>
          <span className={caption}>{t("Город")}</span>
          <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} maxLength={LEAD_LIMITS.city}
            autoComplete="address-level2" />
        </label>
        <label className={label}>
          <span className={caption}>{t("Тип организации")}</span>
          <select className={inputClass} value={segment} onChange={(e) => setSegment(e.target.value as LeadSegment)}>
            {LEAD_SEGMENTS.map((value) => <option key={value} value={value}>{t(SEGMENT_LABELS[value])}</option>)}
          </select>
        </label>
        <label className={`${label} sm:col-span-2`}>
          <span className={caption}>{t("Сколько иностранных сотрудников или студентов")}</span>
          <select className={inputClass} value={size} onChange={(e) => setSize(e.target.value as LeadSize)}>
            {LEAD_SIZES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className={`${label} sm:col-span-2`}>
          <span className={caption}>{t("Комментарий (необязательно)")}</span>
          <textarea className={`${inputClass} h-auto min-h-24 py-2.5`} value={comment} onChange={(e) => setComment(e.target.value)}
            maxLength={LEAD_LIMITS.comment} rows={3} />
          <span className="block text-right text-[12px] text-slate">{comment.length}/{LEAD_LIMITS.comment}</span>
        </label>
      </div>

      {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" /></label>
      </div>

      {touched && problems.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-xl bg-red-600/10 p-3 text-[14px] text-red-600">
          {problems.map((problem) => <li key={problem}>{t(problem)}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-600/10 p-3 text-[14px] text-red-600">{error}</p>}

      <button type="submit" disabled={state === "sending"}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[16px] font-semibold text-surface transition hover:opacity-90 disabled:opacity-50">
        {state === "sending" ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Send size={18} aria-hidden />}
        {t("Отправить заявку")}
      </button>
      <p className="text-[12px] text-slate">{t("Отправляя форму, вы соглашаетесь, что мы свяжемся с вами по указанным контактам. Данные используются только для ответа на заявку.")}</p>
    </form>
  );
}
