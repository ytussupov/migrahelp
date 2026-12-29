"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { DOC_TYPES, docTypeTitle } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import {
  daysLeft, DOCUMENT_COLUMNS, lastFour, normalizeDate, normalizeDocType, orgError, PERSON_COLUMNS, TASK_COLUMNS,
  type OrgDocument, type OrgMember, type OrgPerson, type OrgTask,
} from "../orgData";

export type Translate = (key: string, ...args: (string | number)[]) => string;

const PAGE = 1000;

/** PostgREST returns at most 1000 rows per request: page through the whole table. */
async function fetchAll<T>(table: string, columns: string, orgID: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase().from(table).select(columns).eq("org_id", orgID).order(order, { ascending: true }).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

export type OrgData = {
  people: OrgPerson[]; documents: OrgDocument[]; tasks: OrgTask[]; members: OrgMember[];
  loading: boolean; error: string | null; refresh: () => Promise<void>;
  docsByPerson: Map<string, OrgDocument[]>; personByID: Map<string, OrgPerson>;
};

/** Everything the HR cabinet needs for one organization, loaded once and shared by all tabs. */
export function useOrgData(orgID: string): OrgData {
  const { t } = useI18n();
  const [people, setPeople] = useState<OrgPerson[]>([]);
  const [documents, setDocuments] = useState<OrgDocument[]>([]);
  const [tasks, setTasks] = useState<OrgTask[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [p, d, tk, m] = await Promise.all([
        fetchAll<OrgPerson>("org_people", PERSON_COLUMNS, orgID, "full_name"),
        fetchAll<OrgDocument>("org_documents", DOCUMENT_COLUMNS, orgID, "expires_at"),
        fetchAll<OrgTask>("org_tasks", TASK_COLUMNS, orgID, "created_at"),
        supabase().from("organization_members").select("org_id,user_id,role,email,created_at").eq("org_id", orgID).order("created_at"),
      ]);
      if (m.error) throw m.error;
      setPeople(p); setDocuments(d); setTasks(tk); setMembers(m.data as OrgMember[]);
    } catch (caught) { setError(t(orgError(caught, friendlyError))); } finally { setLoading(false); }
  }, [orgID, t]);

  useEffect(() => { setLoading(true); void refresh(); }, [refresh]);

  const docsByPerson = useMemo(() => {
    const map = new Map<string, OrgDocument[]>();
    for (const doc of documents) map.set(doc.person_id, [...(map.get(doc.person_id) ?? []), doc]);
    return map;
  }, [documents]);
  const personByID = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  return { people, documents, tasks, members, loading, error, refresh, docsByPerson, personByID };
}

// ---- Dates -------------------------------------------------------------------------------------------------

export const todayISO = () => { const d = new Date(); return isoDate(d); };
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

export function expiryLabel(t: Translate, days: number | null): string {
  if (days === null) return "—";
  if (days < 0) return t("просрочено %@ дн.", -days);
  if (days === 0) return t("истекает сегодня");
  return t("через %@ дн.", days);
}

export const isOpenTask = (task: OrgTask) => task.status !== "done";
export const isOverdueTask = (task: OrgTask) => isOpenTask(task) && !!task.due_date && task.due_date < todayISO();

/** "Иванов Иван" → "Иванов И." */
export function shortName(full: string): string {
  const words = full.trim().split(/\s+/);
  return words.length >= 2 ? `${words[0]} ${words[1].charAt(0)}.` : full.trim();
}

/** Expiry bucket of a person: worst of their documents. */
export type ExpiryBucket = "expired" | "d7" | "d30" | "ok" | "none";
export function personBucket(docs: OrgDocument[]): ExpiryBucket {
  const days = docs.map((doc) => daysLeft(doc.expires_at)).filter((d): d is number => d !== null);
  if (!days.length) return "none";
  const min = Math.min(...days);
  if (min < 0) return "expired";
  if (min <= 7) return "d7";
  if (min <= 30) return "d30";
  return "ok";
}

// ---- Export ------------------------------------------------------------------------------------------------

