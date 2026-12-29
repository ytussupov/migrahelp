"use client";

import { AlertTriangle, CheckCircle2, FileSpreadsheet, FileUp, Loader2, ShieldCheck } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Button, inputClass, Notice } from "@/components/ui";
import { docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { downloadText, orgError, parseCSV, seatLimit, type Organization } from "../orgData";
import { checkRow, detectMapping, IMPORT_FIELDS, importTemplateCSV, type ImportField, type ImportMapping, type OrgData } from "./hrData";

const MAX_ROWS = 1000;
const MAX_XLSX_BYTES = 5_000_000;
type Sheet = { name: string; rows: string[][] };
type Result = { created_people: number; created_documents: number; skipped: number; errors: { row: number; error: string }[]; dry_run: boolean };

const SERVER_ERRORS: Record<string, string> = {
  seat_limit: "Достигнут лимит мест по тарифу",
  date_invalid: "Неверная дата",
  name_required: "Не указано ФИО",
  name_too_long: "ФИО длиннее 120 символов",
  dates_order: "Дата окончания раньше даты выдачи.",
  row_invalid: "Строка не распознана",
};

/** Excel "CSV (разделители — точка с запятой)" in RU Windows is saved in Windows-1251, "CSV UTF-8" in UTF-8. */
function decodeText(buffer: ArrayBuffer): string {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); } catch { /* not UTF-8 */ }
  try { return new TextDecoder("windows-1251").decode(buffer); } catch { return new TextDecoder().decode(buffer); }
}

/** One spreadsheet cell → text. Date cells become ISO dates; numbers arrive as the raw stored text (see `parseNumber`). */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).trim();
}

/** Reads every sheet of an .xlsx file in the browser; the parser is loaded only when an Excel file is chosen. */
async function readWorkbook(file: File): Promise<Sheet[]> {
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  // parseNumber keeps numbers as the stored text, so long document numbers never turn into 1.23E+20.
  const sheets = await readXlsxFile<string>(file, { parseNumber: (value: string) => value, worker: false });
  return sheets.map(({ sheet, data }) => ({
    name: sheet,
    rows: data.map((row) => row.map(cellText)).filter((row) => row.some((value) => value)),
  }));
}

