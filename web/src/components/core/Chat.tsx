"use client";

import {
  ArrowUp, ArrowUpRight, Building, Copy, Flag, Hand, History, Info, MessageSquareText, MessagesSquare, Paperclip, Sparkles, SquarePen, Undo2, UserRound,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "@/lib/supabase";
import {
  type AppConfigPayload, cachedAppConfig, type ConversationSummary, fetchConversationMessages, fetchConversations, fetchDocuments,
  friendlyMessage, loadAppConfig, providerLabel, reportAIMessage, type VaultDocument,
} from "./backend";
import { Modal } from "./Modal";

type Message = { id: string; sender: "user" | "assistant"; text: string };

const CONVERSATION_KEY = "migrahelp.ai.conversation.id";
const CONVERSATION_OWNER_KEY = "migrahelp.ai.conversation.owner";
const CONSENT_KEY = "migrahelp.ai.consent.provider";
const WELCOME = "Я MigraAI. Могу помочь с переездом, документами и адаптацией. Ответы носят информационный характер: важные требования проверяйте по официальным источникам.";
const NEW_CHAT = "Новый диалог. Чем помочь?";
const STARTER_PROMPTS = [
  "Какие документы нужны после приезда в Казахстан?",
  "Как получить ИИН иностранцу?",
  "Как открыть счёт в банке нерезиденту?",
];
const REPORT_REASONS = [
  ["inaccurate", "Неточная информация"], ["offensive", "Оскорбительный контент"], ["unsafe", "Опасный совет"], ["other", "Другое"],
] as const;
const LIMIT_PREFIX = "Лимит AI-запросов";

const read = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** MigraAI chat, ported from ChatView.swift (streaming Edge Function `migra-ai`, history, consent, reports). */
export function Chat() {
  const { t, href, lang } = useI18n();
  const { user, ready } = useAuth();
  const [messages, setMessages] = useState<Message[]>(() => [{ id: "welcome", sender: "assistant", text: t(WELCOME) }]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [conversationID, setConversationIDState] = useState("");
  const [config, setConfig] = useState<AppConfigPayload | null>(null);
  const [consentedProvider, setConsentedProviderState] = useState("");
  const [showConsent, setShowConsent] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmNewChat, setConfirmNewChat] = useState(false);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedDocumentID, setSelectedDocumentID] = useState("");
  const [messageToReport, setMessageToReport] = useState<string | null>(null);
  const [reportThanks, setReportThanks] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  const provider = config?.ai ?? null;
  const label = providerLabel(provider, t("AI-провайдер"));
  const hasConsent = !!provider && consentedProvider === provider.id;
  const signedIn = !!user;

  const setConversationID = useCallback((value: string) => { setConversationIDState(value); write(CONVERSATION_KEY, value); }, []);
  const setConsentedProvider = (value: string) => { setConsentedProviderState(value); write(CONSENT_KEY, value); };

  useEffect(() => {
    setConfig(cachedAppConfig());
    setConsentedProviderState(read(CONSENT_KEY));
    void loadAppConfig().then((value) => { if (value) setConfig(value); });
  }, []);

  // Restore the saved conversation for this account; a different (or no) account must not reuse it.
  useEffect(() => {
    if (!ready) return;
    const owner = user?.id ?? "";
    let id = read(CONVERSATION_KEY);
    if (read(CONVERSATION_OWNER_KEY) !== owner) { id = ""; write(CONVERSATION_KEY, ""); write(CONVERSATION_OWNER_KEY, owner); }
    setConversationIDState(id);
    setSelectedDocumentID("");
    setLimitReached(false);
    if (!user) { setDocuments([]); setMessages([{ id: "welcome", sender: "assistant", text: t(WELCOME) }]); return; }
    // Results that arrive after an account switch belong to the previous account.
    let cancelled = false;
    void fetchDocuments(user.id).then((value) => { if (!cancelled) setDocuments(value); });
    if (id) {
      fetchConversationMessages(user.id, id).then((stored) => {
        if (cancelled) return;
        const restored = stored.filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({ id: m.id, sender: m.role as Message["sender"], text: m.content }));
        if (restored.length) setMessages([{ id: "welcome", sender: "assistant", text: t(WELCOME) }, ...restored]);
      }).catch(() => { if (!cancelled) setConversationID(""); });
    } else {
      setMessages([{ id: "welcome", sender: "assistant", text: t(WELCOME) }]);
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const updateAnswer = (id: string, change: (text: string) => string) =>
    setMessages((current) => current.map((m) => (m.id === id ? { ...m, text: change(m.text) } : m)));

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || streaming || !user) return;
    let currentConfig = config;
    if (!currentConfig?.ai) {
      // The consent must name the real provider, so load the server configuration first.
      currentConfig = await loadAppConfig();
      setConfig(currentConfig);
      if (!currentConfig?.ai) { setErrorMessage("MigraAI временно недоступен. Попробуйте позже."); return; }
    }
    if (read(CONSENT_KEY) !== currentConfig.ai.id) { setPendingPrompt(text); setShowConsent(true); return; }

    const answerID = uid();
    setMessages((current) => [...current, { id: uid(), sender: "user", text }, { id: answerID, sender: "assistant", text: "" }]);
    setDraft("");
    setStreaming(true);
    setLimitReached(false);
    try {
      const { data } = await supabase().auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Сессия истекла. Войдите снова.");
      const body: Record<string, unknown> = { message: text };
      if (conversationID) body.conversation_id = conversationID;
      if (selectedDocumentID) body.document_ids = [selectedDocumentID];
      const response = await fetch(`${SUPABASE_URL}/functions/v1/migra-ai`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) {
        const detail = friendlyMessage((await response.text()).slice(0, 4000), response.status);
        updateAnswer(answerID, () => t(detail));
        if (detail.includes(LIMIT_PREFIX)) setLimitReached(true);
        return;
      }
      const serverConversation = response.headers.get("x-migrahelp-conversation-id");
      if (serverConversation) { setConversationID(serverConversation); write(CONVERSATION_OWNER_KEY, user.id); }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let received = false;
      for (;;) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let event: { type?: string; delta?: string; message?: string };
          try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (event.type === "response.output_text.delta" && event.delta) { const delta = event.delta; received = true; updateAnswer(answerID, (current) => current + delta); }
          if (event.type === "error" && event.message) throw Object.assign(new Error(event.message), { server: true });
        }
        if (done) break;
      }
      // A stream that closes without text would leave the "searching" placeholder spinning forever.
      if (!received) throw new Error("empty stream");
      setHistoryVersion((v) => v + 1);
    } catch (error) {
      const server = error instanceof Error && (error as Error & { server?: boolean }).server;
      updateAnswer(answerID, () => t(server ? (error as Error).message : "Не удалось получить ответ. Проверьте подключение и попробуйте снова."));
    } finally {
      setStreaming(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, conversationID, selectedDocumentID, streaming, user, t]);

  const newChat = () => {
    setConversationID("");
    setMessages([{ id: uid(), sender: "assistant", text: t(NEW_CHAT) }]);
    setConfirmNewChat(false);
    setLimitReached(false);
  };

  const openConversation = async (item: ConversationSummary) => {
    if (!user) return;
    try {
      const stored = await fetchConversationMessages(user.id, item.id);
      setConversationID(item.id);
      write(CONVERSATION_OWNER_KEY, user.id);
      const restored = stored.filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ id: m.id, sender: m.role as Message["sender"], text: m.content }));
      setMessages(restored.length ? restored : [{ id: uid(), sender: "assistant", text: t("В этом диалоге пока нет сообщений.") }]);
      setShowHistory(false);
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : String(error)); }
  };

  const report = async (reason: string) => {
    const text = messageToReport;
    setMessageToReport(null);
    if (!text || !user) return;
    try { await reportAIMessage(user.id, conversationID || null, text, reason); setReportThanks(true); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : String(error)); }
  };

  const hasUserMessage = messages.some((m) => m.sender === "user");
  const canSend = signedIn && !streaming && draft.trim().length > 0;
  const statusTitle = signedIn ? "Защищённое соединение" : "Войдите для консультации";

  return (
    // Phones: fill the dynamic viewport below the header (and above the tab bar when signed in), so the composer
    // stays on screen; the keyboard shrinks the viewport on Android (interactive-widget=resizes-content).
    <div className={`mx-auto flex w-full max-w-6xl gap-4 md:h-[calc(100dvh-6.5rem)] md:px-6 md:pt-6 ${signedIn
      ? "h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-3.5rem-env(safe-area-inset-bottom))] has-[textarea:focus]:h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]"
      : "h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]"}`}>
      {signedIn && (
        <aside className="hidden w-72 shrink-0 flex-col overflow-hidden rounded-2xl bg-card lg:flex" aria-label={t("История диалогов")}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-[15px] font-bold">{t("История диалогов")}</h2>
            <button type="button" onClick={() => setConfirmNewChat(true)} aria-label={t("Новый диалог")} className="grid size-8 place-items-center rounded-full text-brand hover:bg-brand-soft"><SquarePen size={16} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            <ConversationList userID={user.id} activeID={conversationID} version={historyVersion} onSelect={openConversation} />
          </div>
        </aside>
      )}

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas md:rounded-2xl md:bg-card" aria-label="MigraAI">
        <header className="flex items-center gap-3 border-b border-line bg-card px-4 py-3 md:px-5">
          <span className="grid size-11 place-items-center rounded-[15px] bg-brand text-white"><Sparkles size={20} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[17px] font-bold">MigraAI</h1>
            <p className="flex items-center gap-1.5 text-[11px] text-slate">
              <span className={`size-[7px] rounded-full ${signedIn ? "bg-emerald" : "bg-amber"}`} />{t(statusTitle)}
            </p>
          </div>
          {signedIn && (
            <button type="button" onClick={() => setShowHistory(true)} aria-label={t("История диалогов")} className="grid size-11 place-items-center rounded-full bg-canvas lg:hidden"><History size={17} aria-hidden /></button>
          )}
          <button type="button" onClick={() => setConfirmNewChat(true)} aria-label={t("Новый диалог")} className="grid size-11 place-items-center rounded-full bg-canvas"><SquarePen size={17} aria-hidden /></button>
        </header>

        <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-4 pb-4 md:px-6" aria-live="polite">
          <p className="pt-4 text-center text-[11px] font-medium text-slate">{t("MigraHelp · AI-консультант")}</p>
          {messages.map((message) => (
            <Bubble key={message.id} message={message} onReport={() => setMessageToReport(message.text)} canReport={signedIn} />
          ))}
          {signedIn && !hasUserMessage && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-slate">{t("Попробуйте спросить")}</p>
              <div className="grid gap-2 md:grid-cols-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button key={prompt} type="button" disabled={streaming} onClick={() => void send(t(prompt))}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-[14px] bg-card p-3 text-left text-[14px] font-medium hover:bg-brand-soft md:bg-canvas md:text-[13px]">
                    {t(prompt)}<ArrowUpRight size={13} className="shrink-0 text-brand" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {limitReached && (
            <Notice tone="brand">
              <p className="font-semibold">MigraHelp Premium · {t("Безлимитный ИИ-помощник")}</p>
              <Link href={href("/premium")} className="font-bold text-brand">{t("Подробнее  →")}</Link>
            </Notice>
          )}
          <div className="flex gap-2 rounded-[14px] bg-card p-3 md:bg-canvas">
            <Info size={16} className="mt-0.5 shrink-0 text-brand" />
            <div className="space-y-1.5 text-[11px] text-slate">
              <p>{t("Ответы готовит AI-провайдер %@. Вопрос и выбранные поля документов передаются серверу MigraHelp и этому провайдеру. AI может ошибаться; не отправляйте паспортные номера и секретные данные.", label)}</p>
              {hasConsent && (
                <button type="button" onClick={() => setConsentedProvider("")} className="font-semibold text-brand">{t("Отозвать согласие на передачу данных")}</button>
              )}
            </div>
          </div>
          {ready && !signedIn && (
            <Link href={`/${lang}/login?next=${encodeURIComponent(href("/chat"))}`}
              className="flex items-center justify-center gap-2 rounded-[14px] bg-brand p-3.5 text-[13px] font-semibold text-white">
              <UserRound size={16} />{t("Войти и начать консультацию")}
            </Link>
          )}
        </div>

        {errorMessage && (
          <div className="px-4 pb-2 md:px-6">
            <Notice tone="red">
              <span>{t(errorMessage)}</span>{" "}
              <button type="button" className="font-semibold text-brand" onClick={() => setErrorMessage(null)}>{t("Понятно")}</button>
            </Notice>
          </div>
        )}

        {signedIn && documents.length > 0 && (
          <div className="flex items-center gap-2 border-t border-line bg-card px-4 pt-2 md:px-6">
            <label className="inline-flex max-w-[60%] items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-[11px] font-semibold text-brand">
              <Paperclip size={13} className="shrink-0" />
              <span className="sr-only">{t("Добавить документ")}</span>
              <select value={selectedDocumentID} onChange={(event) => setSelectedDocumentID(event.target.value)}
                className="min-w-0 truncate bg-transparent outline-none">
                <option value="">{t("Добавить документ")}</option>
                {documents.map((document) => <option key={document.id} value={document.id}>{document.name}</option>)}
              </select>
            </label>
            {selectedDocumentID && <span className="truncate text-[10px] text-slate">{t("Передаются только распознанные поля")}</span>}
          </div>
        )}
        <form className="sticky bottom-0 flex items-end gap-2.5 border-t border-line bg-card px-4 py-2.5 md:border-t-0 md:px-6 md:py-3" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
          <label className="sr-only" htmlFor="chat-input">{t("Напишите ваш вопрос…")}</label>
          <textarea id="chat-input" rows={1} value={draft} disabled={streaming || !signedIn}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft); } }}
            placeholder={t("Напишите ваш вопрос…")}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] bg-canvas px-4 py-3 text-[16px] outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60 md:text-[15px] [field-sizing:content]" />
          <button type="submit" disabled={!canSend} aria-label={t("Отправить")}
            className={`grid size-11 shrink-0 place-items-center rounded-full text-white transition ${canSend || streaming ? "bg-brand" : "bg-gray-400/60"}`}>
            {streaming ? <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <ArrowUp size={17} strokeWidth={2.75} />}
          </button>
        </form>
      </section>

      <Modal open={showHistory} onClose={() => setShowHistory(false)} title={t("История диалогов")} closeLabel={t("Закрыть")}>
        {user && <ConversationList userID={user.id} activeID={conversationID} version={historyVersion} onSelect={openConversation} />}
      </Modal>

      <Modal open={confirmNewChat} onClose={() => setConfirmNewChat(false)} title={t("Начать новый диалог?")} closeLabel={t("Закрыть")}>
        <div className="flex gap-2">
          <Button variant="danger" className="flex-1" onClick={newChat}>{t("Новый чат")}</Button>
          <Button variant="soft" className="flex-1" onClick={() => setConfirmNewChat(false)}>{t("Отмена")}</Button>
        </div>
      </Modal>

      <Modal open={messageToReport !== null} onClose={() => setMessageToReport(null)} title={t("Что не так с ответом?")} closeLabel={t("Закрыть")}>
        <p className="mb-3 text-[13px] text-slate">{t("Жалоба и текст ответа будут отправлены команде MigraHelp для проверки.")}</p>
        <div className="grid gap-2">
          {REPORT_REASONS.map(([reason, title]) => (
            <button key={reason} type="button" onClick={() => void report(reason)} className="h-11 rounded-xl bg-card text-[15px] font-semibold text-red-600">{t(title)}</button>
          ))}
          <button type="button" onClick={() => setMessageToReport(null)} className="h-11 rounded-xl bg-card text-[15px] font-semibold text-brand">{t("Отмена")}</button>
        </div>
      </Modal>

      <Modal open={reportThanks} onClose={() => setReportThanks(false)} title={t("Спасибо за сигнал")} closeLabel={t("Закрыть")}>
        <p className="mb-4 text-[14px] text-slate">{t("Мы проверим ответ и улучшим MigraAI.")}</p>
        <Button className="w-full" onClick={() => setReportThanks(false)}>{t("Готово")}</Button>
      </Modal>

      <Modal open={showConsent} onClose={() => { setShowConsent(false); setPendingPrompt(null); }} locked>
        <div className="space-y-4">
          <span className="grid size-14 place-items-center rounded-[17px] bg-brand text-white"><Sparkles size={26} /></span>
          <h2 className="text-[23px] font-bold tracking-tight">{t("Передача данных AI-провайдеру")}</h2>
          <p className="text-[14px] text-slate">{t("Чтобы ответить, MigraAI отправляет данные стороннему AI-провайдеру %@.", label)}</p>
          <div className="space-y-3 rounded-2xl bg-card p-3.5">
            <ConsentRow icon={MessageSquareText} title={t("Что передаётся")} detail={t("Текст вопроса, последние сообщения диалога, страна и город из профиля и поля документа, который вы сами прикрепите.")} />
            <ConsentRow icon={Building} title={t("Кому")} detail={t("Серверу MigraHelp (Supabase) и %@ для генерации ответа.", label)} />
            <ConsentRow icon={Hand} title={t("Чего не передаём")} detail={t("Номера документов и ФИО из распознанных документов удаляются до отправки.")} />
            <ConsentRow icon={Undo2} title={t("Отзыв")} detail={t("Согласие можно отозвать в чате в любой момент.")} />
          </div>
          <Button className="h-[52px] w-full text-base font-bold" onClick={() => {
            const prompt = pendingPrompt;
            setConsentedProvider(provider?.id ?? "");
            setShowConsent(false);
            setPendingPrompt(null);
            if (prompt) setTimeout(() => void send(prompt), 0);
          }}>{t("Разрешить и продолжить")}</Button>
          <button type="button" className="w-full text-[15px] font-semibold text-brand" onClick={() => { setShowConsent(false); setPendingPrompt(null); }}>{t("Не сейчас")}</button>
        </div>
      </Modal>
    </div>
  );
}

