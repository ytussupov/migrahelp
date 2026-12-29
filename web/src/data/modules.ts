/** Daily-life modules ported from ModulesData.swift, DailyModulesViews.swift, KandasModule.swift and SafetyModule.swift. */

// MARK: - Themes (ModuleTheme colors)

export type ModuleTheme = { tint: string; secondary: string };
const rgb = (r: number, g: number, b: number) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;

export const THEMES = {
  health: { tint: rgb(0.86, 0.25, 0.36), secondary: rgb(0.96, 0.47, 0.42) },
  work: { tint: rgb(0.13, 0.47, 0.86), secondary: rgb(0.29, 0.70, 0.95) },
  family: { tint: rgb(0.95, 0.55, 0.13), secondary: rgb(0.98, 0.74, 0.30) },
  language: { tint: rgb(0.45, 0.30, 0.85), secondary: rgb(0.66, 0.48, 0.98) },
  auto: { tint: rgb(0.08, 0.56, 0.50), secondary: rgb(0.24, 0.76, 0.62) },
  kandas: { tint: rgb(0.0, 0.62, 0.80), secondary: rgb(0.98, 0.78, 0.18) },
  safety: { tint: rgb(0.80, 0.18, 0.24), secondary: rgb(0.96, 0.45, 0.30) },
  budget: { tint: rgb(0.05, 0.55, 0.40), secondary: rgb(0.35, 0.78, 0.55) },
} satisfies Record<string, ModuleTheme>;

export const gradient = (theme: ModuleTheme) => `linear-gradient(135deg, ${theme.tint}, ${theme.secondary})`;

/** Amounts in tenge, no decimals, Russian grouping (same as Swift `money`). */
export function money(value: number): string {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value) + " ₸";
}

/** UI languages that read local (Russian) names: iOS checks `language == "ru" || language == "kk"`. */
export const readsRussian = (lang: string) => lang === "ru" || lang === "kk";

// MARK: - Medicines

export type Medicine = {
  id: string;
  inn: string;
  inn_ru: string;
  atc_code: string | null;
  therapeutic_group: string;
  brand_names: string[];
  prescription_usually: boolean;
};

export function medicineGroupTitle(group: string): string {
  switch (group) {
    case "pain_fever": return "Обезболивающие и жаропонижающие";
    case "allergy": return "Противоаллергические";
    case "digestion": return "Пищеварение";
    case "antibiotic": return "Антибиотики";
    case "antiviral": return "Противовирусные";
    case "cold_cough": return "Простуда и кашель";
    case "cardio": return "Сердце и давление";
    case "diabetes": return "Диабет";
    case "thyroid": return "Щитовидная железа";
    case "respiratory": return "Дыхательная система";
    case "mental_health": return "Психическое здоровье";
    default: return "Кровь и свёртываемость";
  }
}

/** Swift `String.capitalized(with:)`: first letter of every word upper-cased, the rest lower-cased. */
export function capitalizeWords(value: string, locale: string): string {
  return value.toLocaleLowerCase(locale).replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(locale));
}

// MARK: - Phrasebook

export type Phrase = {
  id: string;
  category: string;
  position: number;
  phrase_ru: string;
  translit_ru: string;
  phrase_kk: string;
  translit_kk: string;
  meaning: Record<string, string>;
};

export const PHRASE_CATEGORIES = [
  { id: "basics", title: "Основное" },
  { id: "public_services", title: "ЦОН" },
  { id: "bank", title: "Банк" },
  { id: "police", title: "Полиция" },
  { id: "hospital", title: "Больница" },
] as const;

/** The phrase meaning in the interface language (Phrase.meaning(for:)); `meaning` uses iOS codes such as "zh-Hans". */
export function phraseMeaning(phrase: Phrase, language: string): string {
  switch (language) {
    case "ru": return phrase.phrase_ru;
    case "kk": return phrase.phrase_kk;
    default: return phrase.meaning[language] ?? phrase.meaning["en"] ?? phrase.phrase_ru;
  }
}

// MARK: - Education & partner offers

export const INSTITUTION_COLUMNS = "id,kind,name_ru,name_en,city,website";
export const PHRASE_COLUMNS = "id,category,position,phrase_ru,translit_ru,phrase_kk,translit_kk,meaning";

export type EducationInstitution = { id: string; kind: string; name_ru: string; name_en: string; city: string; website: string };

