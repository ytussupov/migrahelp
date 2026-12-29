"use client";

import { track } from "@vercel/analytics";
import { CheckCircle2, Flag, Loader2, LogIn, ThumbsUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { ANSWER_COLUMNS, communityErrorKey, formatDate, sortAnswers, type CommunityAnswer } from "@/lib/community";
import { supabase } from "@/lib/supabase";

const REASONS: [string, string][] = [
  ["spam", "Спам или реклама"],
  ["fraud", "Мошенничество"],
  ["abuse", "Оскорбления"],
  ["personal_data", "Личные данные"],
  ["other", "Другое"],
];

/** Flag a question or answer; three reports from different users hide it until moderation. */
export function ReportButton({ targetType, targetId }: { targetType: "question" | "answer"; targetId: string }) {
  const { t, href } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function report(reason: string) {
    setBusy(true);
    const { error } = await supabase().from("community_reports").insert({ target_type: targetType, target_id: targetId, reason });
    setBusy(false);
    setOpen(false);
    setStatus(error ? t(communityErrorKey(error)) : t("Спасибо, модераторы проверят запись."));
  }

  if (status) return <span className="text-[12px] text-slate" role="status">{status}</span>;
  if (!open) {
    return (
      <button type="button" className="inline-flex h-11 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-slate hover:text-red-600 md:h-8"
        onClick={() => (user ? setOpen(true) : router.push(`${href("/login")}?next=${encodeURIComponent(window.location.pathname)}`))}>
        <Flag size={13} aria-hidden />{t("Пожаловаться")}
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("Причина жалобы")}>
      {REASONS.map(([value, label]) => (
        <button key={value} type="button" disabled={busy} onClick={() => void report(value)}
          className="inline-flex h-11 items-center rounded-full border border-line px-3 text-[12px] font-semibold hover:border-red-500/50 hover:text-red-600 disabled:opacity-50 md:h-8">
          {t(label)}
        </button>
      ))}
      <button type="button" onClick={() => setOpen(false)} className="h-11 px-2 text-[12px] font-semibold text-slate md:h-8">{t("Отмена")}</button>
    </div>
  );
}

/** Report / delete controls for the question itself. */
export function QuestionActions({ questionId, ownerId }: { questionId: string; ownerId: string }) {
  const { t, href } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const isOwner = user?.id === ownerId;

  async function remove() {
    if (!window.confirm(t("Удалить вопрос вместе со всеми ответами?"))) return;
    setBusy(true);
    const { error } = await supabase().from("community_questions").delete().eq("id", questionId);
    setBusy(false);
    if (error) { window.alert(t(communityErrorKey(error))); return; }
    router.push(href("/community"));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isOwner ? (
        <button type="button" disabled={busy} onClick={() => void remove()}
          className="inline-flex h-11 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-slate hover:text-red-600 disabled:opacity-50 md:h-8">
          <Trash2 size={13} aria-hidden />{t("Удалить")}
        </button>
      ) : (
        <ReportButton targetType="question" targetId={questionId} />
      )}
    </div>
  );
}

