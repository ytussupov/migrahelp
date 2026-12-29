"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Briefcase, Check, Copy, CreditCard, FileText, House, Info, Search, ShoppingCart, Siren, Square, Stethoscope, TramFront, Volume2, VolumeX, X, type LucideIcon } from "lucide-react";
import { THEMES } from "@/data/modules";
import {
  INTL_PHRASE_CATEGORIES, INTL_PHRASEBOOK_COUNTRIES, INTL_PHRASEBOOK_META, intlPhrases,
  type IntlPhrase, type IntlPhraseCategory, type IntlPhrasebookCountry,
} from "@/data/intlPhrasebook";
import { useI18n } from "@/i18n/client";
import { useSpeaker } from "./Phrasebook";
import { NoticeCard } from "./ModuleKit";

const tint = THEMES.language.tint;
const ICONS: Record<IntlPhraseCategory, LucideIcon> = {
  docs: FileText, housing: House, health: Stethoscope, bank: CreditCard, work: Briefcase,
  transport: TramFront, shopping: ShoppingCart, emergency: Siren,
};

/** Offline phrasebook for an international destination: category tabs, search, copy and speech playback. */
export function IntlPhrasebook({ country }: { country: IntlPhrasebookCountry }) {
  const { t, lang, href } = useI18n();
  const meta = INTL_PHRASEBOOK_META[country];
  const phrases = intlPhrases(country);
  const [category, setCategory] = useState<IntlPhraseCategory>("docs");
  const [query, setQuery] = useState("");
  const speaker = useSpeaker();
  // Cyrillic transcription helps readers of Cyrillic (Russian/Kazakh interface).
  const showCyrillic = lang === "ru" || lang === "kk";
  const voice = meta.voices.find((code) => speaker.canSpeak(code));

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => needle.length === 0
    ? phrases.filter((phrase) => phrase.category === category)
    : phrases.filter((phrase) => [t(phrase.meaning), phrase.meaning, phrase.text, phrase.cyrillic, phrase.latin ?? ""]
        .some((value) => value.toLowerCase().includes(needle))),
  [needle, phrases, category, t]);

  return (
    <div className="space-y-4">
      <nav aria-label={t("Язык разговорника")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {INTL_PHRASEBOOK_COUNTRIES.map((code) => {
          const selected = code === country;
          return (
            <Link key={code} href={href(`/phrasebook/${code}`)} aria-current={selected ? "page" : undefined}
              className={`min-h-11 shrink-0 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition ${selected ? "border-transparent text-white" : "border-line bg-card text-ink"}`}
              style={selected ? { background: tint } : undefined}>
              {t(INTL_PHRASEBOOK_META[code].title)}
            </Link>
          );
        })}
      </nav>

      <label className="flex h-12 items-center gap-2.5 rounded-[15px] bg-card px-3.5 focus-within:ring-2" style={{ ["--tw-ring-color" as string]: tint }}>
        <Search size={17} className="text-slate" aria-hidden />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Поиск фразы")}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none md:text-[15px]" autoComplete="off" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={t("Очистить")} className="text-slate"><X size={16} /></button>
        )}
      </label>

      {needle.length === 0 && (
        <div role="tablist" aria-label={t("Разговорник")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
          {INTL_PHRASE_CATEGORIES.map((item) => {
            const selected = item.id === category;
            const Icon = ICONS[item.id];
            return (
              <button key={item.id} type="button" role="tab" aria-selected={selected} onClick={() => setCategory(item.id)}
                className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[13px] font-semibold transition ${selected ? "text-white" : "bg-card text-ink"}`}
                style={selected ? { background: tint } : undefined}>
                <Icon size={15} aria-hidden />{t(item.title)}
              </button>
            );
          })}
        </div>
      )}

      {country === "ae" && (
        <NoticeCard icon={Info} tint={tint}>{t("В Дубае в повседневной жизни широко говорят по-английски. Арабские фразы пригодятся в госучреждениях и как знак вежливости.")}</NoticeCard>
      )}

      <div className="grid gap-3 md:grid-cols-2" role={needle.length === 0 ? "tabpanel" : undefined}>
        {visible.map((phrase) => (
          <PhraseCard key={phrase.id} phrase={phrase} country={country} voice={voice} showCyrillic={showCyrillic} speaker={speaker} />
        ))}
      </div>
      {visible.length === 0 && <p className="rounded-[15px] bg-card p-4 text-sm font-semibold">{t("Ничего не найдено")}</p>}

      {speaker.ready && !voice && (
        <NoticeCard icon={VolumeX} tint={tint}>{t("На этом устройстве нет голоса для этого языка. Читайте фразы по транскрипции.")}</NoticeCard>
      )}
      {showCyrillic && (
        <p className="text-xs text-slate">{t("Транскрипция кириллицей приблизительная — прослушайте фразу, чтобы услышать точное произношение.")}</p>
      )}
    </div>
  );
}

function PhraseCard({ phrase, country, voice, showCyrillic, speaker }: {
  phrase: IntlPhrase; country: IntlPhrasebookCountry; voice: string | undefined; showCyrillic: boolean;
  speaker: ReturnType<typeof useSpeaker>;
}) {
  const { t } = useI18n();
  const meta = INTL_PHRASEBOOK_META[country];
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const id = `${country}-${phrase.id}`;
  const playing = speaker.playingID === id;
  const copy = () => {
    navigator.clipboard?.writeText(phrase.text).then(() => {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  return (
    <article className="space-y-2.5 rounded-[18px] bg-card p-4">
      <p className="text-[13px] font-semibold" style={{ color: tint }}>{t(phrase.meaning)}</p>
      <div className="flex items-center gap-3">
        <span className="grid h-[22px] w-7 shrink-0 place-items-center rounded-md bg-canvas text-[10px] font-bold text-slate">{meta.badge}</span>
        <div className="min-w-0 flex-1">
          <p lang={meta.htmlLang} dir={meta.rtl ? "rtl" : "ltr"}
            className={`select-text font-semibold ${meta.rtl ? "text-right text-[20px] leading-relaxed" : "text-[17px]"}`}>{phrase.text}</p>
          {phrase.latin && <p className="text-xs italic text-slate" lang="ar-Latn" dir="ltr">{phrase.latin}</p>}
          {showCyrillic && <p className="text-xs italic text-slate" lang="ru">{phrase.cyrillic}</p>}
        </div>
        <button type="button" onClick={copy} aria-label={t(copied ? "Скопировано" : "Скопировать")} title={t("Скопировать")}
          className="grid size-8 shrink-0 place-items-center rounded-full text-slate hover:bg-black/5 dark:hover:bg-white/10">
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
        {voice && (
          <button type="button" onClick={() => speaker.toggle(phrase.text, voice, id)} aria-label={t(playing ? "Остановить" : "Прослушать")}
            className="grid size-[38px] shrink-0 place-items-center rounded-full text-white" style={{ background: tint }}>
            {playing ? <Square size={13} fill="currentColor" /> : <Volume2 size={16} />}
          </button>
        )}
      </div>
    </article>
  );
}
