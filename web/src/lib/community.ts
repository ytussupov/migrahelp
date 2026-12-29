import { cache } from "react";
import { HTML_LANG, type Lang } from "@/i18n/config";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";

/** Destination countries used by law news and the community Q&A (lowercase, as stored in the database). */
export const COMMUNITY_COUNTRIES = ["kz", "us", "gb", "fr", "tr", "ae"] as const;
export type CommunityCountry = (typeof COMMUNITY_COUNTRIES)[number];
export const isCommunityCountry = (value: unknown): value is CommunityCountry =>
  typeof value === "string" && (COMMUNITY_COUNTRIES as readonly string[]).includes(value);

export type LocalizedText = Partial<Record<Lang, string>>;

export type LawUpdateRow = {
  id: string;
  country: CommunityCountry;
  title: LocalizedText;
  summary: LocalizedText;
  source_url: string;
  effective_date: string | null;
  published_at: string;
};

/** A law update with title/summary already resolved for one language (safe to pass to client components). */
export type LawUpdate = Omit<LawUpdateRow, "title" | "summary"> & { title: string; summary: string };

export type CommunityQuestion = {
  id: string;
  owner_id: string;
  author_name: string | null;
  country: CommunityCountry;
  city: string | null;
  title: string;
  body: string;
  lang: string;
  answer_count: number;
  created_at: string;
};

export type CommunityAnswer = {
  id: string;
  question_id: string;
  owner_id: string;
  author_name: string | null;
  body: string;
  vote_count: number;
  is_accepted: boolean;
  created_at: string;
};

export const QUESTION_COLUMNS = "id,owner_id,author_name,country,city,title,body,lang,answer_count,created_at";
export const ANSWER_COLUMNS = "id,question_id,owner_id,author_name,body,vote_count,is_accepted,created_at";
const LAW_COLUMNS = "id,country,title,summary,source_url,effective_date,published_at";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function pickText(text: LocalizedText | null | undefined, lang: Lang): string {
  return text?.[lang] || text?.en || text?.ru || "";
}

export function localizeLaw(row: LawUpdateRow, lang: Lang): LawUpdate {
  return { ...row, title: pickText(row.title, lang), summary: pickText(row.summary, lang) };
}

/** "18 ноября 2026" in the page language; `date` may be a timestamp or a plain YYYY-MM-DD date. */
export function formatDate(date: string, lang: Lang): string {
  const value = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00Z`) : new Date(date);
  return new Intl.DateTimeFormat(HTML_LANG[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(value);
}

/** Server-side read through PostgREST with the public key (RLS applies). Returns null on any failure. */
async function rest<T>(path: string, init: { revalidate?: number } = {}): Promise<T | null> {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Accept: "application/json" },
      ...(init.revalidate ? { next: { revalidate: init.revalidate } } : { cache: "no-store" as const }),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchLawUpdates(limit = 100): Promise<LawUpdateRow[]> {
  const rows = await rest<LawUpdateRow[]>(`law_updates?select=${LAW_COLUMNS}&published=eq.true&order=published_at.desc&limit=${limit}`, { revalidate: 3600 });
  return rows ?? [];
}

export async function fetchLawUpdate(id: string): Promise<LawUpdateRow | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(id)) return null;
  const rows = await rest<LawUpdateRow[]>(`law_updates?select=${LAW_COLUMNS}&id=eq.${id}&published=eq.true&limit=1`, { revalidate: 3600 });
  return rows?.[0] ?? null;
}

/** Strip characters that have meaning in PostgREST filter syntax. */
function searchTerm(q: string): string {
  return q.replace(/[(),*%\\:."']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function fetchQuestions({ country, q, limit = 50 }: { country?: CommunityCountry; q?: string; limit?: number }): Promise<CommunityQuestion[] | null> {
  const params = [`select=${QUESTION_COLUMNS}`, "order=created_at.desc", `limit=${limit}`];
  if (country) params.push(`country=eq.${country}`);
  const term = q ? searchTerm(q) : "";
  if (term) {
    const pattern = encodeURIComponent(`*${term}*`);
    params.push(`or=(title.ilike.${pattern},body.ilike.${pattern},city.ilike.${pattern})`);
  }
  return rest<CommunityQuestion[]>(`community_questions?${params.join("&")}`);
}

/** Deduplicated per request (metadata + page share one fetch). */
export const fetchQuestion = cache(async (id: string): Promise<{ question: CommunityQuestion; answers: CommunityAnswer[] } | null> => {
  if (!UUID_RE.test(id)) return null;
  const [questions, answers] = await Promise.all([
    rest<CommunityQuestion[]>(`community_questions?select=${QUESTION_COLUMNS}&id=eq.${id}&limit=1`),
    rest<CommunityAnswer[]>(`community_answers?select=${ANSWER_COLUMNS}&question_id=eq.${id}&order=created_at.asc&limit=200`),
  ]);
  const question = questions?.[0];
  if (!question) return null;
  return { question, answers: sortAnswers(answers ?? []) };
});

/** Accepted answer first, then most upvoted, then oldest. */
export function sortAnswers(answers: CommunityAnswer[]): CommunityAnswer[] {
  return [...answers].sort((a, b) =>
    Number(b.is_accepted) - Number(a.is_accepted) || b.vote_count - a.vote_count || a.created_at.localeCompare(b.created_at));
}

/** Maps database errors (rate limits, RLS) to a translation key. */
export function communityErrorKey(error: { message?: string; code?: string } | null | undefined): string {
  const message = error?.message ?? "";
  if (message.includes("community_rate_limit")) return "Достигнут дневной лимит публикаций. Попробуйте завтра.";
  if (error?.code === "23505") return "Вы уже отправили жалобу на эту запись.";
  if (message.includes("own answer")) return "Нельзя голосовать за свой ответ.";
  if (error?.code === "42501") return "Войдите, чтобы продолжить.";
  return "Не удалось сохранить. Попробуйте ещё раз.";
}