function ConsentRow({ icon: Icon, title, detail }: { icon: typeof Info; title: string; detail: string }) {
  return (
    <div className="flex gap-2.5">
      <Icon size={18} className="mt-0.5 w-[22px] shrink-0 text-brand" />
      <div><p className="text-[13px] font-semibold">{title}</p><p className="text-xs text-slate">{detail}</p></div>
    </div>
  );
}

function Bubble({ message, onReport, canReport }: { message: Message; onReport: () => void; canReport: boolean }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const isUser = message.sender === "user";
  return (
    <div className={`group flex items-end gap-2 ${isUser ? "justify-end pl-9" : "pr-6"}`}>
      {!isUser && <span className="grid size-[27px] shrink-0 place-items-center rounded-full bg-brand text-white"><Sparkles size={12} strokeWidth={2.75} /></span>}
      <div className={`flex max-w-[min(100%,44rem)] flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
        <div className={`whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-3 text-[15px] leading-relaxed ${isUser ? "bg-brand text-white" : "bg-card md:bg-canvas"}`}>
          {!message.text && !isUser
            ? <span className="flex items-center gap-2 text-xs text-slate"><span className="size-3.5 animate-spin rounded-full border-2 border-slate/40 border-t-transparent" />{t("Ищу информацию…")}</span>
            : message.text}
        </div>
        {message.text && (
          <div className="flex gap-1 opacity-100 transition-opacity pointer-fine:md:opacity-0 pointer-fine:md:group-hover:opacity-100 pointer-fine:md:group-focus-within:opacity-100">
            <button type="button" onClick={() => { void navigator.clipboard?.writeText(message.text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); }}
              className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-slate pointer-coarse:min-h-11 pointer-coarse:px-3 pointer-coarse:text-[12px] hover:bg-black/5 dark:hover:bg-white/10">
              <Copy size={12} />{copied ? t("Скопировано") : t("Скопировать")}
            </button>
            {!isUser && canReport && message.id !== "welcome" && (
              <button type="button" onClick={onReport} className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-red-600 pointer-coarse:min-h-11 pointer-coarse:px-3 pointer-coarse:text-[12px] hover:bg-red-600/10">
                <Flag size={12} />{t("Пожаловаться на ответ")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ConversationList({ userID, activeID, version, onSelect }: {
  userID: string; activeID: string; version: number; onSelect: (item: ConversationSummary) => void;
}) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchConversations(userID).then((value) => { if (!cancelled) setItems(value); })
      .catch((reason: unknown) => { if (!cancelled) { setError(reason instanceof Error ? reason.message : String(reason)); setItems([]); } });
    return () => { cancelled = true; };
  }, [userID, version]);
  if (items === null) return <p className="p-4 text-center text-[13px] text-slate">{t("Загружаю историю…")}</p>;
  if (error) return <p className="p-4 text-[13px] text-red-600">{error}</p>;
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 p-6 text-center">
        <MessagesSquare size={28} className="text-brand" />
        <p className="text-[15px] font-semibold">{t("История пока пуста")}</p>
        <p className="text-xs text-slate">{t("После консультации диалог появится здесь.")}</p>
      </div>
    );
  }
  const formatter = new Intl.DateTimeFormat(lang === "zh" ? "zh-Hans" : lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onSelect(item)}
            className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors ${item.id === activeID ? "bg-brand-soft" : "hover:bg-black/5 dark:hover:bg-white/5"}`}>
            <p className="line-clamp-2 text-[14px] font-semibold">{item.title}</p>
            <p className="text-[11px] text-slate">{formatter.format(new Date(item.updated_at))}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}
