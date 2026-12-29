"use client";

import { AlertTriangle, FileSearch, Info, Loader2, Lock, RotateCw, ShieldCheck, UserRoundSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { callVaultVisionFunction } from "@/lib/visionUpload";
import { currentUserID, friendlyError } from "./api";
import { downloadVaultFile, type VaultDocument } from "./DocumentsClient";
import { AlertDialog, Modal } from "./Modal";

type Finding = { category: string; severity: string; title: string; quote: string | null; page: number | null; explanation: string; recommendation: string; source_ids: string[] };
type Citation = { id: string; title: string; url: string };
type ReportBody = {
  jurisdiction: string | null; contract_type: string | null; executive_summary: string; overall_risk: string;
  findings: Finding[]; citations: Citation[]; limitations: string[]; seek_professional_review: boolean;
};
type Report = ReportBody & { id: string; analyzed_at: string };

const COUNTRIES: [string, string][] = [["KZ", "Казахстан"], ["RU", "Россия"], ["TR", "Турция"], ["US", "США"], ["CN", "Китай"], ["DE", "Германия"], ["AE", "ОАЭ"], ["ZZ", "Другая страна"]];
const TYPES: [string, string][] = [["rental", "Аренда жилья"], ["employment", "Трудовой договор"], ["other", "Другой договор"]];
const REPORT_LANGS = new Set(["ru", "kk", "en", "zh", "tr"]);

const riskTitle = (risk: string) => ({ high: "Нужна внимательная проверка", medium: "Есть условия для обсуждения", low: "Явных рисков не обнаружено" } as Record<string, string>)[risk] ?? "Оценка ограничена";
const severityTitle = (severity: string) => (severity === "high" ? "Высокое внимание" : severity === "medium" ? "Проверьте условие" : "Низкий риск");
const severityColor = (severity: string) => (severity === "high" ? "#dc2626" : severity === "medium" ? "#f97316" : "var(--emerald)");

const toReport = (row: { id: string; analyzed_at: string; report: ReportBody }): Report => ({ ...row.report, id: row.id, analyzed_at: row.analyzed_at });

/** iOS ContractAnalysisSheet: AI risk review of a stored contract (Edge Function `analyze-contract`). */
export function ContractAnalysisDialog({ document, onClose }: { document: VaultDocument; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [jurisdiction, setJurisdiction] = useState("KZ");
  const [contractType, setContractType] = useState("rental");
  const [consent, setConsent] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const userID = await currentUserID();
        const { data } = await supabase().from("contract_analyses").select("id,analyzed_at,report")
          .eq("owner_id", userID).eq("document_id", document.id).order("analyzed_at", { ascending: false }).limit(1);
        const row = data?.[0] as { id: string; analyzed_at: string; report: ReportBody } | undefined;
        if (row) {
          const existing = toReport(row);
          setReport(existing);
          if (existing.jurisdiction) setJurisdiction(existing.jurisdiction);
          if (existing.contract_type) setContractType(existing.contract_type);
        }
      } catch { /* no saved report */ } finally { setLoadingExisting(false); }
    })();
  }, [document.id]);

  async function analyze() {
    setAnalyzing(true);
    try {
      const result = await callVaultVisionFunction<{ id: string; analyzed_at: string; report: ReportBody }>("analyze-contract", {
        document_id: document.id, jurisdiction, contract_type: contractType, language: REPORT_LANGS.has(lang) ? lang : "ru",
      }, () => downloadVaultFile(document));
      setReport(toReport(result));
    } catch (caught) { setError(friendlyError(caught)); } finally { setAnalyzing(false); }
  }

  return (
    <Modal open onClose={onClose} title={t("Проверка договора")} wide>
      {report ? <ReportView report={report} onRestart={() => setReport(null)} /> : (
        <div className="space-y-5">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-[21px] font-bold"><FileSearch size={21} className="text-brand" />{t("AI-анализ рисков")}</p>
            <p className="line-clamp-2 text-[13px] font-medium text-slate">{document.display_name}</p>
          </div>
          <p className="text-[14px]">{t("Проверим условия оплаты, расторжения, залога, ответственности сторон и неясные формулировки. Выберите страну, право которой указано в договоре.")}</p>
          <div>
            <label htmlFor="jurisdiction" className="mb-1.5 block text-[12px] font-semibold text-slate">{t("Страна / юрисдикция")}</label>
            <select id="jurisdiction" value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} className={inputClass}>
              {COUNTRIES.map(([code, title]) => <option key={code} value={code}>{t(title)}</option>)}
            </select>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-[12px] font-semibold text-slate">{t("Тип договора")}</legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-card p-1">
              {TYPES.map(([value, title]) => (
                <label key={value} className={`cursor-pointer rounded-lg px-2 py-2 text-center text-[13px] font-semibold ${contractType === value ? "bg-brand text-white" : "text-slate"}`}>
                  <input type="radio" name="contract-type" value={value} checked={contractType === value} onChange={() => setContractType(value)} className="sr-only" />
                  {t(title)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2 rounded-2xl bg-card p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold"><Lock size={15} />{t("Приватность")}</p>
            <p className="text-[12px] text-slate">{t("Файл и извлечённый текст передаются AI-провайдеру для анализа с отключённым сохранением в истории API. Провайдер может обрабатывать запросы по своей политике. MigraHelp сохраняет структурированный отчёт, но не текст договора. Удаление документа удалит и отчёты.")}</p>
            <p className="text-[12px] font-medium text-amber">{t("Это информационная проверка, а не юридическое заключение. Источники показываются только при наличии проверенных материалов для выбранной страны.")}</p>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-[14px] font-medium">
            {t("Согласен(на) передать договор для AI-анализа")}
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="size-5 accent-[var(--brand)]" />
          </label>
          <button type="button" onClick={analyze} disabled={!consent || analyzing || loadingExisting}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[15px] font-bold text-white disabled:opacity-40">
            {(analyzing || loadingExisting) && <Loader2 size={17} className="animate-spin" />}
            {t(loadingExisting ? "Проверяем сохранённый отчёт…" : analyzing ? "Анализируем условия…" : "Проверить договор")}
          </button>
        </div>
      )}
      <AlertDialog open={!!error} title={t("Не удалось проверить договор")} message={error ? t(error) : ""} onClose={() => setError(null)} />
    </Modal>
  );
}

function ReportView({ report, onRestart }: { report: Report; onRestart: () => void }) {
  const { t, lang } = useI18n();
  const date = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(report.analyzed_at));
  const high = report.overall_risk === "high";
  const card = "rounded-2xl bg-card p-4";
  return (
    <div className="space-y-4">
      <div className={`${card} flex items-center gap-3`}>
        {high ? <AlertTriangle size={22} className="text-red-600" /> : <ShieldCheck size={22} className="text-brand" />}
        <div className="min-w-0 flex-1"><p className="text-[16px] font-bold">{t(riskTitle(report.overall_risk))}</p><p className="text-[12px] text-slate">{t("Отчёт · %@", date)}</p></div>
        <button type="button" onClick={onRestart} aria-label={t("Запустить новый анализ")} title={t("Запустить новый анализ")} className="text-brand"><RotateCw size={18} /></button>
      </div>
      <p className="text-[14px]">{report.executive_summary}</p>
      {report.findings.length === 0 && <p className={`${card} flex items-center gap-2 text-[13px] font-medium text-amber`}><Info size={16} />{t("Отдельные риски не выявлены автоматической проверкой")}</p>}
      {report.findings.map((finding) => (
        <article key={`${finding.category}-${finding.title}`} className={`${card} space-y-2.5`}>
          <div className="flex items-start gap-2">
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: severityColor(finding.severity) }} />
            <div>
              <h3 className="text-[14px] font-bold">{finding.title}</h3>
              <p className="text-[11px] font-semibold" style={{ color: severityColor(finding.severity) }}>
                {t(severityTitle(finding.severity))}{finding.page ? ` ${t("· стр. %lld", finding.page)}` : ""}
              </p>
            </div>
          </div>
          <div className="space-y-2 pl-[18px]">
            {finding.quote && <p className="text-[12px] italic text-slate">«{finding.quote}»</p>}
            <p className="text-[13px]">{finding.explanation}</p>
            <div className="rounded-xl bg-brand-soft p-2.5">
              <p className="text-[11px] font-bold text-brand">{t("Что обсудить")}</p>
              <p className="text-[13px]">{finding.recommendation}</p>
            </div>
          </div>
        </article>
      ))}
      {report.citations.length ? (
        <div className={`${card} space-y-2.5`}>
          <h3 className="text-[14px] font-bold">{t("Источники")}</h3>
          {report.citations.map((citation) => (
            <a key={citation.id} href={citation.url} target="_blank" rel="noopener noreferrer" className="block text-brand">
              <span className="block text-[13px] font-semibold">{citation.title}</span>
              <span className="block truncate text-[11px]">{citation.url}</span>
            </a>
          ))}
        </div>
      ) : (
        <p className={`${card} text-[12px] font-medium text-amber`}>{t("Для выбранной страны нет проверенных правовых источников в базе. Замечания являются общими и не подтверждают нарушение местного закона.")}</p>
      )}
      {report.limitations.map((limitation) => <p key={limitation} className="flex gap-2 text-[12px] text-slate"><Info size={14} className="mt-0.5 shrink-0" />{limitation}</p>)}
      {report.seek_professional_review && (
        <p className="flex gap-2 rounded-xl bg-amber/10 p-3 text-[13px] font-semibold text-amber"><UserRoundSearch size={16} className="shrink-0" />{t("Перед подписанием спорного договора рассмотрите консультацию местного юриста.")}</p>
      )}
      <p className="text-[11px] text-slate">{t("Автоматический анализ может ошибаться и не заменяет консультацию квалифицированного юриста.")}</p>
    </div>
  );
}