function AnswerItem({ answer, questionOwnerId, voted, onVote, onAccept, onDelete }: {
  answer: CommunityAnswer; questionOwnerId: string; voted: boolean;
  onVote: () => void; onAccept: () => void; onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isOwner = user?.id === answer.owner_id;
  const canAccept = user?.id === questionOwnerId && !isOwner;
  return (
    <li id={`answer-${answer.id}`} className={`space-y-2 rounded-2xl bg-card p-4 md:p-5 ${answer.is_accepted ? "ring-2 ring-emerald-500/60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate">
        <span className="font-semibold text-ink/85">{answer.author_name || t("Участник")}</span>
        <span aria-hidden>·</span>
        <time dateTime={answer.created_at}>{formatDate(answer.created_at, lang)}</time>
        {answer.is_accepted && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={13} aria-hidden />{t("Лучший ответ")}
          </span>
        )}
      </div>
      <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{answer.body}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={onVote} disabled={isOwner} aria-pressed={voted}
          className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors disabled:opacity-50 md:h-8 ${
            voted ? "border-brand bg-brand-soft text-brand" : "border-line text-ink/80 hover:border-brand/40 hover:text-brand"}`}
          aria-label={t("Полезно")}>
          <ThumbsUp size={14} aria-hidden />{t("Полезно")} {answer.vote_count > 0 && <span>{answer.vote_count}</span>}
        </button>
        {canAccept && (
          <button type="button" onClick={onAccept}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold text-ink/80 hover:border-emerald-500/50 hover:text-emerald-600 md:h-8">
            <CheckCircle2 size={14} aria-hidden />{t(answer.is_accepted ? "Снять отметку" : "Отметить лучшим")}
          </button>
        )}
        {isOwner ? (
          <button type="button" onClick={onDelete} className="inline-flex h-11 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-slate hover:text-red-600 md:h-8">
            <Trash2 size={13} aria-hidden />{t("Удалить")}
          </button>
        ) : (
          <ReportButton targetType="answer" targetId={answer.id} />
        )}
      </div>
    </li>
  );
}

/** Answers list (server-rendered initial data) with voting, accepting, reporting and the answer form. */
export function QuestionThread({ questionId, questionOwnerId, initialAnswers }: { questionId: string; questionOwnerId: string; initialAnswers: CommunityAnswer[] }) {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const [answers, setAnswers] = useState(initialAnswers);
  const [votes, setVotes] = useState<Set<string>>(new Set());
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answerIds = answers.map((answer) => answer.id).join(",");
  useEffect(() => {
    if (!user || !answerIds) { setVotes(new Set()); return; }
    let cancelled = false;
    supabase().from("community_votes").select("answer_id").in("answer_id", answerIds.split(","))
      .then(({ data }) => { if (!cancelled) setVotes(new Set((data ?? []).map((row) => row.answer_id as string))); });
    return () => { cancelled = true; };
  }, [user, answerIds]);

  const loginHref = `${href("/login")}?next=${encodeURIComponent(href(`/community/${questionId}`))}`;

  async function vote(answer: CommunityAnswer) {
    if (!user) { window.location.href = loginHref; return; }
    const voted = votes.has(answer.id);
    const delta = voted ? -1 : 1;
    const apply = (sign: number) => {
      setVotes((current) => { const next = new Set(current); if (sign * delta > 0) next.add(answer.id); else next.delete(answer.id); return next; });
      setAnswers((current) => current.map((item) => item.id === answer.id ? { ...item, vote_count: Math.max(0, item.vote_count + sign * delta) } : item));
    };
    apply(1);
    const client = supabase();
    const { error: voteError } = voted
      ? await client.from("community_votes").delete().eq("answer_id", answer.id).eq("owner_id", user.id)
      : await client.from("community_votes").insert({ answer_id: answer.id });
    if (voteError && voteError.code !== "23505") { apply(-1); setError(t(communityErrorKey(voteError))); }
  }

  async function accept(answer: CommunityAnswer) {
    const value = !answer.is_accepted;
    const { error: rpcError } = await supabase().rpc("community_accept_answer", { p_answer_id: answer.id, p_accept: value });
    if (rpcError) { setError(t(communityErrorKey(rpcError))); return; }
    setAnswers((current) => sortAnswers(current.map((item) => ({ ...item, is_accepted: item.id === answer.id ? value : false }))));
  }

  async function remove(answer: CommunityAnswer) {
    if (!window.confirm(t("Удалить ваш ответ?"))) return;
    const { error: deleteError } = await supabase().from("community_answers").delete().eq("id", answer.id);
    if (deleteError) { setError(t(communityErrorKey(deleteError))); return; }
    setAnswers((current) => current.filter((item) => item.id !== answer.id));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || body.trim().length < 2) return;
    setBusy(true);
    setError(null);
    const { data, error: insertError } = await supabase().from("community_answers")
      .insert({ question_id: questionId, body: body.trim() }).select(ANSWER_COLUMNS).single();
    setBusy(false);
    if (insertError || !data) { setError(t(communityErrorKey(insertError))); return; }
    track("community_answer_created");
    setAnswers((current) => [...current, data as CommunityAnswer]);
    setBody("");
  }

  return (
    <section className="space-y-4" aria-labelledby="answers-title">
      <h2 id="answers-title" className="text-lg font-bold tracking-tight md:text-xl">
        {answers.length > 0 ? t("Ответы: %lld", answers.length) : t("Ответов пока нет")}
      </h2>
      {answers.length === 0 && <p className="text-[14px] text-slate">{t("Если вы сталкивались с такой ситуацией — поделитесь опытом первым.")}</p>}
      <ul className="space-y-3">
        {answers.map((answer) => (
          <AnswerItem key={answer.id} answer={answer} questionOwnerId={questionOwnerId} voted={votes.has(answer.id)}
            onVote={() => void vote(answer)} onAccept={() => void accept(answer)} onDelete={() => void remove(answer)} />
        ))}
      </ul>
      {error && <p role="alert" className="text-[14px] font-medium text-red-600">{error}</p>}
      {ready && user ? (
        <form onSubmit={(event) => void submit(event)} className="space-y-2 rounded-2xl bg-card p-4 md:p-5">
          <label htmlFor="answer-body" className="text-[15px] font-bold">{t("Ваш ответ")}</label>
          <textarea id="answer-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={3000} rows={4} required
            className={`${inputClass} h-auto py-2.5`} placeholder={t("Расскажите, как это было у вас. Не публикуйте номера документов и телефоны.")} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-slate">{body.length}/3000</span>
            <Button type="submit" disabled={busy || body.trim().length < 2}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden />}{t("Ответить")}</Button>
          </div>
        </form>
      ) : (
        <Link href={loginHref} className="flex items-center justify-center gap-2 rounded-2xl bg-card p-4 text-[15px] font-semibold text-brand hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
          <LogIn size={17} aria-hidden />{t("Войдите, чтобы ответить")}
        </Link>
      )}
    </section>
  );
}