/** CSV / Excel import: upload → map columns → validate → dry run → import (one RPC call, ≤ 1000 rows). */
export function ImportWizard({ org, data, onClose }: { org: Organization; data: OrgData; onClose: () => void }) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"dry" | "real" | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [showOnlyProblems, setShowOnlyProblems] = useState(false);

  const header = table[0] ?? [];
  const body = useMemo(() => table.slice(1), [table]);
  const checked = useMemo(() => (mapping ? body.map((cells, i) => checkRow(cells, mapping, i + 2)) : []), [body, mapping]);
  const valid = checked.filter((r) => !r.errors.length);
  const invalidCount = checked.length - valid.length;
  const trimmedNumbers = checked.filter((r) => r.warnings.includes("Полный номер обрезан до последних 4 символов")).length;
  const freeSeats = Math.max(0, seatLimit(org) - data.people.length);

  /** Validates a parsed table (header + rows) and opens the column mapping step. */
  function applyTable(rows: string[][]) {
    setResult(null);
    if (rows.length < 2) { setTable([]); setMapping(null); setError(t("В файле нет строк с данными.")); return; }
    if (rows.length - 1 > MAX_ROWS) { setTable([]); setMapping(null); setError(t("За один раз можно импортировать не больше 1000 строк.")); return; }
    setError(null);
    setTable(rows);
    setMapping(detectMapping(rows[0], t));
  }

  function pickSheet(index: number) {
    setSheetIndex(index);
    applyTable(sheets[index]?.rows ?? []);
  }

  async function load(file: File) {
    setError(null); setResult(null); setTable([]); setMapping(null); setSheets([]); setSheetIndex(0);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xls") || lower.endsWith(".xlsm") || lower.endsWith(".xlsb")) {
      setError(t("Этот формат Excel не поддерживается. Сохраните файл как «Книга Excel (.xlsx)» или CSV и загрузите снова."));
      return;
    }
    if (lower.endsWith(".xlsx")) {
      if (file.size > MAX_XLSX_BYTES) { setError(t("Файл слишком большой (максимум 5 МБ).")); return; }
      setReading(true);
      try {
        const book = await readWorkbook(file);
        const first = book.findIndex((sheet) => sheet.rows.length > 1);
        setFileName(file.name);
        setSheets(book);
        setSheetIndex(Math.max(0, first));
        applyTable(book[Math.max(0, first)]?.rows ?? []);
      } catch {
        setError(t("Не удалось прочитать файл Excel. Проверьте, что это файл .xlsx, или сохраните его как CSV."));
      } finally { setReading(false); }
      return;
    }
    if (file.size > 2_000_000) { setError(t("Файл слишком большой (максимум 2 МБ).")); return; }
    setFileName(file.name);
    applyTable(parseCSV(decodeText(await file.arrayBuffer())));
  }

  async function run(dryRun: boolean) {
    if (!valid.length) return;
    setBusy(dryRun ? "dry" : "real"); setError(null);
    const payload = valid.map((r) => r.row);
    const { data: response, error: rpcError } = await supabase().rpc("org_import_people", { p_org_id: org.id, p_rows: payload, p_dry_run: dryRun });
    setBusy(null);
    if (rpcError) { setError(t(orgError(rpcError, friendlyError))); return; }
    const res = response as Result;
    // Server row numbers refer to the payload: map them back to file lines.
    res.errors = (res.errors ?? []).map((e) => ({ ...e, row: valid[e.row - 1]?.line ?? e.row }));
    setResult(res);
    if (!dryRun) void data.refresh();
  }

  const caption = "text-[13px] font-semibold text-slate";
  const sheetPicker = (
    <label className="flex flex-wrap items-center gap-2">
      <span className={caption}>{t("Лист Excel")}</span>
      <select value={sheetIndex} onChange={(e) => pickSheet(Number(e.target.value))} className={`${inputClass} h-9 w-auto min-w-0 max-w-full`}>
        {sheets.map((sheet, i) => <option key={`${i}-${sheet.name}`} value={i}>{sheet.name || t("Лист %@", i + 1)} · {t("строк: %@", Math.max(0, sheet.rows.length - 1))}</option>)}
      </select>
    </label>
  );

  if (!mapping) {
    return (
      <div className="space-y-4">
        <p className="text-[14px] text-slate">{t("Загрузите таблицу сотрудников в формате Excel (.xlsx) или CSV. Одна строка — один документ сотрудника (у сотрудника может быть несколько строк). Колонки распознаются автоматически: ФИО, Гражданство, Должность, Отдел, Документ, Номер (последние 4), Дата выдачи, Действует до.")}</p>
        <Notice>{t("Файл Excel можно загрузить как есть: первая строка листа — заголовки колонок. Даты — ячейки-даты Excel, ДД.ММ.ГГГГ или ГГГГ-ММ-ДД.")}</Notice>
        <p className="flex items-start gap-1.5 text-[13px] text-slate"><ShieldCheck size={15} className="mt-px shrink-0 text-emerald" />{t("Храните только последние 4 символа номера")}. {t("Если в файле полный номер, мы сохраним только последние 4 символа.")}</p>
        {sheets.length > 1 && sheetPicker}
        {error && <Notice tone="red">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={reading} onClick={() => fileRef.current?.click()}>{reading ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}{t("Выбрать файл")}</Button>
          <Button variant="soft" onClick={() => downloadText("migrahelp-shablon-sotrudniki.csv", importTemplateCSV(t))}><FileSpreadsheet size={16} />{t("Скачать шаблон CSV")}</Button>
        </div>
        <input ref={fileRef} type="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xls" className="hidden"
          onChange={(e) => { const file = e.target.files?.[0]; if (file) void load(file); e.target.value = ""; }} />
      </div>
    );
  }

  const preview = (showOnlyProblems ? checked.filter((r) => r.errors.length || r.warnings.length) : checked).slice(0, 100);

  return (
    <div className="space-y-5">
      <p className="text-[13px] text-slate">{fileName} · {t("строк: %@", body.length)} · <button type="button" className="font-semibold text-brand" onClick={() => { setMapping(null); setTable([]); setResult(null); setSheets([]); }}>{t("Выбрать другой файл")}</button></p>
      {sheets.length > 1 && sheetPicker}

      <section className="space-y-2">
        <h3 className="text-[15px] font-bold">{t("1. Сопоставьте колонки")}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {IMPORT_FIELDS.map((field) => (
            <label key={field.id} className="flex items-center gap-2">
              <span className={`${caption} w-40 shrink-0`}>{t(field.title)}{"required" in field && field.required && " *"}</span>
              <select value={mapping[field.id]} onChange={(e) => { setResult(null); setMapping({ ...mapping, [field.id as ImportField]: Number(e.target.value) }); }} className={`${inputClass} h-9 min-w-0`}>
                <option value={-1}>{t("— не импортировать —")}</option>
                {header.map((name, i) => <option key={i} value={i}>{name || t("Колонка %@", i + 1)}</option>)}
              </select>
            </label>
          ))}
        </div>
        {mapping.full_name < 0 && <Notice tone="red">{t("Укажите колонку с ФИО.")}</Notice>}
      </section>

      <section className="space-y-2">
        <h3 className="text-[15px] font-bold">{t("2. Проверьте данные")}</h3>
        <div className="flex flex-wrap gap-2 text-[13px]">
          <span className="rounded-full bg-emerald/15 px-2.5 py-1 font-semibold text-emerald">{t("Готово к импорту: %@", valid.length)}</span>
          {invalidCount > 0 && <span className="rounded-full bg-red-600/10 px-2.5 py-1 font-semibold text-red-600">{t("С ошибками (будут пропущены): %@", invalidCount)}</span>}
          {trimmedNumbers > 0 && <span className="rounded-full bg-amber/15 px-2.5 py-1 font-semibold text-amber">{t("Номера обрезаны до 4 символов: %@", trimmedNumbers)}</span>}
          <span className="rounded-full bg-card px-2.5 py-1 text-slate">{t("Свободных мест: %@", freeSeats)}</span>
        </div>
        {trimmedNumbers > 0 && <Notice>{t("В файле есть полные номера документов. Мы сохраним только последние 4 символа — удалите полные номера и из исходного файла.")}</Notice>}
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={showOnlyProblems} onChange={(e) => setShowOnlyProblems(e.target.checked)} className="size-4 accent-[var(--brand)]" />{t("Показывать только строки с замечаниями")}</label>
        <div className="max-h-80 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-[12px]">
            <thead className="sticky top-0 bg-card text-slate">
              <tr><th className="px-2 py-2">#</th><th className="px-2 py-2">{t("ФИО")}</th><th className="px-2 py-2">{t("Документ")}</th><th className="px-2 py-2">{t("Номер")}</th><th className="px-2 py-2">{t("Действует до")}</th><th className="px-2 py-2">{t("Проверка")}</th></tr>
            </thead>
            <tbody>
              {preview.map((r) => (
                <tr key={r.line} className="border-t border-line align-top">
                  <td className="px-2 py-1.5 text-slate">{r.line}</td>
                  <td className="px-2 py-1.5">{r.row.full_name || "—"}{r.row.department && <span className="text-slate"> · {r.row.department}</span>}</td>
                  <td className="px-2 py-1.5">{r.row.doc_type ? t(docTypeTitle(r.row.doc_type)) : "—"}</td>
                  <td className="px-2 py-1.5">{r.row.number_last4 ? `••${r.row.number_last4}` : "—"}</td>
                  <td className="px-2 py-1.5">{r.row.expires_at || "—"}</td>
                  <td className="px-2 py-1.5">
                    {r.errors.map((e) => <p key={e} className="text-red-600">{t(e)}</p>)}
                    {r.warnings.map((w) => <p key={w} className="text-amber">{t(w)}</p>)}
                    {!r.errors.length && !r.warnings.length && <CheckCircle2 size={14} className="text-emerald" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {checked.length > preview.length && <p className="text-[12px] text-slate">{t("Показаны первые %@ строк.", preview.length)}</p>}
      </section>

      {error && <Notice tone="red">{error}</Notice>}
      {result && (
        <div className={`space-y-1 rounded-2xl p-3.5 text-[14px] ${result.dry_run ? "bg-brand-soft" : "bg-emerald/15"}`}>
          <p className="font-semibold">{result.dry_run ? t("Пробный прогон (ничего не сохранено)") : t("Импорт завершён")}</p>
          <p>{t("Новых сотрудников: %@ · документов: %@ · пропущено (уже есть): %@", result.created_people, result.created_documents, result.skipped)}</p>
          {result.errors.length > 0 && (
            <div className="text-red-600">
              <p className="flex items-center gap-1 font-semibold"><AlertTriangle size={14} />{t("Ошибок: %@", result.errors.length)}</p>
              <ul className="max-h-32 overflow-auto text-[12px]">
                {result.errors.slice(0, 50).map((e) => <li key={`${e.row}-${e.error}`}>{t("Строка %@", e.row)}: {t(SERVER_ERRORS[e.error] ?? SERVER_ERRORS.row_invalid)}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="soft" disabled={!!busy || !valid.length || mapping.full_name < 0} onClick={() => void run(true)}>
          {busy === "dry" && <Loader2 size={16} className="animate-spin" />}{t("Пробный прогон")}</Button>
        {result && !result.dry_run ? (
          <Button onClick={onClose}>{t("Готово")}</Button>
        ) : (
          <Button disabled={!!busy || !valid.length || mapping.full_name < 0} onClick={() => void run(false)}>
            {busy === "real" && <Loader2 size={16} className="animate-spin" />}{t("Импортировать %@ строк", valid.length)}</Button>
        )}
      </div>
    </div>
  );
}
