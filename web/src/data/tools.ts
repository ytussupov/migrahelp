// Content ported from ChecklistView / MigraStore / SupportToolsView / DocumentScanView (Russian source strings are i18n keys).

export type StepStatus = "not_started" | "in_progress" | "under_review" | "completed";
export const STEP_STATUS_ORDER: StepStatus[] = ["not_started", "in_progress", "under_review", "completed"];
export const STEP_STATUS: Record<StepStatus, { title: string; color: string }> = {
  not_started: { title: "Не начато", color: "var(--slate)" },
  in_progress: { title: "В процессе", color: "var(--brand)" },
  under_review: { title: "На проверке", color: "var(--amber)" },
  completed: { title: "Готово", color: "#00c7be" },
};

export type ProcedureStep = {
  id: number; // position
  title: string;
  detail: string;
  /** Template instructions and required documents (signed-in route); localized separately. */
  instructions?: string;
  documents?: string[];
  status: StepStatus;
  remoteID?: string;
  sourceURLs: string[];
};

/** Default route for signed-out users (MigraStore.steps). */
export const DEFAULT_STEPS: ProcedureStep[] = [
  { id: 1, title: "Уточнить уведомление о прибытии", detail: "Принимающая сторона уведомляет полицию в течение 3 рабочих дней после прибытия — проверьте, что уведомление подано", status: "not_started", sourceURLs: ["https://vmp.gov.kz/ru/services/notice-service"] },
  { id: 2, title: "Уточнить регистрацию по адресу", detail: "Безвизовый срок обычно 30 дней (для ЕАЭС — 90); чтобы остаться дольше, нужно РВП", status: "not_started", sourceURLs: ["https://adilet.zan.kz/rus/docs/P1200000148", "https://egov.kz/ru/services/presale/P4107"] },
  { id: 3, title: "Уточнить порядок получения ИИН", detail: "Бесплатно за 1 рабочий день в ЦОН; онлайн — пилот в приложении QazETA", status: "not_started", sourceURLs: ["https://egov.kz/ru/services/presale/for_foreigners_pass011_mvd"] },
  { id: 4, title: "Открыть счёт в банке", detail: "Уточните требования для нерезидентов", status: "not_started", sourceURLs: [] },
  { id: 5, title: "Оформить страховку", detail: "Проверьте, участвуете ли вы в ОСМС, или оформите ДМС", status: "not_started", sourceURLs: ["https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/"] },
];

/** "ЧТО ПОДГОТОВИТЬ" per step position. */
export function stepPreparation(position: number) {
  switch (position) {
    case 1: return "Паспорт · подтверждение въезда · данные принимающей стороны";
    case 2: return "Паспорт · медстраховка · согласие собственника жилья · основание для РВП";
    case 3: return "Паспорт · адрес проживания в Казахстане";
    case 4: return "Паспорт · ИИН · подтверждение статуса (уточните в банке)";
    default: return "Паспорт · сведения о статусе · условия выбранной страховой";
  }
}

export const KZ_PROCEDURE_TEMPLATE_ID = "00000000-0000-4000-8000-000000000001";

// MARK: - Legalization calendar

/** Swift `LegalDeadline` (Codable). `dueDate` = seconds since 2001; `id` = uppercase UUID. */
export type LegalDeadline = { id: string; title: string; dueDate: number; detail: string; sourceURL?: string; isCompleted: boolean };
export const DEADLINES_KEY = "migrahelp.legalization.deadlines.v1";
export const EXPIRY_TITLE_PREFIX = "Окончание срока: ";
export const PLANNER_DOCUMENT_TYPES = ["Виза", "ВНЖ / РВП", "Безвизовое пребывание", "Иное"];
export const DEADLINE_LEAD_DAYS = [30, 14, 3];

export const PLAN_TEXT = {
  noticeTitle: "Проверить уведомление о прибытии",
  noticeDetail: "Уведомление подаёт принимающая сторона. Дата рассчитана как 3 рабочих дня, без учёта государственных праздников — проверьте актуальный срок и кто отвечает за подачу.",
  noticeURL: "https://vmp.gov.kz/ru/services/notice-service",
  registrationTitle: "Проверить обязанность регистрации",
  registrationDetail: "По Правилам въезда и пребывания иммигрантов (ПП РК № 148) безвизовый срок пребывания — 30 дней с даты въезда, но не более 90 дней за 180; для граждан ЕАЭС — 90 дней. Международный договор может установить иной срок. Чтобы остаться дольше, оформите РВП. Подтвердите срок для своего гражданства на vmp.gov.kz.",
  registrationURL: "https://adilet.zan.kz/rus/docs/P1200000148",
  expiryDetail: "Дата внесена пользователем. Уточните условия продления и допустимый период пребывания по вашему документу.",
};

// MARK: - Document reminders

/** Swift `DocumentReminder` (Codable). */
export type DocumentReminder = { id: string; title: string; expiry: number };
export const REMINDERS_KEY = "migrahelp.document.reminders";
export const REMINDER_LEAD_DAYS = [30, 7, 1];

/** Typical documents for a foreigner in Kazakhstan, matched against names in the Document Vault. */
export const VAULT_CHECKLIST: [string, string[]][] = [
  ["Паспорт", ["паспорт", "passport"]],
  ["Миграционная карта", ["миграц", "migration"]],
  ["Уведомление о прибытии / регистрация", ["регистрац", "уведомлен", "registration"]],
  ["ИИН", ["иин", "iin"]],
  ["Медицинская страховка", ["страхов", "insurance", "полис"]],
];

// MARK: - Presence calculator

export const PRESENCE_KEY = "migrahelp.kz.presence.periods";
export const PRESENCE_THRESHOLD = 183;

// MARK: - SOS

export const EMERGENCIES: { number: string; title: string; icon: "phone" | "flame" | "shield" | "medical" | "wind" }[] = [
  { number: "112", title: "Единый экстренный номер", icon: "phone" },
  { number: "101", title: "Пожарные и спасатели", icon: "flame" },
  { number: "102", title: "Полиция", icon: "shield" },
  { number: "103", title: "Скорая помощь", icon: "medical" },
  { number: "104", title: "Аварийная газовая служба", icon: "wind" },
];

export const LEGAL_HELP_LINKS: { title: string; url: string }[] = [
  { title: "Правовая информационная служба · gov.kz", url: "https://www.gov.kz/memleket/entities/adilet/press/news/details/540538?lang=ru" },
  { title: "Позвонить в единый контакт-центр 1414", url: "tel:1414" },
  { title: "Номер 119 · бесплатный звонок со стационарного", url: "tel:119" },
  { title: "Гарантированная государством юридическая помощь", url: "https://www.gov.kz/memleket/entities/adilet-mng/activities/22327?lang=ru" },
];
