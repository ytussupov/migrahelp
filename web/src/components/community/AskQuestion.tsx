"use client";

import { track } from "@vercel/analytics";
import { Loader2, LogIn, MessageCirclePlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES, CITY_IDS } from "@/lib/cities";
import { COMMUNITY_COUNTRIES, communityErrorKey, isCommunityCountry, type CommunityCountry } from "@/lib/community";
import { COUNTRY_INFO } from "@/lib/site";
import { supabase } from "@/lib/supabase";

/** "Задать вопрос": signed-out visitors are sent to login; signed-in users get an inline form. */
export function AskQuestion({ defaultCountry }: { defaultCountry?: string }) {
  const { t, lang, href } = useI18n();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState<CommunityCountry>(isCommunityCountry(defaultCountry) ? defaultCountry : "kz");
  const [city, setCity] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginHref = `${href("/login")}?next=${encodeURIComponent(href("/community"))}`;
  const cityOptions = CITY_IDS.filter((id) => CITIES[id].country === country.toUpperCase()).map((id) => t(CITIES[id].title));

  if (!ready || !user) {
    return (
      <Link href={loginHref} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-[15px] font-semibold text-white hover:opacity-90">
        {ready ? <LogIn size={17} aria-hidden /> : <MessageCirclePlus size={17} aria-hidden />}
        {t(ready ? "Войдите, чтобы задать вопрос" : "Задать вопрос")}
      </Link>
    );
  }

  if (!open) {
    return <Button onClick={() => setOpen(true)}><MessageCirclePlus size={17} aria-hidden />{t("Задать вопрос")}</Button>;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (title.trim().length < 5) { setError(t("Сформулируйте вопрос в заголовке (не короче 5 символов).")); return; }
    setBusy(true);
    setError(null);
    const { data, error: insertError } = await supabase().from("community_questions")
      .insert({ country, city: city.trim() || null, title: title.trim(), body: body.trim(), lang })
      .select("id").single();
    setBusy(false);
    if (insertError || !data) { setError(t(communityErrorKey(insertError))); return; }
    track("community_question_created", { country });
    router.push(href(`/community/${data.id}`));
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="w-full space-y-3 rounded-2xl bg-card p-4 md:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold">{t("Новый вопрос")}</h2>
        <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full text-slate hover:bg-black/[0.04] md:size-9 dark:hover:bg-white/[0.06]" aria-label={t("Отмена")}>
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-[13px] font-semibold text-slate">{t("Страна")}</span>
          <select value={country} onChange={(event) => setCountry(event.target.value as CommunityCountry)} className={inputClass}>
            {COMMUNITY_COUNTRIES.map((code) => (
              <option key={code} value={code}>{COUNTRY_INFO[code.toUpperCase()].flag} {t(COUNTRY_INFO[code.toUpperCase()].name)}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[13px] font-semibold text-slate">{t("Город")} <span className="font-normal">({t("необязательно")})</span></span>
          <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={80} list="community-cities" className={inputClass} autoComplete="address-level2" />
          <datalist id="community-cities">{cityOptions.map((name) => <option key={name} value={name} />)}</datalist>
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-[13px] font-semibold text-slate">{t("Вопрос")}</span>
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={150} required minLength={5} className={inputClass}
          placeholder={t("Например: как продлить регистрацию в Алматы?")} />
        <span className="block text-right text-[12px] text-slate">{title.length}/150</span>
      </label>
      <label className="block space-y-1">
        <span className="text-[13px] font-semibold text-slate">{t("Подробности")} <span className="font-normal">({t("необязательно")})</span></span>
        <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={3000} rows={5}
          className={`${inputClass} h-auto py-2.5`} placeholder={t("Опишите ситуацию: гражданство, статус, сроки. Не публикуйте номера документов и телефоны.")} />
        <span className="block text-right text-[12px] text-slate">{body.length}/3000</span>
      </label>
      {error && <p role="alert" className="text-[14px] font-medium text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden />}{t("Опубликовать вопрос")}</Button>
        <Button variant="soft" onClick={() => setOpen(false)}>{t("Отмена")}</Button>
      </div>
    </form>
  );
}
