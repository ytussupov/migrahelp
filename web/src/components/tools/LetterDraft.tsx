"use client";

import { Copy, FileText, Loader2, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, inputClass, Notice, PageHeader } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { callFunction } from "@/lib/supabase";
import { PremiumLockedCard, usePremiumLock } from "./shared";

const LANGUAGES = ["Қазақша", "Русский"];

/** DocumentDraftView: AI letter draft through the `generate-letter` Edge Function. */
export function LetterDraft() {
  const { t, href } = useI18n();
  const { user } = useAuth();
  const premium = usePremiumLock();
  const [purpose, setPurpose] = useState(() => t("Запросить разъяснение по оформлению документов"));
  const [authority, setAuthority] = useState("");
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  const generate = async () => {
    if (!user) { setError("Войдите в аккаунт, чтобы использовать генератор."); return; }
    setBusy(true);
    setError(null);
    try {
      const result = await callFunction<{ draft?: string }>("generate-letter", {
        purpose: purpose.slice(0, 1_200), authority: authority.slice(0, 200), language: language === "Қазақша" ? "kk" : "ru",
      });
      if (!result.draft) throw new Error("Не удалось подготовить черновик. Попробуйте ещё раз.");
      setDraft(result.draft);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally { setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(draft); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };

  return (
    <>
      <PageHeader title={t("Генератор заявления")} />
      {premium.locked ? <PremiumLockedCard feature="templates" icon={FileText} /> : (
        <>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void generate(); }}>
            <Card className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Сведения для черновика")}</p>
              <input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={200}
                placeholder={t("Кому (госорган или организация)")} aria-label={t("Кому (госорган или организация)")} className={inputClass} />
              <textarea value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={1200} rows={4}
                placeholder={t("Что хотите попросить или уточнить")} aria-label={t("Что хотите попросить или уточнить")} className={inputClass + " h-auto py-2.5"} />
              <label className="flex items-center justify-between gap-3 text-[15px]">{t("Язык")}
                <select value={language} onChange={(event) => setLanguage(event.target.value)} className={inputClass + " w-auto"}>
                  {LANGUAGES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
            </Card>
            <Button type="submit" disabled={busy || !purpose.trim()} className="w-full">
              {busy && <Loader2 size={17} className="animate-spin" />}{t(busy ? "Готовлю текст…" : "Создать черновик")}
            </Button>
            <p className="text-[12px] text-slate">{t("Отправляя запрос, вы передаёте цель обращения и выбранные поля профиля серверу MigraHelp и провайдеру AI. Не вводите номера документов и лишние персональные данные.")}</p>
          </form>

          {error && (
            <div role="alert">
              <Notice tone="red">
                <p className="font-semibold">{t("Не удалось подготовить черновик")}</p>
                <p>{t(error)}</p>
                {!user && <Link href={href("/profile")} className="mt-1 inline-block font-semibold text-brand">{t("Войти")}</Link>}
              </Notice>
            </div>
          )}

          {draft && (
            <Card className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Черновик · проверьте перед отправкой")}</p>
              <pre className="whitespace-pre-wrap font-sans text-[14px] leading-relaxed">{draft}</pre>
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" onClick={copy}><Copy size={16} />{t(copied ? "Скопировано" : "Скопировать")}</Button>
                {canShare && (
                  <Button variant="soft" onClick={() => { void navigator.share({ text: draft }).catch(() => undefined); }}><Share2 size={16} />{t("Поделиться / сохранить текст")}</Button>
                )}
              </div>
            </Card>
          )}
        </>
      )}
      <p className="text-[12px] text-slate">{t("AI создаёт только проект текста. Он не является официальной формой, не отправляет заявление и не заменяет проверку требований адресатом. Подпись и подачу выполните через указанный государственный сервис.")}</p>
    </>
  );
}
