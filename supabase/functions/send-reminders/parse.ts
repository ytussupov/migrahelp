// Parses the deadline JSON that the iOS app and the website keep in `user_sync`.
//
// Shapes (both platforms write the same Codable JSON):
//   migrahelp.legalization.deadlines.v1  [{ id, title, dueDate, detail, sourceURL?, isCompleted }]
//   migrahelp.document.reminders         [{ id, title, expiry }]
// iOS stores both as `kind = 'data'` (base64 of the JSON bytes); the web uses the same kind for these keys.
// Dates come from Swift's default JSONEncoder: seconds since 2001-01-01 (the web mirrors that), stored as
// local midnight of the chosen day. ISO strings and Unix milliseconds are accepted too, for robustness.

export type ReminderItem = {
  key: string;          // stable per item: "deadline:<id>" / "document:<id>"
  kind: "deadline" | "document";
  title: string;        // raw stored title (Russian source string for built-in deadlines)
  dueDate: string;      // YYYY-MM-DD in the user's time zone
};

const SWIFT_EPOCH_MS = Date.UTC(2001, 0, 1);
const MAX_ITEMS = 300;

export function decodeSyncValue(kind: string | null, value: string | null): unknown {
  if (!value) return null;
  let text = value;
  if (kind === "data") {
    try {
      const bytes = Uint8Array.from(atob(value.trim()), (char) => char.charCodeAt(0));
      text = new TextDecoder().decode(bytes);
    } catch {
      return null;
    }
  }
  try {
    const parsed = JSON.parse(text);
    // Some writers double-encode (a JSON string holding JSON).
    if (typeof parsed === "string") { try { return JSON.parse(parsed); } catch { return null; } }
    return parsed;
  } catch {
    return null;
  }
}

/** Instant (ms) for a stored date value, or null. */
export function dateValueToMillis(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    // Unix milliseconds are > 1e11; anything smaller is Swift reference-date seconds (JSONEncoder default).
    return value > 1e11 ? value : SWIFT_EPOCH_MS + value * 1000;
  }
  if (typeof value === "string" && value.trim()) {
    const text = value.trim();
    if (/^-?\d+(\.\d+)?$/.test(text)) return dateValueToMillis(Number(text));
    const plain = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (plain) return Date.UTC(+plain[1], +plain[2] - 1, +plain[3], 12); // noon UTC → same day everywhere ±12h
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/** Calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function dayInZone(millis: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(millis));
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(millis));
  }
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const toUTC = (day: string) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
}

function stableId(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim()) return value.trim().toUpperCase().slice(0, 64);
  // Hash-free fallback: the title + date identify the entry well enough for deduplication.
  return fallback.slice(0, 120);
}

function cleanTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const title = value.replace(/\s+/g, " ").trim();
  return title ? title.slice(0, 160) : null;
}

export function parseDeadlines(raw: unknown, timeZone: string): ReminderItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ReminderItem[] = [];
  for (const entry of raw.slice(0, MAX_ITEMS)) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    if (record.isCompleted === true || record.isCompleted === 1 || record.isCompleted === "true") continue;
    const title = cleanTitle(record.title);
    const millis = dateValueToMillis(record.dueDate ?? record.due_date ?? record.date);
    if (!title || millis === null) continue;
    const dueDate = dayInZone(millis, timeZone);
    items.push({ key: `deadline:${stableId(record.id, `${title}|${dueDate}`)}`, kind: "deadline", title, dueDate });
  }
  return items;
}

export function parseDocumentReminders(raw: unknown, timeZone: string): ReminderItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ReminderItem[] = [];
  for (const entry of raw.slice(0, MAX_ITEMS)) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const title = cleanTitle(record.title);
    const millis = dateValueToMillis(record.expiry ?? record.expiryDate ?? record.dueDate);
    if (!title || millis === null) continue;
    const dueDate = dayInZone(millis, timeZone);
    items.push({ key: `document:${stableId(record.id, `${title}|${dueDate}`)}`, kind: "document", title, dueDate });
  }
  return items;
}

/**
 * The reminder stage due today: the smallest lead L with 0 ≤ daysLeft ≤ L. Missed runs and items added late
 * still get one reminder for the current stage; each stage is sent once (see reminder_log).
 */
export function currentStage(daysLeft: number, leadDays: number[]): number | null {
  if (daysLeft < 0) return null;
  const stages = [...new Set(leadDays.filter((day) => Number.isInteger(day) && day >= 0))].sort((a, b) => a - b);
  return stages.find((lead) => daysLeft <= lead) ?? null;
}
