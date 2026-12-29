import { friendlyError } from "@/components/account/api";
import { supabase } from "@/lib/supabase";

/** «Кабинет компании»: thin wrappers over the security definer RPCs from migration 202612100002_companies.sql. */

export type MyCompany = {
  company_id: string; name: string; role: "owner" | "hr"; plan: string; seats: number;
  pilot_until: string | null; created_at: string; employees_count: number;
};
export type CompanyInvite = { id: string; token: string; created_at: string; expires_at: string };
export type DeadlineRow = {
  user_id: string; display_name: string; consent_at: string;
  document_id: string | null; document_type: string | null; document_title: string | null;
  expires_at: string | null; days_left: number | null;
};
export type InviteInfo = { company_id: string; company_name: string; expires_at: string; already_joined: boolean; seats_available: boolean };
export type MyEmployer = { company_id: string; company_name: string; display_name: string; consent_at: string };

const ERRORS: Record<string, string> = {
  company_limit_reached: "Можно создать не больше 3 кабинетов компании.",
  invite_limit_reached: "Слишком много активных ссылок. Отзовите ненужные.",
  seats_exhausted: "В кабинете компании закончились места. Попросите работодателя расширить тариф.",
  invite_invalid: "Ссылка-приглашение недействительна или устарела.",
  invalid_name: "Введите имя от 1 до 80 символов.",
  forbidden: "Нет доступа к этому кабинету компании.",
};

/** Russian translation key for an RPC error. */
export function companyError(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? "";
  const code = Object.keys(ERRORS).find((key) => message.includes(key));
  return code ? ERRORS[code] : friendlyError(error);
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const fetchMyCompanies = () => rpc<MyCompany[]>("my_companies");
export const createCompany = (name: string) => rpc<string>("create_company", { p_name: name });
export const fetchInvites = (companyID: string) => rpc<CompanyInvite[]>("company_invites_list", { p_company_id: companyID });
export const createInvite = async (companyID: string) =>
  (await rpc<CompanyInvite[]>("create_company_invite", { p_company_id: companyID }))[0];
export const revokeInvite = (inviteID: string) => rpc<null>("revoke_company_invite", { p_invite_id: inviteID });
export const fetchDeadlines = (companyID: string) => rpc<DeadlineRow[]>("company_deadlines", { p_company_id: companyID });
export const removeEmployee = (companyID: string, userID: string) =>
  rpc<null>("remove_company_employee", { p_company_id: companyID, p_user_id: userID });
export const fetchInviteInfo = async (token: string) =>
  (await rpc<InviteInfo[]>("company_invite_info", { p_token: token }))[0] ?? null;
export const acceptInvite = (token: string, displayName: string) =>
  rpc<string>("accept_company_invite", { p_token: token, p_display_name: displayName });
export const fetchMyEmployers = () => rpc<MyEmployer[]>("my_employers");
export const leaveCompany = (companyID: string) => rpc<null>("leave_company", { p_company_id: companyID });

export type DeadlineStatus = "expired" | "soon" | "ok" | "none";
export function deadlineStatus(daysLeft: number | null): DeadlineStatus {
  if (daysLeft === null) return "none";
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 30) return "soon";
  return "ok";
}
