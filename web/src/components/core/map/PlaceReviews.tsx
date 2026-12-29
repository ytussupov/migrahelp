"use client";

import { Check, EyeOff, Flag, SquarePen, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { Modal } from "../Modal";

type Review = { id: string; owner_id: string; rating: number; languages: string[]; body: string; status: string; created_at: string };

const LANGUAGES = [
  ["ru", "Русский"], ["kk", "Казахский"], ["en", "Английский"], ["zh", "Китайский"],
  ["tr", "Турецкий"], ["uz", "Узбекский"], ["ky", "Кыргызский"], ["tg", "Таджикский"],
] as const;
const REPORT_REASONS = [["offensive", "Оскорбительный"], ["spam", "Спам или реклама"], ["false", "Ложная информация"], ["personal_data", "Личные данные"]] as const;
const BLOCKED_KEY = "migrahelp.reviews.blocked";

/** Pre-moderated community reviews, ported from PlaceReviews.swift (report + hide author on this device). */
export function PlaceReviews({ placeKey, placeName }: { placeKey: string; placeName: string }) {
  const { t, href, lang } = useI18n();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [blocked, setBlocked] = useState("");
  const [composer, setComposer] = useState(false);
  const [toReport, setToReport] = useState<Review | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase().from("place_reviews").select("id,owner_id,rating,languages,body,status,created_at")
      .eq("place_key", placeKey).order("created_at", { ascending: false }).limit(50);
    setReviews((data ?? []) as Review[]);
  }, [placeKey]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { try { setBlocked(localStorage.getItem(BLOCKED_KEY) ?? ""); } catch { /* ignore */ } }, []);

  const visible = reviews.filter((review) => !blocked.toUpperCase().includes(review.owner_id.toUpperCase()));
  const approved = visible.filter((review) => review.status === "approved");
  const average = approved.length ? approved.reduce((sum, review) => sum + review.rating, 0) / approved.length : null;
  const languageCounts = LANGUAGES.map(([code, title]) => [title, approved.filter((review) => review.languages.includes(code)).length] as const)
    .filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
  const dateFormat = new Intl.DateTimeFormat(lang === "zh" ? "zh-Hans" : lang, { dateStyle: "medium" });

  const report = async (reason: string) => {
    const review = toReport;
    setToReport(null);
    if (!review) return;
    const { error } = await supabase().from("review_reports").insert({ review_id: review.id, reason });
    setNotice(error ? "Жалоба уже отправлена или не удалось связаться с сервером." : "Спасибо! Модератор проверит отзыв.");
  };

  const blockAuthor = (id: string) => {
    const next = blocked + (blocked ? "," : "") + id.toUpperCase();
    setBlocked(next);
    try { localStorage.setItem(BLOCKED_KEY, next); } catch { /* ignore */ }
    setNotice("Отзывы этого автора скрыты на вашем устройстве.");
  };

  return (
    <section className="space-y-2.5" aria-label={t("Отзывы")}>
      <div className="flex items-center gap-2">
        <h3 className="text-base font-bold">{t("Отзывы")}</h3>
        {average !== null && <span className="flex items-center gap-1 text-[13px] font-semibold text-amber"><Star size={13} fill="currentColor" />{average.toFixed(1)}</span>}
        <span className="flex-1" />
        {user
          ? <button type="button" onClick={() => setComposer(true)} className="flex items-center gap-1.5 text-[13px] font-semibold text-brand"><SquarePen size={14} />{t("Оставить отзыв")}</button>
          : <Link href={`${href("/login")}?next=${encodeURIComponent(href("/map"))}`} className="flex items-center gap-1.5 text-[13px] font-semibold text-brand"><SquarePen size={14} />{t("Оставить отзыв")}</Link>}
      </div>
      {languageCounts.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate">{t("Здесь говорят на языках:")}</p>
          <div className="flex flex-wrap gap-1.5">
            {languageCounts.map(([title]) => <span key={title} className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">{t(title)}</span>)}
          </div>
        </div>
      )}
      {!visible.length && <p className="text-xs text-slate">{t("Отзывов пока нет. Расскажите, как вас приняли и на каком языке там говорят.")}</p>}
      {visible.map((review) => (
        <article key={review.id} className="space-y-1.5 rounded-xl bg-canvas p-3">
          <div className="flex items-center gap-0.5">
            <span className="sr-only">{review.rating}/5</span>
            {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={11} className="text-amber" fill={star <= review.rating ? "currentColor" : "none"} aria-hidden />)}
            {review.status === "pending" && <span className="ml-1.5 rounded-full bg-slate/15 px-1.5 py-0.5 text-[10px] font-bold text-slate">{t("На модерации")}</span>}
            <span className="flex-1" />
            <time className="text-[10px] text-slate" dateTime={review.created_at}>{dateFormat.format(new Date(review.created_at))}</time>
            {review.owner_id !== user?.id && (
              <details className="relative">
                <summary className="ml-1 cursor-pointer list-none rounded px-1.5 text-slate" aria-label={t("Действия с отзывом")}>•••</summary>
                <div className="absolute right-0 z-10 mt-1 w-56 rounded-xl bg-card p-1 shadow-lg">
                  <button type="button" onClick={(event) => { (event.currentTarget.closest("details") as HTMLDetailsElement).open = false; if (user) setToReport(review); else setNotice("Войдите, чтобы пожаловаться на отзыв."); }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-black/5 dark:hover:bg-white/5"><Flag size={14} />{t("Пожаловаться")}</button>
                  <button type="button" onClick={(event) => { (event.currentTarget.closest("details") as HTMLDetailsElement).open = false; blockAuthor(review.owner_id); }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-red-600 hover:bg-red-600/10"><EyeOff size={14} />{t("Скрыть отзывы автора")}</button>
                </div>
              </details>
            )}
          </div>
          {review.body && <p className="whitespace-pre-wrap text-[13px]">{review.body}</p>}
        </article>
      ))}

      <Modal open={toReport !== null} onClose={() => setToReport(null)} title={t("Пожаловаться на отзыв")} closeLabel={t("Закрыть")}>
        <div className="grid gap-2">
          {REPORT_REASONS.map(([reason, title]) => (
            <button key={reason} type="button" onClick={() => void report(reason)} className="h-11 rounded-xl bg-card text-[15px] font-semibold text-red-600">{t(title)}</button>
          ))}
          <button type="button" onClick={() => setToReport(null)} className="h-11 rounded-xl bg-card text-[15px] font-semibold text-brand">{t("Отмена")}</button>
        </div>
      </Modal>
      <Modal open={notice !== null} onClose={() => setNotice(null)} title={t("Отзывы")} closeLabel={t("Закрыть")}>
        <p className="mb-4 text-[14px] text-slate">{t(notice ?? "")}</p>
        {notice === "Войдите, чтобы пожаловаться на отзыв." && <Link href={href("/login")} className="mb-2 block text-center font-semibold text-brand">{t("Войти")}</Link>}
        <Button className="w-full" onClick={() => setNotice(null)}>{t("Понятно")}</Button>
      </Modal>
      {composer && <ReviewComposer placeKey={placeKey} placeName={placeName} onClose={() => setComposer(false)} onSaved={() => { setComposer(false); void load(); }} />}
    </section>
  );
}

function ReviewComposer({ placeKey, placeName, onClose, onSaved }: { placeKey: string; placeName: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [rating, setRating] = useState(5);
  const [languages, setLanguages] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    const { error: insertError } = await supabase().from("place_reviews").insert({
      place_key: placeKey.slice(0, 200), place_name: placeName.slice(0, 200), rating, languages, body: text.slice(0, 1000),
    });
    setSaving(false);
    if (insertError) setError("Вы уже оставляли отзыв об этом месте, или нет соединения."); else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={placeName} closeLabel={t("Отмена")}>
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase text-slate">{t("Оценка")}</legend>
          <div className="flex gap-1" role="radiogroup">
            {[1, 2, 3, 4, 5].map((star) => (
              <button key={star} type="button" role="radio" aria-checked={star === rating} aria-label={`${star}`} onClick={() => setRating(star)} className="text-amber">
                <Star size={28} fill={star <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase text-slate">{t("На каких языках с вами говорили")}</legend>
          <div className="overflow-hidden rounded-xl bg-card">
            {LANGUAGES.map(([code, title]) => {
              const on = languages.includes(code);
              return (
                <button key={code} type="button" aria-pressed={on} onClick={() => setLanguages(on ? languages.filter((item) => item !== code) : [...languages, code])}
                  className="flex w-full items-center justify-between border-b border-line px-3.5 py-2.5 text-left text-[15px] last:border-0">
                  {t(title)}{on && <Check size={16} className="text-brand" />}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <textarea rows={4} value={text} maxLength={1000} onChange={(event) => setText(event.target.value)}
            aria-label={t("Как вас приняли, сколько ждали, что посоветуете")} placeholder={t("Как вас приняли, сколько ждали, что посоветуете")}
            className="w-full rounded-xl border border-line bg-card p-3 text-[15px] outline-none focus:border-brand" />
          <p className="text-xs text-slate">{t("Отзыв появится после проверки модератором. Не указывайте личные данные, номера документов и оскорбления.")}</p>
        </div>
        {error && <p className="text-[13px] text-red-600" role="alert">{t(error)}</p>}
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1" onClick={onClose}>{t("Отмена")}</Button>
          <Button className="flex-1" disabled={saving} onClick={() => void save()}>{t(saving ? "Отправляем…" : "Отправить")}</Button>
        </div>
      </div>
    </Modal>
  );
}