export type PartnerOffer = {
  id: string;
  module: string;
  partner_name: string;
  title: Record<string, string>;
  description: Record<string, string>;
  url: string;
};

export function localizedOffer(values: Record<string, string>, language: string): string {
  return values[language] ?? values["en"] ?? values["ru"] ?? Object.values(values)[0] ?? "";
}

// MARK: - Kazakhstan payroll (2026)

/** 2026 rates: Tax Code of the Republic of Kazakhstan (2026: arts. 363, 402–403, 556–557) and the Social Code. Simplified monthly estimate. */
export const KZPayroll2026 = (() => {
  const mrp = 4_325;
  const mzp = 85_000;
  const rates = {
    mrp, mzp,
    standardDeduction: 30 * mrp, // monthly, on employee's application
    incomeTaxRate: 0.10,
    incomeTaxHighRate: 0.15,
    incomeTaxThresholdYear: 8_500 * mrp, // annual taxable income taxed at 10%
    pensionRate: 0.10, pensionCap: 50 * mzp, // ОПВ
    medicalRate: 0.02, medicalCap: 20 * mzp, // ВОСМС
    employerPensionRate: 0.035, employerPensionCap: 50 * mzp, // ОПВР
    socialContributionRate: 0.05, socialMin: mzp, socialMax: 7 * mzp, // СО
    employerMedicalRate: 0.03, employerMedicalCap: 40 * mzp, // ООСМС
    socialTaxRate: 0.06, socialTaxMin: 14 * mrp, // СН: (доход − ОПВ − ВОСМС), ст. 556–557 НК
  };

  type Result = {
    gross: number; pension: number; medical: number; incomeTax: number; net: number;
    employerPension: number; socialContribution: number; employerMedical: number; socialTax: number;
    employerCost: number; employeeDeductions: number;
  };

  /**
   * contributions: ОПВ/ВОСМС and employer contributions apply (citizens, permanent residents, EAEU workers).
   * deduction: standard 30 MRP deduction applied by the employer.
   */
  function calculate(grossInput: number, contributions: boolean, deduction: boolean): Result {
    const r = rates;
    const gross = Math.max(0, grossInput);
    let pension = 0, medical = 0, employerPension = 0, socialContribution = 0, employerMedical = 0;
    if (contributions) {
      pension = r.pensionRate * Math.min(gross, r.pensionCap);
      medical = r.medicalRate * Math.min(gross, r.medicalCap);
      employerPension = r.employerPensionRate * Math.min(gross, r.employerPensionCap);
      const socialBase = Math.min(Math.max(gross - pension, r.socialMin), r.socialMax);
      socialContribution = gross > 0 ? r.socialContributionRate * socialBase : 0;
      employerMedical = r.employerMedicalRate * Math.min(gross, r.employerMedicalCap);
    }
    const taxable = Math.max(0, gross - pension - medical - (deduction ? r.standardDeduction : 0));
    const monthlyThreshold = r.incomeTaxThresholdYear / 12;
    const incomeTax = r.incomeTaxRate * Math.min(taxable, monthlyThreshold) + r.incomeTaxHighRate * Math.max(0, taxable - monthlyThreshold);
    const net = gross - pension - medical - incomeTax;
    const socialTaxBase = gross - pension - medical;
    const socialTax = socialTaxBase > 0 ? r.socialTaxRate * Math.max(socialTaxBase, r.socialTaxMin) : 0;
    return {
      gross, pension, medical, incomeTax, net, employerPension, socialContribution, employerMedical, socialTax,
      employerCost: gross + employerPension + socialContribution + employerMedical + socialTax,
      employeeDeductions: pension + medical + incomeTax,
    };
  }

  /** Gross salary that yields the requested net amount (net is monotonic in gross, so bisection converges). */
  function grossFor(target: number, contributions: boolean, deduction: boolean): number {
    if (!(target > 0)) return 0;
    let low = target, high = target * 2 + 1_000_000;
    for (let i = 0; i < 80; i++) {
      const mid = (low + high) / 2;
      if (calculate(mid, contributions, deduction).net < target) low = mid; else high = mid;
    }
    return Math.round(high * 100) / 100;
  }

  return { ...rates, calculate, grossFor };
})();

// MARK: - Kandas

