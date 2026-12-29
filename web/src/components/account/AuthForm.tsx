"use client";

import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, EyeOff, Globe2, KeyRound, Loader2, Lock, Mail, MailOpen, MessageSquareText, Smartphone, UserPlus, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAppConfig } from "@/lib/appConfig";
import { useAuth } from "@/lib/auth";
import { trackAuth, trackSignup } from "@/lib/growth";
import { callFunction, supabase } from "@/lib/supabase";
import { friendlyError } from "./api";
import { passwordStrength, StrengthMeter } from "./PasswordStrength";

type Mode = "signIn" | "signUp" | "reset";
const EMAIL = /^[A-Z0-9a-z._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
const TELEGRAM_BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "";

const parseMode = (value: string | null): Mode => (value === "signup" ? "signUp" : value === "reset" ? "reset" : "signIn");

type Method = "email" | "phone";
/** Where a one-time code was sent: phone (SMS / Telegram via Supabase phone auth) or email (passwordless code). */
type OtpTarget = { kind: "phone"; phone: string } | { kind: "email"; email: string };

/** Dial codes offered in the phone field; `len` = allowed national number lengths (without trunk prefix). */
const COUNTRIES: { code: string; label: string; len: [number, number]; example: string }[] = [
  { code: "7", label: "KZ/RU", len: [10, 10], example: "700 123 45 67" },
  { code: "998", label: "UZ", len: [9, 9], example: "90 123 45 67" },
  { code: "996", label: "KG", len: [9, 9], example: "700 123 456" },
  { code: "992", label: "TJ", len: [9, 9], example: "91 123 4567" },
  { code: "993", label: "TM", len: [8, 8], example: "65 123456" },
  { code: "994", label: "AZ", len: [9, 9], example: "50 123 45 67" },
  { code: "374", label: "AM", len: [8, 8], example: "77 123456" },
  { code: "995", label: "GE", len: [9, 9], example: "555 12 34 56" },
  { code: "373", label: "MD", len: [8, 8], example: "621 12 345" },
  { code: "380", label: "UA", len: [9, 9], example: "50 123 4567" },
  { code: "375", label: "BY", len: [9, 9], example: "29 123 45 67" },
  { code: "90", label: "TR", len: [10, 10], example: "501 234 56 78" },
  { code: "971", label: "AE", len: [8, 9], example: "50 123 4567" },
  { code: "1", label: "US/CA", len: [10, 10], example: "201 555 0123" },
  { code: "44", label: "GB", len: [9, 10], example: "7400 123456" },
  { code: "33", label: "FR", len: [9, 9], example: "6 12 34 56 78" },
  { code: "91", label: "IN", len: [10, 10], example: "81234 56789" },
  { code: "86", label: "CN", len: [11, 11], example: "131 2345 6789" },
];

/** Builds an E.164 number ("+77001234567") from the selected dial code and the typed number, or null if invalid. */
export function normalizePhone(dialCode: string, raw: string): string | null {
  const typed = raw.trim();
  let digits = typed.replace(/\D/g, "");
  if (!digits) return null;
  // A full international number pasted/autofilled into the field ("+7 700 …" or "00 7 700 …").
  if (typed.startsWith("+") || digits.startsWith("00")) {
    const full = typed.startsWith("+") ? digits : digits.slice(2);
    const country = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length).find((c) => full.startsWith(c.code));
    if (!country) return /^[1-9]\d{7,14}$/.test(full) ? `+${full}` : null;
    dialCode = country.code;
    digits = full.slice(country.code.length);
  }
  const country = COUNTRIES.find((c) => c.code === dialCode);
  if (!country) return null;
  // Trunk prefixes: "8 700 …" in KZ/RU, "0 …" in most other countries.
  if (dialCode === "7" && digits.length === 11 && (digits.startsWith("8") || digits.startsWith("7"))) digits = digits.slice(1);
  else if (dialCode !== "7" && digits.length > country.len[0] && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length < country.len[0] || digits.length > country.len[1]) return null;
  const e164 = `+${dialCode}${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

/** Friendly messages for one-time-code (phone / email) errors; falls back to the shared mapping. */
function otpError(error: unknown, kind: OtpTarget["kind"]): string {
  const object = (error ?? {}) as { code?: string; message?: string; status?: number };
  const lower = `${object.code ?? ""} ${object.message ?? ""}`.toLowerCase();
  if (kind === "phone" && (lower.includes("phone_provider_disabled") || lower.includes("unsupported phone provider")
    || lower.includes("sms_send_failed") || lower.includes("otp to provider") || (lower.includes("error sending") && lower.includes("sms")))) {
    return "Вход по телефону временно недоступен. Войдите через email.";
  }
  if (lower.includes("rate limit") || lower.includes("rate_limit") || lower.includes("for security purposes") || object.status === 429) {
    return "Подождите минуту перед повторной отправкой";
  }
  if (lower.includes("otp_expired") || lower.includes("token has expired") || lower.includes("invalid token") || lower.includes("token is invalid")) {
    return "Код неверный или устарел. Запросите новый код.";
  }
  if (kind === "phone" && (lower.includes("invalid phone") || lower.includes("phone number"))) return "Проверьте номер телефона";
  return friendlyError(error);
}

/** Only same-site paths are accepted as `next` (no open redirects). */
export function safeNext(value: string | null | undefined, fallback: string) {
  if (!value || !value.startsWith("/")) return fallback;
  // Browsers read "/\evil.com" and "/<tab>/evil.com" as "//evil.com", so resolve the path instead of prefix checks.
  const base = "https://migrahelp.invalid";
  try { return new URL(value, base).origin === base ? value : fallback; } catch { return fallback; }
}

/** Sign-in, registration and password recovery (iOS AuthView). */
export function AuthForm() {
  const { t, href, lang } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { session, ready } = useAuth();
  const config = useAppConfig();
  const next = safeNext(params.get("next"), href("/profile"));

  const [mode, setMode] = useState<Mode>(parseMode(params.get("mode")));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "Не удалось завершить вход." : null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [code, setCode] = useState("");
  const verifying = useRef(false);
  const [method, setMethod] = useState<Method>("email");
  const [dialCode, setDialCode] = useState(COUNTRIES[0].code);
  const [phone, setPhone] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [otp, setOtp] = useState<OtpTarget | null>(null);
  const otpSubmitting = useRef(false);
  const autoSubmit = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trimmed = email.trim();
  const emailValid = EMAIL.test(trimmed);
  const strength = passwordStrength(password);
  const canSubmit = emailValid && !busy && (mode === "signIn" ? password.length > 0 : mode === "signUp" ? strength.meetsMinimum : true);
  const callback = (path: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(path)}`;
  // Phone sign-in only when the server enables it (`app-config` → `features.phone_login`).
  const phoneEnabled = config.features.phoneLogin && mode !== "reset";
  const usePhone = phoneEnabled && method === "phone";
  const e164 = normalizePhone(dialCode, phone);
  const country = COUNTRIES.find((c) => c.code === dialCode) ?? COUNTRIES[0];

  // Like iOS: the sheet closes as soon as a session appears (except while confirming a recovery code).
  useEffect(() => {
    if (ready && session && !verifying.current) router.replace(next);
  }, [ready, session, next, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function switchMode(value: Mode) { setError(null); setInfo(null); setMode(value); }
  function switchMethod(value: Method) { setError(null); setInfo(null); setMethod(value); }

  /** Sends a one-time code; for new phones/emails Supabase creates the account (sign-up and sign-in are one flow). */
  async function sendOtp(target: OtpTarget, again = false) {
    setError(null); setInfo(null); setBusy(true);
    try {
      const client = supabase();
      const { error } = target.kind === "phone"
        ? await client.auth.signInWithOtp({ phone: target.phone, options: { shouldCreateUser: true, channel: "sms" } })
        : await client.auth.signInWithOtp({ email: target.email, options: { shouldCreateUser: true, emailRedirectTo: callback(next) } });
      if (error) throw error;
      setOtp(target); setCode(""); setCooldown(60);
      if (again) setInfo("Код отправлен повторно.");
    } catch (caught) {
      setError(otpError(caught, target.kind));
    } finally { setBusy(false); }
  }

  async function verifyOtpCode(target: OtpTarget, token: string) {
    if (otpSubmitting.current || token.length < 6) return;
    otpSubmitting.current = true;
    setError(null); setInfo(null); setBusy(true);
    try {
      const client = supabase();
      const { data, error } = target.kind === "phone"
        ? await client.auth.verifyOtp({ phone: target.phone, token, type: "sms" })
        : await client.auth.verifyOtp({ email: target.email, token, type: "email" });
      if (error) throw error;
      trackAuth(data.user, target.kind === "phone" ? "phone" : "email_code");
      router.replace(next);
    } catch (caught) {
      setError(otpError(caught, target.kind));
      setCode("");
    } finally { otpSubmitting.current = false; setBusy(false); }
  }

  /** Phone codes are 6 digits (auto-submitted); email codes are 6–8 digits depending on the project setting. */
  function onOtpInput(value: string) {
    if (!otp) return;
    const max = otp.kind === "phone" ? 6 : 8;
    const digits = value.replace(/\D/g, "").slice(0, max);
    setCode(digits);
    if (autoSubmit.current) { clearTimeout(autoSubmit.current); autoSubmit.current = null; }
    if (digits.length === max) void verifyOtpCode(otp, digits);
    else if (otp.kind === "email" && digits.length === 6) {
      const target = otp;
      autoSubmit.current = setTimeout(() => { autoSubmit.current = null; void verifyOtpCode(target, digits); }, 900);
    }
  }

  function leaveOtp() {
    if (autoSubmit.current) { clearTimeout(autoSubmit.current); autoSubmit.current = null; }
    setOtp(null); setCode(""); setError(null); setInfo(null);
  }

  function submitPhone(event: React.FormEvent) {
    event.preventDefault();
    setPhoneTouched(true);
    if (!e164 || busy) return;
    void sendOtp({ kind: "phone", phone: e164 });
  }

  function requestEmailCode() {
    if (!emailValid) { setEmailTouched(true); return; }
    if (!busy) void sendOtp({ kind: "email", email: trimmed });
  }

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!canSubmit) return;
    setError(null); setInfo(null); setBusy(true);
    const client = supabase();
    try {
      if (mode === "signIn") {
        const { data, error } = await client.auth.signInWithPassword({ email: trimmed, password });
        if (error) throw error;
        trackAuth(data.user, "email");
      } else if (mode === "signUp") {
        const { data, error } = await client.auth.signUp({ email: trimmed, password, options: { emailRedirectTo: callback(next) } });
        if (error) throw error;
        // An already registered email returns a user without identities (no new account).
        if (data.user && (data.user.identities?.length ?? 0) > 0) trackSignup(data.user.id, "email");
        if (!data.session) { setPendingEmail(trimmed); setCooldown(60); }
      } else {
        const { error } = await client.auth.resetPasswordForEmail(trimmed, { redirectTo: callback(href("/reset-password")) });
        if (error) throw error;
        setPendingEmail(trimmed); setCooldown(60);
        setInfo("Если аккаунт с этим email существует, письмо со ссылкой уже в пути.");
      }
    } catch (caught) {
      setError(friendlyError(caught));
    } finally { setBusy(false); }
  }

  async function resend(address: string) {
    setBusy(true);
    try {
      const client = supabase();
      const { error } = mode === "reset"
        ? await client.auth.resetPasswordForEmail(address, { redirectTo: callback(href("/reset-password")) })
        : await client.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: callback(next) } });
      if (error) throw error;
      setInfo("Письмо отправлено повторно."); setError(null); setCooldown(60);
    } catch (caught) { setError(friendlyError(caught)); } finally { setBusy(false); }
  }

  /** The code from the email works in any browser and does not depend on the link. */
  async function verifyCode(address: string) {
    setError(null); setBusy(true);
    const recovery = mode === "reset";
    verifying.current = recovery;
    try {
      const { data, error } = await supabase().auth.verifyOtp({ email: address, token: code, type: recovery ? "recovery" : "signup" });
      if (error) throw error;
      if (!recovery) trackAuth(data.user, "email");
      if (recovery) { try { sessionStorage.setItem("migrahelp.web.recovery", "1"); } catch { /* ignore */ } }
      router.replace(recovery ? href("/reset-password") : next);
    } catch (caught) {
      verifying.current = false;
      setError(friendlyError(caught));
    } finally { setBusy(false); }
  }

  async function oauth(provider: "google") {
    setError(null); setBusy(true);
    const { error } = await supabase().auth.signInWithOAuth({ provider, options: { redirectTo: callback(next) } });
    if (error) { setError(friendlyError(error)); setBusy(false); }
  }

  const onTelegram = useCallback(async (user: Record<string, unknown>) => {
    setBusy(true); setError(null);
    try {
      const result = await callFunction<{ access_token: string; refresh_token: string }>("telegram-auth", { payload: user });
      const { data, error } = await supabase().auth.setSession({ access_token: result.access_token, refresh_token: result.refresh_token });
      if (error) throw error;
      trackAuth(data.user, "telegram");
    } catch (caught) { setError(friendlyError(caught)); } finally { setBusy(false); }
  }, []);

  const headerIcon = otp ? (otp.kind === "phone" ? MessageSquareText : MailOpen) : pendingEmail ? MailOpen : mode === "signIn" ? Globe2 : mode === "signUp" ? UserPlus : KeyRound;
  const HeaderIcon = headerIcon;
  const title = otp ? "Введите код" : pendingEmail ? "Проверьте почту" : mode === "signIn" ? "С возвращением" : mode === "signUp" ? "Создайте аккаунт" : "Восстановление пароля";
  const subtitle = otp ? (otp.kind === "phone" ? "Код придёт в Telegram или SMS. Введите его ниже." : "Мы отправили код на вашу почту. Введите его ниже.")
    : pendingEmail ? "Мы отправили письмо со ссылкой. Откройте его в этом браузере или введите код из письма."
    : mode === "signIn" ? "Войдите, чтобы синхронизировать документы, план переезда и диалоги с MigraAI."
    : mode === "signUp" ? "Один аккаунт для документов, семейного плана и AI-консультанта."
    : "Укажите email аккаунта — пришлём ссылку для нового пароля.";
  const showTelegram = config.features.telegramLogin && /^[A-Za-z0-9_]{5,32}$/.test(TELEGRAM_BOT);

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] md:min-h-[calc(100dvh-4rem)]" style={{ background: "linear-gradient(to bottom, color-mix(in srgb, var(--brand) 14%, transparent), transparent 50%)" }}>
      <div className="mx-auto w-full max-w-[520px] space-y-5 px-5 pb-10 pt-6 md:pt-14">
        {mode === "reset" && !pendingEmail && (
          <button type="button" onClick={() => switchMode("signIn")} className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand">
            <ArrowLeft size={16} />{t("Назад")}
          </button>
        )}
        <header className="flex flex-col items-center gap-3 pt-1 text-center">
          <span className="grid size-[72px] place-items-center rounded-[22px] text-white shadow-[0_6px_14px_rgba(88,86,214,0.35)]"
            style={{ background: "linear-gradient(135deg, #5856d6, #5c6bf2)" }} aria-hidden>
            <HeaderIcon size={30} />
          </span>
          <h1 className="text-[26px] font-bold tracking-tight">{t(title)}</h1>
          <p className="text-[14px] text-slate">{t(subtitle)}</p>
        </header>

        {otp ? (
          <div className="space-y-3.5">
            <p className="flex items-center justify-center gap-2 break-all rounded-2xl bg-card p-3.5 text-[15px] font-semibold">
              {otp.kind === "phone" ? <Smartphone size={17} className="shrink-0 text-brand" /> : <Mail size={17} className="shrink-0 text-brand" />}
              {otp.kind === "phone" ? otp.phone : otp.email}
            </p>
            <form className="space-y-2.5" onSubmit={(event) => { event.preventDefault(); void verifyOtpCode(otp, code); }}>
              <label className="sr-only" htmlFor="otp-code">{t("Код")}</label>
              <input id="otp-code" value={code} inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoFocus
                maxLength={otp.kind === "phone" ? 6 : 8} placeholder={otp.kind === "phone" ? "••••••" : t("Код")}
                onChange={(event) => onOtpInput(event.target.value)} readOnly={busy}
                className="h-[58px] w-full rounded-2xl border border-line bg-card text-center font-mono text-[26px] font-bold tracking-[0.3em] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 read-only:opacity-60" />
              <button type="submit" disabled={code.length < 6 || busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[15px] font-bold text-white transition disabled:opacity-40">
                {busy && <Loader2 size={17} className="animate-spin" />}{t(busy ? "Подождите…" : "Подтвердить код")}
              </button>
            </form>
            {error && <Banner tone="error">{t(error)}</Banner>}
            {info && <Banner tone="info">{t(info)}</Banner>}
            <button type="button" onClick={() => void sendOtp(otp, true)} disabled={cooldown > 0 || busy}
              className="block w-full text-center text-[14px] font-semibold text-brand disabled:text-slate">
              {cooldown > 0 ? t("Отправить повторно через %lld с", cooldown) : t("Отправить код ещё раз")}
            </button>
            {otp.kind === "email" && <p className="text-center text-[12px] text-slate">{t("Не пришло письмо? Проверьте папку «Спам» и правильность адреса.")}</p>}
            <button type="button" onClick={leaveOtp} className="block w-full text-center text-[14px] font-semibold text-slate">
              {t(otp.kind === "phone" ? "Изменить номер" : "Изменить email")}
            </button>
          </div>
        ) : pendingEmail ? (
          <div className="space-y-3.5">
            <p className="flex items-center justify-center gap-2 rounded-2xl bg-card p-3.5 text-[15px] font-semibold"><Mail size={17} className="text-brand" />{pendingEmail}</p>
            <form className="space-y-2.5" onSubmit={(event) => { event.preventDefault(); if (code.length >= 6 && !busy) void verifyCode(pendingEmail); }}>
              <p className="text-center text-[13px] font-semibold text-slate">{t("или введите код из письма")}</p>
              <label className="sr-only" htmlFor="otp">{t("Код")}</label>
              <input id="otp" value={code} inputMode="numeric" autoComplete="one-time-code" placeholder={t("Код")} autoFocus
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
                className="h-[58px] w-full rounded-2xl border border-line bg-card text-center font-mono text-[26px] font-bold tracking-[0.3em] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
              <button type="submit" disabled={code.length < 6 || busy}
                className="h-12 w-full rounded-2xl bg-brand-soft text-[15px] font-bold text-brand transition disabled:opacity-40">{t("Подтвердить код")}</button>
            </form>
            {(mode === "signUp" || mode === "reset") && (
              <button type="button" onClick={() => resend(pendingEmail)} disabled={cooldown > 0 || busy}
                className="block w-full text-center text-[14px] font-semibold text-brand disabled:text-slate">
                {cooldown > 0 ? t("Отправить повторно через %lld с", cooldown) : t("Отправить письмо ещё раз")}
              </button>
            )}
            {error && <Banner tone="error">{t(error)}</Banner>}
            {info && <Banner tone="info">{t(info)}</Banner>}
            <p className="text-center text-[12px] text-slate">{t("Не пришло письмо? Проверьте папку «Спам» и правильность адреса.")}</p>
            <button type="button" onClick={() => { setPendingEmail(null); setInfo(null); setError(null); setCode(""); }}
              className="block w-full text-center text-[14px] font-semibold text-slate">{t("Изменить email")}</button>
          </div>
        ) : (
          <>
            {mode !== "reset" && (config.googleLogin || showTelegram) && (
              <>
                {/* One-tap providers first and largest (shown only when enabled on the server). */}
                <div className="space-y-3">
                  {config.googleLogin && (
                    <button type="button" onClick={() => oauth("google")} disabled={busy}
                      className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-[#747775] bg-white text-[17px] font-semibold text-[#1f1f1f] shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition hover:bg-[#f8f9fa] hover:shadow-[0_2px_6px_rgba(0,0,0,0.12)] disabled:opacity-50 dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-[#1f1f20]">
                      <GoogleLogo />{t(mode === "signUp" ? "Регистрация через Google" : "Вход через Google")}
                    </button>
                  )}
                  {showTelegram && <TelegramWidget bot={TELEGRAM_BOT} lang={lang} onAuth={onTelegram} />}
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" /><span className="text-[12px] font-medium text-slate">{t(phoneEnabled ? "или" : "или по email")}</span><span className="h-px flex-1 bg-line" />
                </div>
              </>
            )}

            {mode !== "reset" && (
              <div role="tablist" className="flex gap-1 rounded-full bg-card p-1">
                {(["signIn", "signUp"] as const).map((value) => (
                  <button key={value} role="tab" type="button" aria-selected={mode === value} onClick={() => switchMode(value)}
                    className={`h-10 flex-1 rounded-full text-[14px] font-semibold transition-colors ${mode === value ? "bg-brand text-white" : "text-slate"}`}>
                    {t(value === "signIn" ? "Вход" : "Регистрация")}
                  </button>
                ))}
              </div>
            )}

            {phoneEnabled && (
              <div role="radiogroup" aria-label={t("Способ входа")} className="grid grid-cols-2 gap-1 rounded-2xl border border-line p-1">
                {(["email", "phone"] as const).map((value) => (
                  <button key={value} type="button" role="radio" aria-checked={method === value} onClick={() => switchMethod(value)}
                    className={`flex h-10 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold transition-colors ${method === value ? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-slate"}`}>
                    {value === "email" ? <Mail size={16} aria-hidden /> : <Smartphone size={16} aria-hidden />}
                    {t(value === "email" ? "Email" : "Телефон")}
                  </button>
                ))}
              </div>
            )}

            {usePhone ? (
              <form className="space-y-3" onSubmit={submitPhone} noValidate>
                <div className={`flex h-[52px] items-center rounded-2xl border bg-card focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${phoneTouched && !!phone && !e164 ? "border-red-500/70" : "border-line"}`}>
                  <label htmlFor="phone-country" className="sr-only">{t("Код страны")}</label>
                  <select id="phone-country" value={dialCode} onChange={(event) => setDialCode(event.target.value)}
                    className="h-full shrink-0 cursor-pointer rounded-l-2xl bg-transparent pl-3 pr-1 text-[16px] font-semibold outline-none">
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{`+${c.code} ${c.label}`}</option>)}
                  </select>
                  <span className="h-6 w-px shrink-0 bg-line" aria-hidden />
                  <label htmlFor="phone" className="sr-only">{t("Номер телефона")}</label>
                  <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} placeholder={country.example}
                    onChange={(event) => setPhone(event.target.value.replace(/[^\d\s()+-]/g, "").slice(0, 20))}
                    onBlur={() => setPhoneTouched(true)} onFocus={() => setPhoneTouched(false)}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] outline-none" />
                </div>
                {phoneTouched && !!phone && !e164 && <p className="pl-1 text-[12px] text-red-600">{t("Проверьте номер телефона")}</p>}
                <p className="pl-1 text-[12px] text-slate">{t("Мы отправим код в Telegram или SMS на этот номер")}</p>

                {error && <Banner tone="error">{t(error)}</Banner>}
                {info && <Banner tone="info">{t(info)}</Banner>}

                <button type="submit" disabled={!e164 || busy}
                  className="mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[16px] font-bold text-white transition disabled:opacity-40">
                  {busy && <Loader2 size={18} className="animate-spin" />}
                  {t(busy ? "Подождите…" : "Получить код")}
                </button>
              </form>
            ) : (
            <form className="space-y-3" onSubmit={submit} noValidate>
              <Field icon={Mail} invalid={emailTouched && !!email && !emailValid}>
                <label htmlFor="email" className="sr-only">{t("Электронная почта")}</label>
                <input id="email" type="email" value={email} autoComplete="username" placeholder={t("Электронная почта")}
                  onChange={(event) => setEmail(event.target.value)} onBlur={() => setEmailTouched(true)} onFocus={() => setEmailTouched(false)}
                  className="h-full w-full bg-transparent text-[16px] outline-none" />
              </Field>
              {emailTouched && !!email && !emailValid && <p className="pl-1 text-[12px] text-red-600">{t("Проверьте адрес электронной почты")}</p>}

              {mode !== "reset" && (
                <>
                  <Field icon={Lock}>
                    <label htmlFor="password" className="sr-only">{t("Пароль")}</label>
                    <input id="password" type={showPassword ? "text" : "password"} value={password} placeholder={t("Пароль")}
                      autoComplete={mode === "signUp" ? "new-password" : "current-password"} onChange={(event) => setPassword(event.target.value)}
                      className="h-full w-full bg-transparent text-[16px] outline-none" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} className="text-slate"
                      aria-label={t(showPassword ? "Скрыть пароль" : "Показать пароль")}>
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </Field>
                  {mode === "signUp" && <StrengthMeter password={password} />}
                  {mode === "signIn" && (
                    <div className="text-right">
                      <button type="button" onClick={() => switchMode("reset")} className="text-[13px] font-semibold text-brand">{t("Забыли пароль?")}</button>
                    </div>
                  )}
                </>
              )}

              {error && <Banner tone="error">{t(error)}</Banner>}
              {info && <Banner tone="info">{t(info)}</Banner>}

              <button type="submit" disabled={!canSubmit}
                className="mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[16px] font-bold text-white transition disabled:opacity-40">
                {busy && <Loader2 size={18} className="animate-spin" />}
                {t(busy ? "Подождите…" : mode === "signIn" ? "Войти" : mode === "signUp" ? "Создать аккаунт" : "Отправить ссылку")}
              </button>
              {mode !== "reset" && (
                <button type="button" onClick={requestEmailCode} disabled={busy}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-soft text-[15px] font-bold text-brand transition disabled:opacity-40">
                  <MailOpen size={17} aria-hidden />{t("Войти по коду из письма")}
                </button>
              )}
            </form>
            )}

            {mode !== "reset" && (
              <div className="space-y-3.5 pt-1 text-center">
                {mode === "signUp" && (
                  <p className="text-[12px] text-slate">
                    {t("Создавая аккаунт, вы принимаете **Условия использования** и **Политику конфиденциальности**.").split("**").map((part, index) =>
                      index % 2 ? <Link key={index} href={href("/privacy")} className="font-semibold text-ink underline-offset-2 hover:underline">{part}</Link> : part)}
                  </p>
                )}
                <Link href={href("/")} className="block text-[14px] font-semibold text-slate">{t("Продолжить без аккаунта")}</Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Field({ icon: Icon, invalid = false, children }: { icon: typeof Mail; invalid?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex h-[52px] items-center gap-3 rounded-2xl border bg-card px-3.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${invalid ? "border-red-500/70" : "border-line"}`}>
      <Icon size={17} className="shrink-0 text-slate" aria-hidden />
      {children}
    </div>
  );
}

export function Banner({ tone, children }: { tone: "error" | "info" | "warning"; children: React.ReactNode }) {
  const color = tone === "error" ? "#dc2626" : tone === "info" ? "var(--emerald)" : "var(--amber)";
  const Icon = tone === "error" ? AlertTriangle : tone === "info" ? CheckCircle2 : WifiOff;
  return (
    <div role={tone === "error" ? "alert" : "status"} className="flex items-start gap-2.5 rounded-xl p-3 text-[13px]" style={{ background: `color-mix(in srgb, ${color} 10%, transparent)` }}>
      <Icon size={16} className="mt-0.5 shrink-0" style={{ color }} />
      <span>{children}</span>
    </div>
  );
}

/** Official Telegram Login Widget; the signed payload is verified by the `telegram-auth` Edge Function. */
function TelegramWidget({ bot, lang, onAuth }: { bot: string; lang: string; onAuth: (user: Record<string, unknown>) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    (window as unknown as { onTelegramAuth: (user: Record<string, unknown>) => void }).onTelegramAuth = onAuth;
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", bot);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "14");
    script.setAttribute("data-lang", lang);
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-onauth", "onTelegramAuth(user)");
    host.replaceChildren(script);
    return () => { host.replaceChildren(); };
  }, [bot, lang, onAuth]);
  return <div ref={ref} className="flex min-h-[44px] justify-center" aria-label="Telegram" />;
}

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
