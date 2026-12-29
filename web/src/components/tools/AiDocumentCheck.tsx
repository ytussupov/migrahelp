"use client";

import { track } from "@vercel/analytics";
import { AlertTriangle, CheckCircle2, Circle, Crown, FileSearch, FileUp, Loader2, ShieldCheck, Sparkles, Type, X, XOctagon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { fetchTrialStatus, startTrial } from "@/lib/growth";
import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

/** Values sent to `check-document` (keys) and their Russian label keys. */
const DOC_TYPES: [string, string][] = [
  ["application", "Заявление или анкета"],
  ["passport", "Паспорт"],
  ["visa", "Виза"],
  ["residence", "Вид на жительство"],
  ["work_permit", "Разрешение на работу"],
  ["migration_card", "Миграционная карта / регистрация"],
  ["translation", "Нотариальный перевод"],
  ["civil", "Свидетельство (рождение, брак)"],
  ["education", "Диплом или аттестат"],
  ["financial", "Выписка из банка / справка о доходах"],
  ["other", "Другой документ"],
];
const COUNTRIES: [string, string][] = [
  ["KZ", "Казахстан"], ["RU", "Россия"], ["UZ", "Узбекистан"], ["KG", "Кыргызстан"], ["TR", "Турция"], ["AE", "ОАЭ"],
  ["US", "США"], ["GB", "Великобритания"], ["FR", "Франция"], ["DE", "Германия"], ["", "Другая страна"],
];
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";

type Issue = { severity: "high" | "medium" | "low"; field: string; problem: string; fix: string };
type Result = { verdict: "ok" | "issues" | "cannot_read"; issues: Issue[]; summary: string; counted?: boolean };
type Status = { signed_in: boolean; premium?: boolean; free_used?: boolean; used_today?: number; daily_limit?: number; can_check?: boolean };

/** AI pre-submission check of an application or document (Edge Function `check-document`). */
export function AiDocumentCheck() {
  const { t, lang, href } = useI18n();
  const { user, ready } = useAuth();
  const [docType, setDocType] = useState("application");
  const [country, setCountry] = useState("KZ");
  const [passportName, setPassportName] = useState("");
  const [mode, setMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [status, setStatus] = useState<Status | null>(null);
  const [paywall, setPaywall] = useState<"free_used" | "daily_limit" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadStatus = useCallback(async () => {
    if (!user) { setStatus({ signed_in: false }); return; }
    const { data, error: rpcError } = await supabase().rpc("doc_check_status");
    if (rpcError) { setStatus(null); return; }
    const next = (data ?? {}) as Status;
    setStatus(next);
    setPaywall(next.can_check === false ? (next.premium ? "daily_limit" : "free_used") : null);
  }, [user]);
  useEffect(() => { if (ready) void loadStatus(); }, [ready, loadStatus]);

  const pickFile = (picked: File | null) => {
    setError(null);
    if (!picked) { setFile(null); return; }
    const byName = /\.(jpe?g|png|webp|heic|heif|pdf)$/i.test(picked.name);
    if (!ACCEPT.split(",").includes(picked.type) && !(picked.type === "" && byName)) { setError("Поддерживаются JPEG, PNG, WebP и PDF."); return; }
    if (picked.type === "application/pdf" && picked.size > MAX_UPLOAD_BYTES) { setError("Файл больше 8 МБ. Сожмите фото или загрузите меньше страниц."); return; }
    setFile(picked);
  };

  const submit = async () => {
    if (!user) return;
    setBusy(true); setError(null); setResult(null); setDone(new Set());
    try {
      const payload: Record<string, unknown> = { doc_type: docType, country: country || null, language: lang, passport_name: passportName.trim() || undefined };
      if (mode === "file") {
        if (!file) throw new Error("Выберите файл документа.");
        payload.file = await encodeFile(file);
      } else {
        if (text.trim().length < 20) throw new Error("Вставьте текст документа (не короче 20 символов).");
        payload.text = text.slice(0, 15_000);
      }
      const { data } = await supabase().auth.getSession();
      const response = await fetch(`${SUPABASE_URL}/functions/v1/check-document`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${data.session?.access_token ?? ""}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({})) as Result & { error?: string; code?: string };
      if (!response.ok) {
        if (body.code === "free_used" || body.code === "daily_limit") { setPaywall(body.code); return; }
        throw new Error(typeof body.error === "string" ? body.error : `Ошибка сервера (${response.status}).`);
      }
      setResult(body);
      track("doc_check", { doc_type: docType, country: country || "other", verdict: body.verdict, input: mode });
      void loadStatus();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally { setBusy(false); }
  };

  const quotaLine = status?.signed_in
    ? status.premium
      ? t("Premium: осталось проверок сегодня — %lld из %lld", Math.max((status.daily_limit ?? 30) - (status.used_today ?? 0), 0), status.daily_limit ?? 30)
      : status.free_used ? t("Бесплатная проверка использована") : t("Первая проверка — бесплатно")
    : null;

  return (
    <>
      <div className="rounded-[24px] p-5 text-white" style={{ background: "linear-gradient(135deg, var(--brand), #0ea5e9)" }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/80">AI</p>
        <h1 className="mt-1 text-2xl font-bold md:text-3xl">{t("AI-проверка документа")}</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-white/90">{t("Загрузите фото, PDF или текст заявления — AI найдёт пустые поля, расхождения в написании имени, истёкшие даты, неверные форматы и отсутствие подписи, перевода или апостиля.")}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <div className="min-w-0 space-y-4">
          {!ready ? null : !user ? (
            <Card className="space-y-3 text-center">
              <FileSearch size={28} className="mx-auto text-brand" />
              <p className="text-[15px] font-semibold">{t("Войдите, чтобы проверить документ. Первая проверка — бесплатно.")}</p>
              <Link href={href("/login")} className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand font-bold text-white hover:opacity-90">{t("Войти")}</Link>
            </Card>
          ) : paywall ? (
            <Paywall reason={paywall} onUnlocked={() => { setPaywall(null); void loadStatus(); }} />
          ) : (
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
              <Card className="space-y-3">
                <label className="block space-y-1 text-[13px] text-slate">{t("Тип документа")}
                  <select value={docType} onChange={(event) => setDocType(event.target.value)} className={inputClass + " text-ink"}>
                    {DOC_TYPES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-[13px] text-slate">{t("Куда подаёте")}
                  <select value={country} onChange={(event) => setCountry(event.target.value)} className={inputClass + " text-ink"}>
                    {COUNTRIES.map(([value, label]) => <option key={value || "other"} value={value}>{t(label)}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-[13px] text-slate">{t("Имя латиницей как в паспорте (необязательно)")}
                  <input value={passportName} onChange={(event) => setPassportName(event.target.value)} maxLength={120} autoComplete="off"
                    placeholder="IVANOV IVAN" className={inputClass + " text-ink"} />
                </label>
              </Card>

              <Card className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/[0.04] p-1 dark:bg-white/[0.06]" role="tablist">
                  {([["file", FileUp, "Фото или PDF"], ["text", Type, "Текст"]] as const).map(([value, Icon, label]) => (
                    <button key={value} type="button" role="tab" aria-selected={mode === value} onClick={() => { setMode(value); setError(null); }}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold ${mode === value ? "bg-card text-ink shadow-sm" : "text-slate"}`}>
                      <Icon size={15} />{t(label)}
                    </button>
                  ))}
                </div>
                {mode === "file" ? (
                  <>
                    <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" onChange={(event) => pickFile(event.target.files?.[0] ?? null)} />
                    {file ? (
                      <div className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5">
                        <FileSearch size={18} className="shrink-0 text-brand" />
                        <span className="min-w-0 flex-1 truncate text-[14px]">{file.name}</span>
                        <button type="button" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }} aria-label={t("Убрать файл")}
                          className="grid size-8 place-items-center rounded-full text-slate hover:bg-black/[0.05]"><X size={16} /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => inputRef.current?.click()}
                        className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-6 text-[14px] text-slate hover:border-brand hover:text-brand">
                        <FileUp size={24} />{t("Выберите фото или PDF (до 8 МБ)")}
                      </button>
                    )}
                    <p className="text-[12px] text-slate">{t("Снимайте при хорошем свете, без бликов, весь лист целиком.")}</p>
                  </>
                ) : (
                  <textarea value={text} onChange={(event) => setText(event.target.value)} rows={8} maxLength={15_000}
                    placeholder={t("Вставьте текст заявления или анкеты")} aria-label={t("Вставьте текст заявления или анкеты")} className={inputClass + " h-auto py-2.5"} />
                )}
              </Card>

              <Button type="submit" disabled={busy || (mode === "file" ? !file : text.trim().length < 20)} className="w-full">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}{t(busy ? "Проверяю документ…" : "Проверить документ")}
              </Button>
              {quotaLine && <p className="text-center text-[12px] text-slate">{quotaLine}</p>}
            </form>
          )}

          {error && <div role="alert"><Notice tone="red">{t(error)}</Notice></div>}

          <Card className="flex gap-2.5 text-[12px] text-slate">
            <ShieldCheck size={18} className="shrink-0 text-emerald" />
            <p>{t("Файл или текст отправляется провайдеру AI только для этой проверки и не сохраняется в MigraHelp. Номера документов в тексте маскируются. Не загружайте документы других людей без их согласия.")}</p>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {result ? <ResultView result={result} done={done} toggle={(index) => setDone((current) => {
            const next = new Set(current);
            if (next.has(index)) next.delete(index); else next.add(index);
            return next;
          })} /> : (
            <Card className="space-y-2">
              <p className="text-base font-bold">{t("Что проверяет AI")}</p>
              <ul className="space-y-1.5 text-[14px]">
                {["Пустые обязательные поля", "Написание ФИО и транслитерация как в паспорте", "Истёкшие и скоро истекающие даты", "Форматы дат и номеров", "Подпись, дата, печать", "Перевод, нотариальное заверение, апостиль"].map((item) => (
                  <li key={item} className="flex gap-2"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald" />{t(item)}</li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-[12px] text-slate">{t("AI может ошибаться. Это не юридическая консультация: окончательные требования определяет орган, который принимает документ.")}</p>
        </div>
      </div>
    </>
  );
}

const SEVERITY: Record<Issue["severity"], { label: string; color: string }> = {
  high: { label: "Критично", color: "#dc2626" },
  medium: { label: "Важно", color: "var(--amber)" },
  low: { label: "Совет", color: "var(--brand)" },
};

function ResultView({ result, done, toggle }: { result: Result; done: Set<number>; toggle: (index: number) => void }) {
  const { t } = useI18n();
  const head = result.verdict === "ok"
    ? { icon: CheckCircle2, color: "var(--emerald)", title: "Ошибок не найдено" }
    : result.verdict === "cannot_read"
      ? { icon: XOctagon, color: "var(--slate)", title: "Не удалось прочитать документ" }
      : { icon: AlertTriangle, color: "var(--amber)", title: "Найдены замечания: %lld" };
  const Icon = head.icon;
  return (
    <Card className="space-y-3" >
      <div className="flex items-start gap-3" role="status">
        <Icon size={24} className="shrink-0" style={{ color: head.color }} />
        <div className="min-w-0">
          <p className="text-[16px] font-bold">{t(head.title, result.issues.length)}</p>
          {result.summary && <p className="mt-0.5 text-[14px] text-slate">{result.summary}</p>}
          {result.verdict === "cannot_read" && result.counted === false && <p className="mt-1 text-[12px] text-slate">{t("Эта попытка не засчитана. Загрузите более чёткое фото.")}</p>}
        </div>
      </div>
      {result.issues.length > 0 && (
        <>
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Что исправить")} · {done.size}/{result.issues.length}</p>
          <ul className="space-y-2">
            {result.issues.map((issue, index) => {
              const checked = done.has(index);
              const severity = SEVERITY[issue.severity] ?? SEVERITY.medium;
              return (
                <li key={index}>
                  <button type="button" onClick={() => toggle(index)} aria-pressed={checked}
                    className={`flex w-full gap-2.5 rounded-xl border border-line p-3 text-left ${checked ? "opacity-60" : ""}`}>
                    {checked ? <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-emerald" /> : <Circle size={19} className="mt-0.5 shrink-0 text-slate" />}
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: severity.color }}>{t(severity.label)}</span>
                        {issue.field && <span className="text-[13px] font-semibold">{issue.field}</span>}
                      </span>
                      <span className={`block break-words text-[14px] ${checked ? "line-through" : ""}`}>{issue.problem}</span>
                      {issue.fix && <span className="block break-words text-[13px] text-slate">→ {issue.fix}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}

function Paywall({ reason, onUnlocked }: { reason: "free_used" | "daily_limit"; onUnlocked: () => void }) {
  const { t, href } = useI18n();
  const [trialEligible, setTrialEligible] = useState(false);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (reason !== "free_used") return;
    let active = true;
    fetchTrialStatus().then((value) => { if (active) setTrialEligible(value.eligible && !value.premium); }).catch(() => {});
    return () => { active = false; };
  }, [reason]);

  if (reason === "daily_limit") {
    return <Notice tone="amber">{t("Дневной лимит проверок исчерпан. Попробуйте завтра.")}</Notice>;
  }
  const begin = async () => {
    setStarting(true); setMessage(null);
    try {
      const outcome = await startTrial();
      if (outcome.ok) onUnlocked(); else setMessage(outcome.reason);
    } catch { setMessage("Не удалось включить пробный период. Попробуйте позже."); }
    finally { setStarting(false); }
  };
  return (
    <div className="flex flex-col items-center gap-3 rounded-[22px] bg-card p-5 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Crown size={26} /></span>
      <p className="text-lg font-bold">{t("Бесплатная проверка использована")}</p>
      <p className="text-[13px] text-slate">{t("С Premium можно проверять документы каждый день — до 30 проверок в сутки.")}</p>
      {trialEligible && (
        <Button onClick={() => void begin()} disabled={starting} className="w-full !bg-emerald">
          {starting ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}{t("Попробовать Premium бесплатно")}
        </Button>
      )}
      <Link href={href("/premium")} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white hover:opacity-90">
        <Crown size={17} />{t("Открыть в Premium")}
      </Link>
      {message && <p className="text-[13px] text-red-600">{t(message)}</p>}
    </div>
  );
}

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";
const MAX_SEND_BYTES = 2.8 * 1024 * 1024; // the AI provider accepts images up to ~4 MB as base64
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: { data: ArrayBuffer }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<PdfPage> }> };
};
type PdfPage = {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
};

let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  const existing = (window as unknown as { pdfjsLib?: PdfJs }).pdfjsLib;
  if (existing) return Promise.resolve(existing);
  pdfjsPromise ??= new Promise<PdfJs>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${PDFJS}/pdf.min.js`;
    script.onload = () => {
      const lib = (window as unknown as { pdfjsLib?: PdfJs }).pdfjsLib;
      if (!lib) { reject(new Error("pdf.js")); return; }
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`;
      resolve(lib);
    };
    script.onerror = () => { pdfjsPromise = null; reject(new Error("pdf.js")); };
    document.head.appendChild(script);
  });
  return pdfjsPromise;
}

/** Renders the first pages of a PDF (up to 3) one under another on a single canvas. */
async function pdfToCanvas(file: File): Promise<HTMLCanvasElement> {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: HTMLCanvasElement[] = [];
  for (let number = 1; number <= Math.min(pdf.numPages, 3); number++) {
    const page = await pdf.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 1400 / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport }).promise;
    pages.push(canvas);
  }
  if (!pages.length) throw new Error("Не удалось прочитать файл.");
  const out = document.createElement("canvas");
  out.width = Math.max(...pages.map((page) => page.width));
  out.height = pages.reduce((sum, page) => sum + page.height, 0);
  const context = out.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, out.width, out.height);
  let y = 0;
  for (const page of pages) { context.drawImage(page, 0, y); y += page.height; }
  return out;
}

/** Re-encodes a canvas as JPEG, lowering size/quality until it fits the provider limit. */
async function canvasToJpeg(source: HTMLCanvasElement | ImageBitmap, maxSide: number): Promise<Blob> {
  for (let side = maxSide, quality = 0.85; side >= 900; side = Math.round(side * 0.8), quality = Math.max(0.6, quality - 0.1)) {
    const scale = Math.min(1, side / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (jpeg && jpeg.size <= MAX_SEND_BYTES) return jpeg;
  }
  throw new Error("Файл больше 8 МБ. Сожмите фото или загрузите меньше страниц.");
}

/** Photos and PDFs are sent as one JPEG (PDF: first 3 pages rendered in the browser), small enough for the AI. */
async function encodeFile(file: File): Promise<{ mime: string; data: string }> {
  let blob: Blob;
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    let canvas: HTMLCanvasElement;
    try { canvas = await pdfToCanvas(file); } catch { throw new Error("Не удалось прочитать файл."); }
    blob = await canvasToJpeg(canvas, 4200);
  } else {
    let bitmap: ImageBitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error("Не удалось прочитать файл."); }
    try { blob = await canvasToJpeg(bitmap, 1600); } finally { bitmap.close(); }
  }
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
    reader.readAsDataURL(blob);
  });
  return { mime: "image/jpeg", data };
}