export type KandasRegion = {
  id: string;
  code: string;
  name_ru: string;
  admin_center_ru: string;
  latitude: number;
  longitude: number;
  quota_year: number;
  quota_kandas: number;
  relocation_payment_mrp: number;
  rent_months: number;
  rent_city_mrp: Record<string, number>;
  rent_rural_mrp: Record<string, number>;
  mobility_certificate_mrp: number;
  rent_rates_verified_year: number | null;
};

export const KANDAS_REGIONS_SELECT =
  "id,code,name_ru,admin_center_ru,latitude,longitude,quota_year,quota_kandas,relocation_payment_mrp,rent_months,rent_city_mrp,rent_rural_mrp,mobility_certificate_mrp,rent_rates_verified_year";

/** PostgREST returns `numeric` columns as numbers or strings depending on precision; normalize. */
export function normalizeRegion(row: KandasRegion): KandasRegion {
  return {
    ...row,
    relocation_payment_mrp: Number(row.relocation_payment_mrp),
    mobility_certificate_mrp: Number(row.mobility_certificate_mrp),
  };
}

export type Settlement = "city" | "rural";

/**
 * State support for kandas resettling to a quota region (amounts in MRP; 2026 MRP = 4 325 ₸; rates per erulik.kz FAQ, order No. 515).
 * Relocation: one-time per family member. Rent & utilities: monthly per family for `rentMonths`.
 * Mobility certificate: one per family, for buying housing or a mortgage down payment.
 */
export function kandasSubsidy(familySize: number, settlement: Settlement, includeCertificate: boolean, region: KandasRegion | undefined, mrp = KZPayroll2026.mrp) {
  const sizeKey = familySize <= 1 ? "1" : familySize <= 4 ? "2-4" : "5+";
  const relocationMRP = (region?.relocation_payment_mrp ?? 70) * Math.max(familySize, 1);
  const table = settlement === "city"
    ? region?.rent_city_mrp ?? { "1": 20, "2-4": 25, "5+": 30 }
    : region?.rent_rural_mrp ?? { "1": 15, "2-4": 18, "5+": 21 };
  const monthlyRentMRP = Number(table[sizeKey] ?? 0);
  const rentMonths = region?.rent_months ?? 12;
  const rentTotalMRP = monthlyRentMRP * rentMonths;
  const certificateMRP = includeCertificate ? (region?.mobility_certificate_mrp ?? 1625) : 0;
  const totalMRP = relocationMRP + rentTotalMRP + certificateMRP;
  return { relocationMRP, monthlyRentMRP, rentMonths, rentTotalMRP, certificateMRP, totalMRP, tenge: (amount: number) => amount * mrp };
}

export const KANDAS_ROADMAP_PATH =
  "roadmaps?slug=eq.kandas_flow&select=title,summary,roadmap_steps(stage,position,step_key,title,detail,documents)";
export type RoadmapRecord = { title: string; summary: string | null; roadmap_steps: RoadmapStep[] };

export type RoadmapStep = { stage: string; position: number; step_key: string; title: string; detail: string; documents: string[] };

export const KANDAS_STAGE_ORDER = ["status", "residence", "citizenship", "documents"];
/** Same id as iOS (`Guide(id: "kandas.flow")`) so checklist progress syncs between devices. */
export const KANDAS_FLOW_GUIDE_ID = "kandas.flow";
export const KANDAS_FLOW_LINKS = [
  { title: "Присвоение или продление статуса кандаса · eGov.kz", url: "https://egov.kz/ru/services/presale/P663" },
  { title: "Включение в региональную квоту · eGov.kz", url: "https://egov.kz/ru/services/presale/P666" },
  { title: "Вопросы и ответы для кандасов · erulik.kz", url: "https://erulik.kz/faq" },
  { title: "Справочник для кандасов (PDF)", url: "https://oq.gov.kz/uploads/guidelines_for_qandastar_ru.pdf" },
];

export function sortRoadmapSteps(steps: RoadmapStep[]): RoadmapStep[] {
  const rank = (stage: string) => { const i = KANDAS_STAGE_ORDER.indexOf(stage); return i < 0 ? 9 : i; };
  return [...steps].sort((a, b) => rank(a.stage) - rank(b.stage) || a.position - b.position);
}

// MARK: - BIN validation (Kazakhstan business identification number)

