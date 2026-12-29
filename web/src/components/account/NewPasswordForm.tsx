"use client";

import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { friendlyError } from "./api";
import { Banner } from "./AuthForm";
import { postNotice } from "./notice";
import { passwordStrength, StrengthBar } from "./PasswordStrength";

/** Lets a user who opened a recovery link (PASSWORD_RECOVERY) or entered a recovery code choose a new password. */
export function NewPasswordForm() {
  const { t, href } = useI18n();
  const router = useRouter();
  const { session, ready } = useAuth();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = passwordStrength(password);

  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") { try { sessionStorage.setItem("migrahelp.web.recovery", "1"); } catch { /* ignore */ } }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  function finish(notice?: string) {
    try { sessionStorage.removeItem("migrahelp.web.recovery"); } catch { /* ignore */ }
    if (notice) postNotice(notice);
    router.replace(href("/profile"));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!strength.meetsMinimum || busy) return;
    setBusy(true); setError(null);
    try {
      const { error } = await supabase().auth.updateUser({ password });
      if (error) throw error;
      finish("Пароль обновлён.");
    } catch (caught) { setError(friendlyError(caught)); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto w-full max-w-[520px] space-y-4 px-5 py-8 md:py-14">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t("Придумайте новый пароль")}</h1>
        {session && <button type="button" onClick={() => finish()} className="text-[15px] font-semibold text-brand">{t("Позже")}</button>}
      </div>
      {!ready ? (
        <Loader2 className="mx-auto animate-spin text-slate" />
      ) : !session ? (
        <div className="space-y-3">
          <Banner tone="error">{t("Ссылка для смены пароля устарела или открыта в другом браузере. Запросите новое письмо или введите код из письма.")}</Banner>
          <Link href={`${href("/login")}?mode=reset`} className="inline-flex h-11 items-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">{t("Восстановление пароля")}</Link>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <p className="text-[14px] text-slate">{t("Используйте не меньше 8 символов, буквы и цифры.")}</p>
          <div className="flex h-[52px] items-center gap-3 rounded-2xl border border-line bg-card px-3.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
            <Lock size={17} className="text-slate" aria-hidden />
            <label htmlFor="new-password" className="sr-only">{t("Новый пароль")}</label>
            <input id="new-password" autoFocus type={show ? "text" : "password"} autoComplete="new-password" value={password}
              placeholder={t("Новый пароль")} onChange={(event) => setPassword(event.target.value)} className="h-full w-full bg-transparent text-[16px] outline-none" />
            <button type="button" onClick={() => setShow((value) => !value)} className="text-slate" aria-label={t(show ? "Скрыть пароль" : "Показать пароль")}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <StrengthBar password={password} />
          {error && <Banner tone="error">{t(error)}</Banner>}
          <button type="submit" disabled={!strength.meetsMinimum || busy}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[16px] font-bold text-white disabled:opacity-40">
            {busy && <Loader2 size={18} className="animate-spin" />}{t("Сохранить пароль")}
          </button>
        </form>
      )}
    </div>
  );
}