const excelCell = (value: string) => {
  // Neutralise spreadsheet formulas (CSV injection) and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Excel (RU locale) friendly CSV: UTF-8 BOM, `;` separator, CRLF. */
export function toExcelCSV(rows: string[][]): string {
  return `\uFEFF${rows.map((row) => row.map(excelCell).join(";")).join("\r\n")}\r\n`;
}

export function exportPeopleCSV(t: Translate, people: OrgPerson[], docsByPerson: Map<string, OrgDocument[]>, statusTitle: (id: string) => string): string {
  const header = ["ФИО", "Гражданство", "Должность", "Отдел", "Email", "Телефон", "Дата приёма", "Статус", "Документ", "Номер (последние 4)", "Дата выдачи", "Действует до", "Дней осталось", "Заметки"].map((h) => t(h));
  const rows: string[][] = [header];
  for (const p of people) {
    const base = [p.full_name, p.citizenship ?? "", p.position_or_program ?? "", p.department ?? "", p.email ?? "", p.phone ?? "", p.hire_date ?? "", t(statusTitle(p.status))];
    const docs = docsByPerson.get(p.id) ?? [];
    if (!docs.length) rows.push([...base, "", "", "", "", "", p.notes ?? ""]);
    for (const doc of docs) {
      const days = daysLeft(doc.expires_at);
      rows.push([...base, t(docTypeTitle(doc.doc_type)), doc.number_last4 ?? "", doc.issued_at ?? "", doc.expires_at ?? "", days === null ? "" : String(days), doc.notes ?? ""]);
    }
  }
  return toExcelCSV(rows);
}

export const fileSlug = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "org";

// ---- iCalendar ---------------------------------------------------------------------------------------------

const icsText = (value: string) => value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds lines longer than 75 octets (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const len = new TextEncoder().encode(char).length;
    if (size + len > (parts.length ? 74 : 75)) { parts.push(current); current = ""; size = 0; }
    current += char; size += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export type IcsEvent = { uid: string; date: string; summary: string; description: string };

/** All-day events with a reminder 14 days before (Google Calendar / Outlook / Apple Calendar). */
export function buildICS(calendarName: string, events: IcsEvent[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MigraHelp//Business//RU", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${icsText(calendarName)}`];
  for (const event of events) {
    const start = event.date.replace(/-/g, "");
    const end = addDays(event.date, 1).replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${event.uid}@migrahelp.org`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsText(event.summary)}`, `DESCRIPTION:${icsText(event.description)}`, "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(event.summary)}`, "TRIGGER:-P14D", "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

// ---- Import ------------------------------------------------------------------------------------------------

export const IMPORT_FIELDS = [
  { id: "full_name", title: "ФИО", required: true, aliases: ["фио", "имя", "ф.и.о.", "full name", "full_name", "name", "employee", "сотрудник"] },
  { id: "citizenship", title: "Гражданство", aliases: ["гражданство", "страна", "citizenship", "nationality", "country"] },
  { id: "position_or_program", title: "Должность", aliases: ["должность", "должность / программа", "программа", "position", "position_or_program", "job title", "title", "program"] },
  { id: "department", title: "Отдел", aliases: ["отдел", "подразделение", "департамент", "факультет", "department", "dept", "division", "faculty"] },
  { id: "email", title: "Email", aliases: ["email", "e-mail", "почта", "эл. почта", "электронная почта"] },
  { id: "phone", title: "Телефон", aliases: ["телефон", "тел", "phone", "mobile", "мобильный"] },
  { id: "hire_date", title: "Дата приёма", aliases: ["дата приёма", "дата приема", "принят", "hire date", "hire_date", "start date"] },
  { id: "status", title: "Статус", aliases: ["статус", "status"] },
  { id: "doc_type", title: "Документ", aliases: ["документ", "тип документа", "вид документа", "document", "doc_type", "document type"] },
  { id: "number_last4", title: "Номер (последние 4)", aliases: ["номер (последние 4)", "номер", "последние 4", "номер документа", "number", "number_last4", "document number", "last 4"] },
  { id: "issued_at", title: "Дата выдачи", aliases: ["дата выдачи", "выдан", "issued", "issued_at", "issue date", "date of issue"] },
  { id: "expires_at", title: "Действует до", aliases: ["действует до", "срок действия", "дата окончания", "истекает", "expires", "expires_at", "expiry", "expiry date", "valid until", "expiration date"] },
  { id: "notes", title: "Заметки", aliases: ["заметки", "примечание", "комментарий", "notes", "note", "comment"] },
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number]["id"];
export type ImportMapping = Record<ImportField, number>; // column index, -1 = not mapped

const normHeader = (value: string) => value.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");

/** Auto-detects columns by Russian / English names and by the field title in the current UI language. */
export function detectMapping(header: string[], t?: Translate): ImportMapping {
  const names = header.map(normHeader);
  const used = new Set<number>();
  const mapping = {} as ImportMapping;
  for (const field of IMPORT_FIELDS) {
    const aliases = [...field.aliases, ...(t ? [t(field.title)] : [])].map(normHeader);
    let index = names.findIndex((name, i) => !used.has(i) && aliases.includes(name));
    if (index < 0) index = names.findIndex((name, i) => !used.has(i) && aliases.some((alias) => alias.length > 3 && name.startsWith(alias)));
    mapping[field.id] = index;
    if (index >= 0) used.add(index);
  }
  return mapping;
}

export type ImportRow = Record<ImportField, string>;
export type CheckedRow = { line: number; row: ImportRow; errors: string[]; warnings: string[] };

/** Excel may store dates as serial numbers when saved as CSV with general format. */
function excelSerialDate(value: string): string | null {
  if (!/^\d{5}$/.test(value)) return null;
  const date = new Date(Date.UTC(1899, 11, 30) + Number(value) * 86_400_000);
  return date.toISOString().slice(0, 10);
}

const STATUS_ALIASES: Record<string, string> = {
  active: "active", активен: "active", работает: "active", onboarding: "onboarding", оформляется: "onboarding",
  left: "left", выбыл: "left", уволен: "left",
};

/** Normalises a parsed CSV row and collects validation messages (translation keys). */
export function checkRow(cells: string[], mapping: ImportMapping, line: number): CheckedRow {
  const raw = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.id, mapping[f.id] >= 0 ? (cells[mapping[f.id]] ?? "").trim() : ""])) as ImportRow;
  const errors: string[] = [];
  const warnings: string[] = [];
  const row = { ...raw };
  if (!row.full_name) errors.push("Не указано ФИО");
  else if (row.full_name.length > 120) errors.push("ФИО длиннее 120 символов");
  const dateErrors = { hire_date: "Неверная дата приёма", issued_at: "Неверная дата выдачи", expires_at: "Неверная дата окончания" } as const;
  for (const key of ["hire_date", "issued_at", "expires_at"] as const) {
    if (!raw[key]) continue;
    const date = normalizeDate(raw[key]) ?? excelSerialDate(raw[key]);
    if (!date || Number.isNaN(Date.parse(date))) { errors.push(dateErrors[key]); row[key] = ""; } else row[key] = date;
  }
  if (row.issued_at && row.expires_at && row.issued_at > row.expires_at) errors.push("Дата окончания раньше даты выдачи.");
  if (raw.number_last4) {
    const clean = raw.number_last4.replace(/[^A-Za-z0-9]/g, "");
    if (clean.length > 4) warnings.push("Полный номер обрезан до последних 4 символов");
    row.number_last4 = lastFour(raw.number_last4) ?? "";
  }
  if (raw.doc_type) {
    const byTitle = DOC_TYPES.find((d) => normHeader(d.title) === normHeader(raw.doc_type) || (raw.doc_type.length >= 3 && normHeader(d.title).startsWith(normHeader(raw.doc_type))));
    const type = byTitle?.id ?? normalizeDocType(raw.doc_type) ?? "other";
    if (type === "other" && normHeader(raw.doc_type) !== "other") warnings.push("Неизвестный тип документа — будет «Другой документ»");
    row.doc_type = type;
  } else if (raw.expires_at || raw.number_last4) {
    row.doc_type = "other";
    warnings.push("Тип документа не указан — будет «Другой документ»");
  }
  if (raw.status) {
    const status = STATUS_ALIASES[normHeader(raw.status)];
    row.status = status ?? "active";
    if (!status) warnings.push("Неизвестный статус — будет «Активен»");
  }
  if (row.phone.length > 30) { row.phone = row.phone.slice(0, 30); warnings.push("Телефон обрезан до 30 символов"); }
  return { line, row, errors, warnings };
}

export function importTemplateCSV(t: Translate): string {
  return toExcelCSV([
    IMPORT_FIELDS.map((f) => t(f.title)),
    ["Иванов Иван", "Узбекистан", "Инженер", "IT", "ivan@example.com", "+7 700 000 00 00", "2026-02-01", "active", "Разрешение на работу", "1234", "15.01.2026", "15.01.2027", ""],
  ]);
}