export const BINValidator = {
  /** Official check-digit algorithm for 12-digit IIN/BIN numbers. */
  isValid(bin: string): boolean {
    if (!/^\d{12}$/.test(bin)) return false;
    const digits = [...bin].map(Number);
    const control = (weights: number[]) => weights.reduce((sum, w, i) => sum + w * digits[i], 0) % 11;
    let check = control([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    if (check === 10) check = control([3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]);
    return check !== 10 && check === digits[11];
  },

  /** The first four digits of a BIN are the year and month of registration. */
  registrationMonth(bin: string, now = new Date()): { year: number; month: number } | null {
    if (!BINValidator.isValid(bin)) return null;
    const yy = Number(bin.slice(0, 2));
    const mm = Number(bin.slice(2, 4));
    if (mm < 1 || mm > 12) return null;
    const currentYY = now.getFullYear() % 100;
    return { year: (yy > currentYY ? 1900 : 2000) + yy, month: mm };
  },
};

// MARK: - Fraud protection

export const FRAUD_SCHEMES: [string, string][] = [
  ["Оплата за «гарантированную» работу", "Просят заплатить за трудоустройство, визу или «место в списке» заранее. Легальные агентства, как правило, не берут плату с соискателя за трудоустройство — уточните условия в договоре."],
  ["Просят оставить паспорт", "Никогда не отдавайте оригинал паспорта работодателю, арендодателю или посреднику. Для оформления достаточно копии."],
  ["Работа без договора", "«Оформим потом» часто значит, что вам не заплатят и вы останетесь без защиты. Требуйте письменный трудовой договор до начала работы."],
  ["Залог за жильё до просмотра", "Не переводите деньги за квартиру, которую не видели. Проверьте собственника и подпишите договор аренды."],
  ["Документы «в обход» ЦОН", "Предлагают справку, регистрацию или статус за деньги без очереди. Поддельные документы — уголовная ответственность. Госуслуги оформляются только через ЦОН и eGov."],
  ["Звонки «из банка» или «госоргана»", "Просят продиктовать код из SMS, данные карты или установить приложение. Положите трубку и перезвоните по официальному номеру."],
  ["Обмен валюты с рук", "Меняйте деньги только в банках и лицензированных обменных пунктах."],
  ["Платные «помощники» с ИИН и ETA", "ИИН в ЦОН оформляют бесплатно, а разрешение трудовому иммигранту на eGov.kz — без посредников. ETA и уведомления подавайте только через vmp.gov.kz, eGov.kz или официальное приложение. Не платите за «ускорение» и не отправляйте фото паспорта незнакомым сайтам."],
];

export const EMPLOYER_REGISTRIES = [
  { title: "Налоговая: сведения о налогоплательщике (КГД)", url: "https://portal.kgd.gov.kz/ru/pages/info-services/find-information-for-ip-ul" },
  { title: "Бюро статистики: поиск по БИН", url: "https://stat.gov.kz/ru/juridical/by/bin/" },
];

export const FRAUD_CATEGORIES = [
  { id: "employer", title: "Работодатель" },
  { id: "agency", title: "Агентство или посредник" },
  { id: "housing", title: "Жильё" },
  { id: "documents", title: "Документы" },
  { id: "money", title: "Деньги и банки" },
  { id: "other", title: "Другое" },
] as const;

// MARK: - Expense planner

/** Stored under "migrahelp.expenses.v1" as a JSON object {itemID: amount} — the same format as iOS. */
export const EXPENSES_KEY = "migrahelp.expenses.v1";

export const EXPENSE_ITEMS = [
  { id: "permit", title: "Разрешение трудовому иммигранту: предоплата ИПН (с 40 МРП в месяц)", monthly: true, source: "https://egov.kz/ru/services/presale/P4044" },
  { id: "insurance", title: "Медицинская страховка", monthly: false, source: "https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/" },
  { id: "fees", title: "Госпошлины и сборы", monthly: false, source: "https://egov.kz" },
  { id: "translation", title: "Перевод документов", monthly: false, source: "https://egov.kz" },
  { id: "notary", title: "Нотариальное заверение и апостиль", monthly: false, source: "https://egov.kz" },
  { id: "photos", title: "Фото, копии, справки", monthly: false, source: "https://egov.kz" },
  { id: "housing", title: "Жильё (аренда)", monthly: true, source: "https://egov.kz" },
] as const;
