"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { safeNext } from "@/components/account/AuthForm";
import { postNotice } from "@/components/account/notice";
import { DEFAULT_LANG, isLang, type Lang } from "@/i18n/config";
import { format, loadMessages } from "@/i18n/translate";
import { trackAuth } from "@/lib/growth";
import { supabase } from "@/lib/supabase";

/**
 * Finishes Google / Apple sign-in and email links (sign-up confirmation, password recovery):
 * exchanges the PKCE code for a session and returns to `next` (a /<lang>/… path).
 */
function Callback() {
  const params = useSearchParams();
  const router = useRouter();
  const [failure, setFailure] = useState<{ text: string; retry: string; login: string } | null>(null);

  useEffect(() => {
    const segment = (params.get("next") ?? "").split("/")[1];
    const savedLang = document.cookie.match(/(?:^|; )lang=([^;]+)/)?.[1];
    const lang: Lang = isLang(segment) ? segment : isLang(savedLang) ? savedLang : DEFAULT_LANG;
    const next = safeNext(params.get("next"), `/${lang}/profile`);
    const recovery = next.includes("/reset-password");

    async function run() {
      const client = supabase();
      const code = params.get("code");
      // The client finishes the PKCE exchange on its own while initialising (detectSessionInUrl).
      let { data: { session } } = await client.auth.getSession();
      if (!session && code && !params.get("error")) {
        const exchanged = await client.auth.exchangeCodeForSession(code);
        session = exchanged.data.session;
      }
      if (session) {
        // OAuth sign-in / email confirmation: "signup" for a just-created account, else "login" (deduplicated).
        if (!recovery) trackAuth(session.user, String(session.user.app_metadata?.provider ?? "email"));
        if (recovery) { try { sessionStorage.setItem("migrahelp.web.recovery", "1"); } catch { /* ignore */ } }
        else if (next.endsWith("/profile")) {
          const provider = session.user.app_metadata?.provider;
          if (provider === "google") postNotice("Вход через Google выполнен.");
          else if (provider === "email" && code) postNotice("Электронная почта подтверждена. Вы вошли в аккаунт.");
        }
        router.replace(next);
        return;
      }
      const messages = await loadMessages(lang);
      setFailure({
        text: format(messages, "Не удалось завершить вход. Откройте ссылку в том же браузере, где начинали вход, или введите код из письма."),
        retry: format(messages, "Повторить вход"),
        login: `/${lang}/login${recovery ? "?mode=reset" : ""}`,
      });
    }
    void run();
  }, [params, router]);

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-6 text-center">
      {failure ? (
        <div className="max-w-sm space-y-4">
          <p className="text-[15px] text-ink">{failure.text}</p>
          <a href={failure.login} className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-[15px] font-semibold text-white">{failure.retry}</a>
        </div>
      ) : (
        <Loader2 className="animate-spin text-brand" size={28} aria-label="Loading" />
      )}
    </main>
  );
}

export default function AuthCallbackPage() {
  return <Suspense><Callback /></Suspense>;
}
