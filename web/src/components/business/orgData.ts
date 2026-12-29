import { DOC_TYPES, type OrgKind, type OrgRole } from "@/data/business";

export type Organization = {
  id: string; name: string; kind: OrgKind; country: string; city: string | null; contact_email: string | null;
  plan: "free" | "pro"; seats: number; created_at: string;
};
export type OrgMembership = { org_id: string; role: OrgRole };
export type OrgMember = { org_id: string; user_id: string; role: OrgRole; email: string | null; created_at: string };
export type OrgPerson = {
  id: string; org_id: string; full_name: string; citizenship: string | null; position_or_program: string | null;
  email: string | null; status: string; notes: string | null; created_at: string;
  department: string | null; hire_date: string | null; phone: string | null;
};
export type OrgDocument = {
  id: string; org_id: string; person_id: string; doc_type: string; number_last4: string | null;
  issued_at: string | null; expires_at: string | null; notes: string | null;
};
export type TaskStatus = "open" | "in_progress" | "done";
export type OrgTask = {
  id: string; org_id: string; person_id: string | null; document_id: string | null; title: string; due_date: string | null;
  assignee_id: string | null; status: TaskStatus; created_by: string | null; created_at: string; done_at: string | null;
};
export const TASK_COLUMNS = "id,org_id,person_id,document_id,title,due_date,assignee_id,status,created_by,created_at,done_at";
export const TASK_STATUSES: { id: TaskStatus; title: string }[] = [
  { id: "open", title: "Открыта" }, { id: "in_progress", title: "В работе" }, { id: "done", title: "Выполнена" },
];
export type OrgAuditEntry = {
  id: number; org_id: string; actor_id: string | null; actor_email: string | null; action: "insert" | "update" | "delete";
  entity: "person" | "document" | "task" | "member"; entity_id: string | null; created_at: string;
  summary: { person_id?: string; name?: string; doc_type?: string; expires_at?: string; title?: string; status?: string; email?: string; role?: string; fields?: string[] };
};
export type OrgInvite = { id: string; org_id: string; email: string; role: OrgRole; token: string; expires_at: string; accepted_at: string | null };

export const ORG_COLUMNS = "id,name,kind,country,city,contact_email,plan,seats,created_at";
export const PERSON_COLUMNS = "id,org_id,full_name,citizenship,position_or_program,email,status,notes,created_at,department,hire_date,phone";
export const DOCUMENT_COLUMNS = "id,org_id,person_id,doc_type,number_last4,issued_at,expires_at,notes";

export const seatLimit = (org: Organization) => (org.plan === "free" ? Math.min(org.seats, 5) : org.seats);

/** Keeps only the last 4 letters/digits of a document number (the database rejects anything longer). */
export function lastFour(value: string): string | null {
  const clean = value.replace(/[^A-Za-z0-9]/g, "");
  return clean ? clean.slice(-4) : null;
}

// ---- Expiry ------------------------------------------------------------------------------------------------

export type Tone = "red" | "amber" | "green" | "none";
export const TONE_COLOR: Record<Tone, string> = { red: "#dc2626", amber: "var(--amber)", green: "var(--emerald)", none: "var(--slate)" };

const todayUTC = () => { const now = new Date(); return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()); };

/** Whole days until a `YYYY-MM-DD` date (negative when already expired); null without a date. */
export function daysLeft(date: string | null): number | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Math.round((Date.UTC(y, m - 1, d) - todayUTC()) / 86_400_000);
}

/** red: expired or ≤ 30 days, amber: ≤ 60 days, green: later. */
export function toneFor(days: number | null): Tone {
  if (days === null) return "none";
  if (days <= 30) return "red";
  if (days <= 60) return "amber";
  return "green";
}

const RANK: Record<Tone, number> = { red: 3, amber: 2, green: 1, none: 0 };
export const worstTone = (tones: Tone[]): Tone => tones.reduce<Tone>((worst, tone) => (RANK[tone] > RANK[worst] ? tone : worst), "none");

// ---- CSV ---------------------------------------------------------------------------------------------------

export const CSV_COLUMNS = ["full_name", "citizenship", "position_or_program", "email", "status", "doc_type", "number_last4", "issued_at", "expires_at", "notes"] as const;
type CsvColumn = (typeof CSV_COLUMNS)[number];
export type CsvRow = Record<CsvColumn, string>;

const escapeCell = (value: string) => (/[",;\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function toCSV(people: OrgPerson[], documents: OrgDocument[]): string {
  const lines = [CSV_COLUMNS.join(",")];
  for (const person of people) {
    const base = [person.full_name, person.citizenship ?? "", person.position_or_program ?? "", person.email ?? "", person.status];
    const docs = documents.filter((doc) => doc.person_id === person.id);
    if (!docs.length) lines.push([...base, "", "", "", "", person.notes ?? ""].map(escapeCell).join(","));
    for (const doc of docs) {
      lines.push([...base, doc.doc_type, doc.number_last4 ?? "", doc.issued_at ?? "", doc.expires_at ?? "", doc.notes ?? ""].map(escapeCell).join(","));
    }
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** Minimal RFC 4180 parser; the delimiter (comma or semicolon, as Excel uses in RU locales) is detected from the header. */
export function parseCSV(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; } else if (char === '"') quoted = false; else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

/** Accepts `YYYY-MM-DD` or `DD.MM.YYYY`; returns ISO date or null. */
export function normalizeDate(value: string): string | null {
  const text = value.trim();
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  match = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return null;
}

/** Maps a document type cell (id or Russian title) to a known id. */
export function normalizeDocType(value: string): string | null {
  const text = value.trim().toLowerCase();
  if (!text) return null;
  const found = DOC_TYPES.find((item) => item.id === text || item.title.toLowerCase() === text);
  return found ? found.id : "other";
}

export function rowsToRecords(rows: string[][]): CsvRow[] {
  const [header, ...body] = rows;
  if (!header) return [];
  const index = header.map((name) => name.trim().toLowerCase());
  return body.map((cells) => Object.fromEntries(CSV_COLUMNS.map((column) => {
    const at = index.indexOf(column);
    return [column, at >= 0 ? (cells[at] ?? "").trim() : ""];
  })) as CsvRow).filter((row) => row.full_name);
}

export function downloadText(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Database errors → translation keys. */
export function orgError(error: unknown, fallback: (e: unknown) => string): string {
  const object = (error ?? {}) as { message?: string; hint?: string };
  const text = `${object.message ?? ""} ${object.hint ?? ""}`;
  if (text.includes("seat limit") || text.includes("seat_limit")) return "Достигнут лимит людей для вашего тарифа. Чтобы добавить больше, перейдите на Pro.";
  if (text.includes("invite_email_mismatch") || text.includes("invite email mismatch")) return "Приглашение отправлено на другой email. Войдите в аккаунт с этим адресом.";
  if (text.includes("invite_invalid") || text.includes("invite invalid")) return "Приглашение недействительно или истекло. Попросите коллегу создать новое.";
  if (text.includes("organization limit")) return "Можно создать не больше 5 организаций.";
  if (text.includes("number_last4")) return "Укажите только последние 4 символа номера.";
  if (text.includes("assignee_not_member")) return "Исполнитель должен быть участником команды.";
  if (text.includes("import_too_many_rows")) return "За один раз можно импортировать не больше 1000 строк.";
  return fallback(error);
}
