"use client";

import { track } from "@vercel/analytics";
import { CheckCircle2, Clock, LogIn, MessageSquareHeart, Star } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const MAX_TEXT = 600;
const MIN_TEXT = 10;

type OwnReview = { id: string; rating: number; text: string; display_name: string; country: string | null; approved: boolean };

/**
 * «Оставьте отзыв»: one real review per account (table `testimonials`), published only after moderation.
 * Editing an approved review sends it back to moderation (database trigger).
 */
export function ReviewForm() {
  const { t, lang, href } = useI18n();
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const [existing, setExisting] = useState<OwnReview | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [editing, setEditing] = useState(false);
  const userID = user?.id ?? null;

  useEffect(() => {
    if (!userID) { setExisting(null); setLoaded(true); return; }
    let cancelled = false;
    setLoaded(false);
    supabase().from("testimonials").select("id,rating,text,display_name,country,approved").eq("owner_id", userID).maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const review = (data as OwnReview | null) ?? null;
        setExisting(review);
        if (review) {
          setRating(review.rating); setText(review.text); setName(review.display_name); setCountry(review.country ?? "");
        }
        setLoaded(true);
      });
    return () => { cancelled = true; };
  }, [userID]);

  const heading = (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><MessageSquareHeart size={19} aria-hidden /></span>
      <div className="min-w-0">
        <h2 className="text-[17px] font-bold leading-tight">{t("Оставьте отзыв")}</h2>
        <p className="text-[13px] text-slate">{t("Расскажите, помог ли MigraHelp. Отзывы публикуются после проверки модератором.")}</p>
      </div>
    </div>
  );

  if (!ready || (userID && !loaded)) return <Card className="space-y-3">{heading}</Card>;

  if (!user) {
    return (
      <Card className="space-y-3">
        {heading}
        <Link href={`${href("/login")}?next=${encodeURIComponent(pathname)}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-soft px-4 text-[15px] font-semibold text-brand">
          <LogIn size={17} aria-hidden />{t("Войдите, чтобы оставить отзыв")}
        </Link>
      </Card>
    );
  }

  const trimmed = text.trim();
  const valid = rating >= 1 && rating <= 5 && trimmed.length >= MIN_TEXT && trimmed.length <= MAX_TEXT && name.trim().length > 0 && name.trim().length <= 60;

  const submit = async () => {
    if (!valid || !userID) return;
    setState("saving");
    const fields = { rating, text: trimmed, display_name: name.trim(), country: country.trim() || null, lang };
    const client = supabase();
    const result = existing
      ? await client.from("testimonials").update(fields).eq("id", existing.id).select("id,rating,text,display_name,country,approved").single()
      : await client.from("testimonials").insert({ owner_id: userID, ...fields }).select("id,rating,text,display_name,country,approved").single();
    if (result.error || !result.data) { setState("error"); return; }
    setExisting(result.data as OwnReview);
    setEditing(false);
    setState("saved");
    track(existing ? "review_updated" : "review_submitted", { rating });
  };

  if (existing && !editing) {
    return (
      <Card className="space-y-3">
        {heading}
        <div className="space-y-1.5 rounded-xl bg-canvas p-3">
          <Stars value={existing.rating} label={t("Оценка: %lld из 5", existing.rating)} />
          <p className="whitespace-pre-line break-words text-[14px]">{existing.text}</p>
          <p className="text-[12px] text-slate">{existing.display_name}{existing.country ? ` · ${existing.country}` : ""}</p>
        </div>
        <p className={`flex items-center gap-1.5 text-[13px] font-semibold ${existing.approved ? "text-emerald" : "text-amber"}`} role="status">
          {existing.approved ? <CheckCircle2 size={15} aria-hidden /> : <Clock size={15} aria-hidden />}
          {t(existing.approved ? "Отзыв опубликован. Спасибо!" : "Спасибо! Отзыв на модерации.")}
        </p>
        <Button variant="soft" onClick={() => { setEditing(true); setState("idle"); }}>{t("Изменить отзыв")}</Button>
      </Card>
    );
  }

  return (
    <Card className="space-y-4">
      {heading}
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <fieldset>
          <legend className="mb-1 text-[13px] font-semibold text-slate">{t("Ваша оценка")}</legend>
          <div className="flex gap-1" role="radiogroup" aria-label={t("Ваша оценка")}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={t("Оценка: %lld из 5", value)}
                onClick={() => setRating(value)} className="grid size-11 place-items-center rounded-xl hover:bg-brand-soft">
                <Star size={26} className={value <= rating ? "fill-amber text-amber" : "text-slate"} aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1 text-[13px] font-semibold text-slate">{t("Ваш отзыв")}
          <textarea value={text} onChange={(event) => setText(event.target.value.slice(0, MAX_TEXT))} maxLength={MAX_TEXT} rows={4} required
            placeholder={t("Что получилось благодаря MigraHelp? Что можно улучшить?")}
            className={inputClass + " h-auto min-h-28 py-2.5 font-normal text-ink"} />
          <span className={`block text-right text-[11px] font-medium ${trimmed.length > 0 && trimmed.length < MIN_TEXT ? "text-amber" : "text-slate"}`}>{text.length} / {MAX_TEXT}</span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-[13px] font-semibold text-slate">{t("Имя для публикации")}
            <input value={name} onChange={(event) => setName(event.target.value.slice(0, 60))} maxLength={60} required autoComplete="given-name"
              placeholder={t("Например, Айгерим")} className={inputClass + " font-normal text-ink"} />
          </label>
          <label className="block space-y-1 text-[13px] font-semibold text-slate">{t("Страна (необязательно)")}
            <input value={country} onChange={(event) => setCountry(event.target.value.slice(0, 60))} maxLength={60}
              placeholder={t("Например, Казахстан")} className={inputClass + " font-normal text-ink"} />
          </label>
        </div>
        <p className="text-[12px] text-slate">{t("Не указывайте номера документов и контакты. Отзыв появится на сайте после проверки; изменённый отзыв проверяется заново.")}</p>
        {state === "error" && <p role="alert" className="text-[13px] font-semibold text-red-600">{t("Не удалось сохранить отзыв. Попробуйте ещё раз.")}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={!valid || state === "saving"} className="sm:min-w-44">{t(state === "saving" ? "Отправляем…" : existing ? "Сохранить отзыв" : "Отправить отзыв")}</Button>
          {existing && <Button variant="soft" onClick={() => { setEditing(false); setRating(existing.rating); setText(existing.text); setName(existing.display_name); setCountry(existing.country ?? ""); }}>{t("Отмена")}</Button>}
        </div>
      </form>
    </Card>
  );
}

export function Stars({ value, label }: { value: number; label: string }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((index) => <Star key={index} size={15} className={index <= value ? "fill-amber text-amber" : "text-line"} aria-hidden />)}
    </span>
  );
}
