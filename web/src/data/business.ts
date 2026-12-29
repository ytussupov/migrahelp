/** MigraHelp for business (employers, universities, relocation agencies). Labels are translation keys. */

/** Pro plan price, ₸ per person per month ("от" — final price depends on volume). */
export const BUSINESS_PRO_PRICE_KZT = 1500;
/** Free plan: up to this many people in the roster (enforced in the database trigger too). */
export const BUSINESS_FREE_SEATS = 5;
/** Optional Telegram contact for business requests (e.g. https://t.me/migrahelp_business). */
export const BUSINESS_TELEGRAM_URL = process.env.NEXT_PUBLIC_BUSINESS_TELEGRAM_URL || "";

export const formatKZT = (value: number) => `${value.toLocaleString("ru-RU").replace(/ /g, " ")} ₸`;

export type OrgKind = "employer" | "university" | "agency";
export type OrgRole = "owner" | "admin" | "viewer";

export const ORG_KINDS: { id: OrgKind; title: string }[] = [
  { id: "employer", title: "Работодатель" },
  { id: "university", title: "Университет" },
  { id: "agency", title: "Релокационное агентство" },
];

export const ORG_ROLES: Record<OrgRole, string> = { owner: "Владелец", admin: "Администратор", viewer: "Наблюдатель" };

export const DOC_TYPES = [
  { id: "passport", title: "Паспорт" },
  { id: "visa", title: "Виза" },
  { id: "student_visa", title: "Студенческая виза" },
  { id: "work_permit", title: "Разрешение на работу" },
  { id: "rvp", title: "РВП" },
  { id: "residence_permit", title: "Вид на жительство" },
  { id: "registration", title: "Регистрация (временная прописка)" },
  { id: "iin", title: "ИИН" },
  { id: "insurance", title: "Медицинская страховка" },
  { id: "other", title: "Другой документ" },
] as const;

export type DocType = (typeof DOC_TYPES)[number]["id"];
export const docTypeTitle = (id: string) => DOC_TYPES.find((item) => item.id === id)?.title ?? "Другой документ";

export const PERSON_STATUSES = [
  { id: "active", title: "Активен" },
  { id: "onboarding", title: "Оформляется" },
  { id: "left", title: "Выбыл" },
] as const;

export const personStatusTitle = (id: string) => PERSON_STATUSES.find((item) => item.id === id)?.title ?? id;
