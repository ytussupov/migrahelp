"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Check, Copy, CreditCard, Hand, Hospital, Shield, Square, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { PHRASE_CATEGORIES, PHRASE_COLUMNS, phraseMeaning, THEMES, type Phrase } from "@/data/modules";
import { useI18n } from "@/i18n/client";
import { PROFILE_LANG } from "@/i18n/config";
import { supabase } from "@/lib/supabase";
import { LoadState, PartnerOffers } from "./ClientKit";
import { NoticeCard } from "./ModuleKit";

const tint = THEMES.language.tint;
const ICONS: Record<string, LucideIcon> = { basics: Hand, public_services: Building2, bank: CreditCard, police: Shield, hospital: Hospital };

/** Browser speech synthesis; tracks which phrase is playing (PhraseSpeaker). */
export function useSpeaker() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [playingID, setPlayingID] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const read = () => setVoices(window.speechSynthesis.getVoices());
    read();
    window.speechSynthesis.addEventListener("voiceschanged", read);
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", read); window.speechSynthesis.cancel(); };
  }, []);

  const voiceFor = useCallback((language: string) => {
    const prefix = language.slice(0, 2).toLowerCase();
    return voices.find((v) => v.lang.replace("_", "-").toLowerCase() === language.toLowerCase())
      ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  }, [voices]);

  const stop = useCallback(() => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setPlayingID(null); }, []);

  const toggle = useCallback((text: string, language: string, id: string) => {
    if (playingID === id) { stop(); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    const voice = voiceFor(language);
    if (voice) utterance.voice = voice;
    utterance.rate = 0.85;
    utterance.onend = () => setPlayingID((current) => (current === id ? null : current));
    utterance.onerror = utterance.onend;
    setPlayingID(id);
    window.speechSynthesis.speak(utterance);
  }, [playingID, stop, voiceFor]);

  return {
    playingID, toggle, stop,
    hasKazakhVoice: voices.some((v) => v.lang.toLowerCase().startsWith("kk")),
    canSpeak: (language: string) => supported && !!voiceFor(language),
    ready: voices.length > 0,
  };
}

/** Everyday Russian and Kazakh phrases with Latin transcription; audio uses the browser's speech voices. */
export function Phrasebook({ initial }: { initial: Phrase[] | null }) {
  const { t, lang } = useI18n();
  const [phrases, setPhrases] = useState<Phrase[]>(initial ?? []);
  const [category, setCategory] = useState("basics");
  const [isLoading, setIsLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const speaker = useSpeaker();

  const load = useCallback(async () => {
    setIsLoading(true); setError(null);
    const { data, error } = await supabase().from("phrasebook_phrases").select(PHRASE_COLUMNS).order("category").order("position");
    if (error) setError(error.message); else setPhrases((data ?? []) as Phrase[]);
    setIsLoading(false);
  }, []);
  useEffect(() => { if (!initial) void load(); }, [initial, load]);

  const visible = phrases.filter((phrase) => phrase.category === category);
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={t("Разговорник")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {PHRASE_CATEGORIES.map((item) => {
          const selected = item.id === category;
          const Icon = ICONS[item.id];
          return (
            <button key={item.id} type="button" role="tab" aria-selected={selected} onClick={() => setCategory(item.id)}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[13px] font-semibold transition ${selected ? "text-white" : "bg-card text-ink"}`}
              style={selected ? { background: tint } : undefined}>
              <Icon size={15} />{t(item.title)}
            </button>
          );
        })}
      </div>
      <LoadState isLoading={isLoading && phrases.length === 0} error={error} retry={load} />
      <div className="grid gap-3 md:grid-cols-2" role="tabpanel">
        {visible.map((phrase) => (
          <article key={phrase.id} className="space-y-3 rounded-[18px] bg-card p-4">
            <p className="text-[13px] font-semibold" style={{ color: tint }}>{phraseMeaning(phrase, PROFILE_LANG[lang])}</p>
            <PhraseLine flag="RU" text={phrase.phrase_ru} transcription={phrase.translit_ru} voice="ru-RU" id={`${phrase.id}-ru`} speaker={speaker} copyLabel={t("Скопировать по-русски")} />
            <hr className="border-line" />
            <PhraseLine flag="KZ" text={phrase.phrase_kk} transcription={phrase.translit_kk} voice="kk-KZ" id={`${phrase.id}-kk`} speaker={speaker} copyLabel={t("Скопировать по-казахски")} />
          </article>
        ))}
      </div>
      {speaker.ready && !speaker.hasKazakhVoice && phrases.length > 0 && (
        <NoticeCard icon={VolumeX} tint={tint}>
          {t("На этом устройстве нет казахского голоса, поэтому озвучка доступна только для русских фраз. Читайте казахские фразы по транскрипции.")}
        </NoticeCard>
      )}
      <PartnerOffers module="language" tint={tint} />
    </div>
  );
}

function PhraseLine({ flag, text, transcription, voice, id, speaker, copyLabel }: {
  flag: string; text: string; transcription: string; voice: string; id: string; copyLabel: string;
  speaker: ReturnType<typeof useSpeaker>;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const playing = speaker.playingID === id;
  const copy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-[22px] w-7 shrink-0 place-items-center rounded-md bg-canvas text-[10px] font-bold text-slate">{flag}</span>
      <div className="min-w-0 flex-1" lang={flag === "RU" ? "ru" : "kk"}>
        <p className="select-text text-[17px] font-semibold">{text}</p>
        <p className="text-xs italic text-slate" lang="en">{transcription}</p>
      </div>
      <button type="button" onClick={copy} aria-label={copyLabel} title={copyLabel} className="grid size-8 place-items-center rounded-full text-slate hover:bg-black/5 dark:hover:bg-white/10">
        {copied ? <Check size={15} /> : <Copy size={15} />}
      </button>
      {speaker.canSpeak(voice) && (
        <button type="button" onClick={() => speaker.toggle(text, voice, id)} aria-label={t(playing ? "Остановить" : "Прослушать")}
          className="grid size-[38px] shrink-0 place-items-center rounded-full text-white" style={{ background: tint }}>
          {playing ? <Square size={13} fill="currentColor" /> : <Volume2 size={16} />}
        </button>
      )}
    </div>
  );
}
