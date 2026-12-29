"use client";

import { supabase } from "./supabase";

/**
 * B2B leads from /business (migration 202612100001_business_leads.sql). The public form calls
 * submit_business_lead (anon + authenticated); the owner works them on /admin/leads via the admin_* RPCs.
 */
export const LEAD_SEGMENTS = ["employer", "university", "agency", "other"] as const;
export const LEAD_SIZES = ["1-10", "11-50", "51-200", "200+"] as const;
export const LEAD_STATUSES = ["new", "contacted", "pilot", "won", "lost"] as const;
export type LeadSegment = (typeof LEAD_SEGMENTS)[number];
export type LeadSize = (typeof LEAD_SIZES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Russian source keys (translated with t()). */
export const SEGMENT_LABELS: Record<LeadSegment, string> = {
  employer: "Работодатель",
  university: "Вуз или колледж",
  agency: "Релокационное агентство",
  other: "Другое",
};
export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "Новые",
  contacted: "Связались",
  pilot: "Пилот",
  won: "Клиенты",
  lost: "Отказ",
};

export const LEAD_LIMITS = { company: 160, contactName: 120, phone: 32, email: 254, city: 80, comment: 1000 } as const;

export type LeadInput = {
  company: string; contactName: string; phone: string; email: string; city: string;
  segment: LeadSegment; sizeBucket: LeadSize; comment: string; source: string; honeypot: string;
};

const REASONS: Record<string, string> = {
  invalid_company: "Укажите название организации.",
  invalid_contact_name: "Укажите контактное лицо.",
  contact_required: "Укажите телефон или email.",
  invalid_phone: "Проверьте номер телефона.",
  invalid_email: "Проверьте email.",
  comment_too_long: "Комментарий слишком длинный.",
  rate_limited: "Слишком много заявок. Попробуйте через час или напишите нам напрямую.",
};
const GENERIC = "Не удалось отправить заявку. Попробуйте ещё раз.";

export async function submitBusinessLead(input: LeadInput): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { data, error } = await supabase().rpc("submit_business_lead", {
    p_company: input.company.trim(),
    p_contact_name: input.contactName.trim(),
    p_phone: input.phone.trim() || null,
    p_email: input.email.trim() || null,
    p_city: input.city.trim() || null,
    p_segment: input.segment,
    p_size_bucket: input.sizeBucket,
    p_comment: input.comment.trim() || null,
    p_source: input.source || null,
    p_hp: input.honeypot || null,
  });
  if (error) return { ok: false, reason: GENERIC };
  const row = (data ?? {}) as { ok?: boolean; reason?: string };
  if (row.ok) return { ok: true };
  return { ok: false, reason: REASONS[row.reason ?? ""] ?? GENERIC };
}

export type AdminLeadRow = {
  id: string; createdAt: Date; company: string; contactName: string; phone: string | null; email: string | null;
  city: string | null; segment: LeadSegment; sizeBucket: LeadSize; comment: string | null; status: LeadStatus;
  notes: string | null; source: string | null;
};

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

export async function adminListBusinessLeads(status: LeadStatus | "all"): Promise<AdminLeadRow[]> {
  const { data, error } = await supabase().rpc("admin_list_business_leads", { p_status: status });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((raw) => ({
    id: String(raw.id),
    createdAt: new Date(String(raw.created_at)),
    company: String(raw.company ?? ""),
    contactName: String(raw.contact_name ?? ""),
    phone: text(raw.phone),
    email: text(raw.email),
    city: text(raw.city),
    segment: raw.segment as LeadSegment,
    sizeBucket: raw.size_bucket as LeadSize,
    comment: text(raw.comment),
    status: raw.status as LeadStatus,
    notes: text(raw.notes),
    source: text(raw.source),
  }));
}

export async function adminUpdateBusinessLead(id: string, patch: { status?: LeadStatus; notes?: string }): Promise<boolean> {
  const { data, error } = await supabase().rpc("admin_update_business_lead", {
    p_id: id, p_status: patch.status ?? null, p_notes: patch.notes ?? null,
  });
  if (error) throw error;
  return !!(data as { ok?: boolean } | null)?.ok;
}
