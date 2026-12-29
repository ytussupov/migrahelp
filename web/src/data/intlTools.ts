/** Mirror of iOS InternationalTools.swift: 2026 net-salary estimates and status-deadline rules for US/GB/FR/TR/AE. */

export type IntlCountry = "US" | "GB" | "FR" | "TR" | "AE";
export const INTL_COUNTRIES: IntlCountry[] = ["US", "GB", "FR", "TR", "AE"];

export function intlCountry(code?: string | null): IntlCountry | null {
  const value = (code ?? "").toUpperCase();
  if (value === "UK") return "GB";
  return (INTL_COUNTRIES as string[]).includes(value) ? (value as IntlCountry) : null;
}

export const INTL_COUNTRY_TITLE: Record<IntlCountry, string> = { US: "США", GB: "Великобритания", FR: "Франция", TR: "Турция", AE: "ОАЭ" };
export const INTL_CURRENCY: Record<IntlCountry, string> = { US: "USD", GB: "GBP", FR: "EUR", TR: "TRY", AE: "AED" };
export const hasSalaryCalculator = (country: IntlCountry) => country === "US" || country === "GB" || country === "FR";
export const SALARY_DETAIL: Record<IntlCountry, string> = {
  US: "Нью-Йорк · федеральный, штатный и городской налоги · 2026",
  GB: "Income Tax и National Insurance · 2026/27",
  FR: "Brut → net и налог PAS · 2026",
  TR: "Минимальная зарплата и взносы SGK · 2026",
  AE: "Подоходного налога нет · что учесть",
};

export function intlMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(value);
}

// MARK: - Payroll 2026

export type UKStudentLoan = "none" | "plan1" | "plan2" | "plan4" | "plan5";
export const UK_STUDENT_LOANS: { id: UKStudentLoan; title: string; threshold?: number }[] = [
  { id: "none", title: "Нет" },
  // HMRC "Rates and thresholds for employers 2026 to 2027".
  { id: "plan1", title: "Plan 1", threshold: 26_900 },
  { id: "plan2", title: "Plan 2", threshold: 29_385 },
  { id: "plan4", title: "Plan 4", threshold: 33_795 },
  { id: "plan5", title: "Plan 5", threshold: 25_000 },
];

export type PayrollOptions = { married: boolean; nycResident: boolean; studentLoan: UKStudentLoan; postgraduateLoan: boolean; cadre: boolean };
export const DEFAULT_PAYROLL_OPTIONS: PayrollOptions = { married: false, nycResident: true, studentLoan: "none", postgraduateLoan: false, cadre: false };

export type PayrollLine = { label: string; annual: number };
export type PayrollResult = { grossAnnual: number; deductions: PayrollLine[]; milestones: PayrollLine[]; withholdingRate?: number; netAnnual: number };

type Brackets = [number, number][];

function progressive(income: number, brackets: Brackets) {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

const result = (grossAnnual: number, deductions: PayrollLine[], milestones: PayrollLine[], withholdingRate?: number): PayrollResult =>
  ({ grossAnnual, deductions, milestones, withholdingRate, netAnnual: grossAnnual - deductions.reduce((sum, line) => sum + line.annual, 0) });

// USA — IRS IR-2025-103 (Rev. Proc. 2025-32), IRS Publication 15 (2026), Topic 560.
const FEDERAL_SINGLE: Brackets = [[12_400, 0.1], [50_400, 0.12], [105_700, 0.22], [201_775, 0.24], [256_225, 0.32], [640_600, 0.35], [Infinity, 0.37]];
const FEDERAL_JOINT: Brackets = [[24_800, 0.1], [100_800, 0.12], [211_400, 0.22], [403_550, 0.24], [512_450, 0.32], [768_700, 0.35], [Infinity, 0.37]];
// New York Tax Law § 601 (a)(1)(vii) and (c)(1)(vii): tax years 2026.
const NY_JOINT: Brackets = [[17_150, 0.039], [23_600, 0.044], [27_900, 0.0515], [161_550, 0.054], [323_200, 0.059], [2_155_350, 0.0685], [5_000_000, 0.0965], [25_000_000, 0.103], [Infinity, 0.109]];
const NY_SINGLE: Brackets = [[8_500, 0.039], [11_700, 0.044], [13_900, 0.0515], [80_650, 0.054], [215_400, 0.059], [1_077_550, 0.0685], [5_000_000, 0.0965], [25_000_000, 0.103], [Infinity, 0.109]];
// NYC: Tax Law § 1304 base rates × 1.14 (§ 1304-B additional tax).
const NYC_JOINT: Brackets = [[21_600, 0.03078], [45_000, 0.03762], [90_000, 0.03819], [Infinity, 0.03876]];
const NYC_SINGLE: Brackets = [[12_000, 0.03078], [25_000, 0.03762], [50_000, 0.03819], [Infinity, 0.03876]];

function unitedStates(gross: number, options: PayrollOptions): PayrollResult {
  const married = options.married;
  const federalTaxable = Math.max(0, gross - (married ? 32_200 : 16_100));
  const stateTaxable = Math.max(0, gross - (married ? 16_050 : 8_000));
  const lines: PayrollLine[] = [
    { label: "Федеральный подоходный налог (IRS)", annual: progressive(federalTaxable, married ? FEDERAL_JOINT : FEDERAL_SINGLE) },
    { label: "Social Security — 6,2%", annual: Math.min(gross, 184_500) * 0.062 },
    { label: "Medicare — 1,45% (+0,9% сверх порога)", annual: gross * 0.0145 + Math.max(0, gross - (married ? 250_000 : 200_000)) * 0.009 },
    { label: "Налог штата Нью-Йорк", annual: progressive(stateTaxable, married ? NY_JOINT : NY_SINGLE) },
  ];
  if (options.nycResident) lines.push({ label: "Городской налог Нью-Йорка (NYC)", annual: progressive(stateTaxable, married ? NYC_JOINT : NYC_SINGLE) });
  lines.push(
    { label: "NY Paid Family Leave — 0,432%", annual: Math.min(gross * 0.00432, 411.91) },
    { label: "NY Disability — 0,5%, не более $0,60 в неделю", annual: Math.min(gross * 0.005, 0.6 * 52) },
  );
  return result(gross, lines, [{ label: "Федеральная налоговая база", annual: federalTaxable }]);
}

// UK 2026/27 — GOV.UK income tax rates; HMRC rates and thresholds for employers 2026 to 2027.
function unitedKingdom(gross: number, options: PayrollOptions): PayrollResult {
  const allowance = Math.max(0, 12_570 - Math.max(0, gross - 100_000) / 2);
  const taxable = Math.max(0, gross - allowance);
  const lines: PayrollLine[] = [
    { label: "Income Tax — 20% / 40% / 45%", annual: progressive(taxable, [[37_700, 0.2], [125_140, 0.4], [Infinity, 0.45]]) },
    { label: "National Insurance (Class 1) — 8% / 2%", annual: Math.max(0, Math.min(gross, 50_270) - 12_570) * 0.08 + Math.max(0, gross - 50_270) * 0.02 },
  ];
  const threshold = UK_STUDENT_LOANS.find((plan) => plan.id === options.studentLoan)?.threshold;
  if (threshold !== undefined) lines.push({ label: "Студенческий кредит — 9% сверх порога", annual: Math.max(0, gross - threshold) * 0.09 });
  if (options.postgraduateLoan) lines.push({ label: "Postgraduate Loan — 6% сверх £21 000", annual: Math.max(0, gross - 21_000) * 0.06 });
  return result(gross, lines, [{ label: "Необлагаемый минимум (Personal Allowance)", annual: allowance }]);
}

// France — employee rates: service-public.gouv.fr F2302 (PMSS 4 005 €);
// neutral PAS grid: CGI art. 204 H, III-1-a (version in force on 03.12.2026).
const PMSS = 4_005;
const NEUTRAL_GRID: [number, number][] = [
  [1_635, 0], [1_698, 0.005], [1_807, 0.013], [1_928, 0.021], [2_060, 0.029], [2_170, 0.035], [2_315, 0.041],
  [2_738, 0.053], [3_135, 0.075], [3_571, 0.099], [4_019, 0.119], [4_690, 0.138], [5_624, 0.158], [7_037, 0.179],
  [8_789, 0.2], [12_200, 0.24], [16_523, 0.28], [25_937, 0.33], [55_558, 0.38], [Infinity, 0.43],
];
const neutralRate = (monthlyTaxable: number) => NEUTRAL_GRID.find(([upper]) => monthlyTaxable < upper)?.[1] ?? 0.43;

function france(gross: number, options: PayrollOptions): PayrollResult {
  const monthly = gross / 12;
  const tranche1 = Math.min(monthly, PMSS);
  const tranche2 = Math.min(Math.max(0, monthly - PMSS), 7 * PMSS);
  const pension = monthly * 0.004 + tranche1 * 0.069;
  const complementary = tranche1 * 0.0315 + tranche2 * 0.0864;
  const balance = tranche1 * 0.0086 + tranche2 * 0.0108 + (monthly > PMSS ? (tranche1 + tranche2) * 0.0014 : 0);
  const apec = options.cadre ? Math.min(monthly, 4 * PMSS) * 0.00024 : 0;
  const csgBase = Math.min(monthly, 4 * PMSS) * 0.9825 + Math.max(0, monthly - 4 * PMSS);
  const csgDeductible = csgBase * 0.068;
  const csgNonDeductible = csgBase * 0.029;
  const netBeforeTax = monthly - (pension + complementary + balance + apec + csgDeductible + csgNonDeductible);
  const taxable = netBeforeTax + csgNonDeductible;
  const rate = neutralRate(taxable);
  const lines: PayrollLine[] = [
    { label: "Пенсионное страхование — 0,4% + 6,9% до PMSS", annual: pension * 12 },
    { label: "Дополнительная пенсия Agirc-Arrco", annual: complementary * 12 },
    { label: "CEG и CET", annual: balance * 12 },
  ];
  if (options.cadre) lines.push({ label: "APEC (cadre) — 0,024%", annual: apec * 12 });
  lines.push(
    { label: "CSG вычитаемая — 6,8%", annual: csgDeductible * 12 },
    { label: "CSG невычитаемая и CRDS — 2,9%", annual: csgNonDeductible * 12 },
    { label: "Налог PAS по нейтральной ставке", annual: taxable * rate * 12 },
  );
  return result(gross, lines, [
    { label: "Net avant impôt — на руки до налога", annual: netBeforeTax * 12 },
    { label: "Net imposable — база для PAS", annual: taxable * 12 },
  ], rate);
}

export function calculatePayroll(country: IntlCountry, gross: number, options: PayrollOptions): PayrollResult {
  switch (country) {
    case "US": return unitedStates(gross, options);
    case "GB": return unitedKingdom(gross, options);
    case "FR": return france(gross, options);
    default: return result(gross, [], []);
  }
}

/** Net → gross by bisection (net is monotonic in gross). */
export function grossForNet(net: number, country: IntlCountry, options: PayrollOptions): number {
  if (net <= 0) return 0;
  let low = net;
  let high = net * 4 + 50_000;
  for (let index = 0; index < 70; index += 1) {
    const middle = (low + high) / 2;
    if (calculatePayroll(country, middle, options).netAnnual < net) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

export const PAYROLL_NOTICE: Record<IntlCountry, string> = {
  US: "Оценка для жителя Нью-Йорка с одной работой и без вычетов до налогов (401(k), страховка). Ставки 2026 года: стандартный вычет IRS $16 100 / $32 200, Social Security 6,2% до $184 500, Medicare 1,45% и 0,9% сверх $200 000 ($250 000 для супругов), налог штата NY по ставкам 2026 года (3,9–10,9%) со стандартным вычетом $8 000 / $16 050, налог NYC 3,078–3,876%. Не учитывает дополнительный налог штата при доходе свыше $107 650 и налоговые кредиты. Это оценка, а не налоговая консультация.",
  GB: "Оценка для Англии, Уэльса и Северной Ирландии в 2026/27 налоговом году: Personal Allowance £12 570 (уменьшается на £1 за каждые £2 дохода свыше £100 000), ставки 20% / 40% / 45%, National Insurance 8% от £12 570 до £50 270 и 2% сверх. В Шотландии ставки подоходного налога другие. Не учитывает пенсионные взносы, налоговый код и льготы. Это оценка, а не налоговая консультация.",
  FR: "Приблизительный расчёт для частного сектора: обязательные взносы работника по ставкам 2026 года (PMSS 4 005 €), без взносов на mutuelle и prévoyance, которые зависят от работодателя и обычно уменьшают сумму на руки. Налог рассчитан по нейтральной сетке PAS для материковой Франции (taux non personnalisé); ваша персональная ставка в impots.gouv.fr может отличаться. Это оценка, а не налоговая консультация.",
  TR: "Минимальная зарплата в 2026 году — 33 030 TL брутто и 28 075,50 TL на руки после взносов SGK 14% и страхования от безработицы 1%. По расчёту Минтруда подоходный налог и гербовый сбор с суммы минимальной зарплаты не взимаются. Верхний предел базы взносов SGK в 2026 году — 297 270 TL в месяц. Шкалу подоходного налога на 2026 год для зарплаты выше минимальной уточните на gib.gov.tr или у работодателя.",
  AE: "В ОАЭ нет подоходного налога на зарплату физических лиц. Пенсионные взносы GPSSA удерживаются у граждан ОАЭ; для иностранных работников вместо них предусмотрена выплата при окончании работы (end-of-service gratuity) — условия проверьте в трудовом договоре и на mohre.gov.ae. Сумма в договоре обычно и есть сумма к выплате, но уточните удержания за жильё и другие условия у работодателя.",
};

export const PAYROLL_SOURCES: Record<IntlCountry, [string, string][]> = {
  US: [
    ["IRS · налоговые параметры 2026", "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill"],
    ["IRS · Publication 15 (2026)", "https://www.irs.gov/publications/p15"],
    ["NY Tax Law § 601 · ставки штата", "https://www.nysenate.gov/legislation/laws/TAX/601"],
    ["NY Paid Family Leave 2026", "https://paidfamilyleave.ny.gov/2026"],
  ],
  GB: [
    ["GOV.UK · Income Tax rates", "https://www.gov.uk/income-tax-rates"],
    ["GOV.UK · ставки для работодателей 2026/27", "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"],
  ],
  FR: [
    ["Service-Public · взносы с зарплаты", "https://www.service-public.gouv.fr/particuliers/vosdroits/F2302"],
    ["Légifrance · CGI art. 204 H (сетка PAS)", "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000054373568"],
    ["URSSAF · симулятор brut → net", "https://mon-entreprise.urssaf.fr/simulateurs/salaire-brut-net"],
  ],
  TR: [
    ["ÇSGB · минимальная зарплата 2026", "https://www.csgb.gov.tr/poco-pages/asgari-ucret/"],
    ["SGK · база взносов 2026", "https://www.sgk.gov.tr/Content/Post/2e0c9e1a-2cfe-4456-af10-49d3de0c58ba/Prime-Esas-Kazanc-Miktarlari-2026-01-14-10-35-39"],
    ["GİB · Gelir İdaresi", "https://www.gib.gov.tr"],
  ],
  AE: [
    ["u.ae · официальный портал ОАЭ", "https://u.ae/en/information-and-services"],
    ["GPSSA · пенсионное обеспечение", "https://gpssa.gov.ae"],
    ["MOHRE · трудовые отношения", "https://www.mohre.gov.ae"],
  ],
};

// MARK: - Status deadline rules

export type StatusOffset = { months: number } | { days: number } | "expiry" | "grace";
/** `title: null` = "Окончание срока: <document>" (EXPIRY_TITLE_PREFIX). */
export type StatusStep = { offset: StatusOffset; title: string | null; detail: string };
export type StatusDocument = { id: string; title: string; steps: StatusStep[]; sourceURL?: string; usesGracePeriod?: boolean };

/** ICP "Renew residence permits" service card. */
export const UAE_GRACE_CATEGORIES: { days: number; title: string }[] = [
  { days: 30, title: "Большинство категорий — 30 дней" },
  { days: 60, title: "Резидентство через спонсора или принимающую сторону — 60 дней" },
  { days: 90, title: "Специалисты 1–3 уровня и владельцы недвижимости — 90 дней" },
  { days: 180, title: "Golden, Green, Blue и другие особые категории — 180 дней" },
];

const PASSPORT_DETAIL = "Для поездок, виз и продления статуса часто требуется запас срока действия паспорта. Узнайте сроки замены в консульстве своей страны.";
const passport = (detail = PASSPORT_DETAIL, sourceURL?: string): StatusDocument => ({
  id: "passport", title: "Паспорт", sourceURL, steps: [
    { offset: { months: -6 }, title: "Проверьте срок паспорта", detail },
    { offset: "expiry", title: null, detail: "Окончание срока паспорта. После замены обновите данные паспорта в миграционных сервисах страны пребывания." },
  ],
});
const LICENCE: StatusDocument = {
  id: "licence", title: "Водительское удостоверение", steps: [
    { offset: { days: -30 }, title: "Проверьте замену водительского удостоверения", detail: "Уточните, можно ли ездить с вашими правами в стране пребывания и как их заменить или продлить." },
    { offset: "expiry", title: null, detail: "Окончание срока водительского удостоверения." },
  ],
};

export const STATUS_DOCUMENTS: Record<IntlCountry, StatusDocument[]> = {
  US: [
    { id: "us.i94", title: "I-94 (разрешённый срок пребывания)", sourceURL: "https://www.uscis.gov/i-539", steps: [
      { offset: { days: -45 }, title: "Подать I-539 на продление пребывания", detail: "USCIS рекомендует подавать заявление на продление или смену статуса минимум за 45 дней до окончания срока в I-94. Подать его нужно до окончания разрешённого пребывания. Для рабочих категорий продление обычно подаёт работодатель." },
      { offset: "expiry", title: null, detail: "Последний день разрешённого пребывания по I-94. Пребывание сверх срока без поданного вовремя заявления может привести к запрету на въезд — проверьте дату в I-94 на сайте CBP." },
    ] },
    { id: "us.greencard", title: "Green Card", sourceURL: "https://www.uscis.gov/green-card/after-we-grant-your-green-card/replace-your-green-card", steps: [
      { offset: { months: -6 }, title: "Можно подать I-90 на замену Green Card", detail: "USCIS: карту нужно заменить, если её срок истёк или истекает в течение 6 месяцев. Форма I-90 подаётся онлайн или по почте." },
      { offset: "expiry", title: null, detail: "Срок Green Card истекает. Уведомление о приёме I-90 вместе с истёкшей картой подтверждает статус в течение 36 месяцев с даты окончания карты." },
    ] },
    { id: "us.ead", title: "EAD (разрешение на работу)", sourceURL: "https://www.uscis.gov/i-765", steps: [
      { offset: { days: -180 }, title: "Подать I-765 на продление EAD", detail: "USCIS рекомендует подавать на продление разрешения на работу не раньше чем за 180 дней до окончания текущего EAD." },
      { offset: "expiry", title: null, detail: "Окончание EAD. Проверьте статус заявления I-765 на uscis.gov и заранее обсудите с работодателем подтверждение права на работу." },
    ] },
    passport(), LICENCE,
  ],
  GB: [
    { id: "gb.evisa", title: "eVisa / разрешение на пребывание", sourceURL: "https://www.gov.uk/evisa", steps: [
      { offset: { months: -3 }, title: "Начните готовить продление визы", detail: "Ориентир MigraHelp: за 3 месяца проверьте требования своего маршрута, документы и сборы. Для ряда виз выезд из Великобритании до решения приводит к отзыву заявления." },
      { offset: "expiry", title: null, detail: "Окончание разрешения на пребывание. Заявление на продление или смену визы нужно подать до этой даты — срок указан в вашем eVisa." },
    ] },
    passport("Если получите новый паспорт, обновите данные в UKVI account — иначе возможны задержки при поездках и рассмотрении заявлений. Пока ждёте решения по визе, паспорт в аккаунте изменить нельзя.",
      "https://www.gov.uk/update-uk-visas-immigration-account-details"),
    LICENCE,
  ],
  FR: [
    { id: "fr.titre", title: "Titre de séjour / VLS-TS", sourceURL: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2209", steps: [
      { offset: { months: -4 }, title: "Открывается окно подачи на продление в ANEF", detail: "Заявление на продление визы VLS-TS или карты пребывания подаётся онлайн в ANEF не раньше чем за 4 месяца и не позже чем за 2 месяца до окончания документа." },
      { offset: { months: -2 }, title: "Последний срок подачи на продление в ANEF", detail: "Подайте заявление не позже этой даты. При опоздании без уважительной причины, кроме стоимости карты, взимается сбор за урегулирование (droit de visa de régularisation) 180 €." },
      { offset: "expiry", title: null, detail: "Окончание визы или карты пребывания. Если досье подано вовремя, проверьте в ANEF подтверждение продления рассмотрения (attestation de prolongation d'instruction)." },
    ] },
    passport(), LICENCE,
  ],
  TR: [
    { id: "tr.ikamet", title: "İkamet (вид на жительство)", sourceURL: "https://www.goc.gov.tr/ikamet-izinleri", steps: [
      { offset: { days: -60 }, title: "Проверьте продление ikamet", detail: "Ориентир MigraHelp: за 60 дней подготовьте документы и медицинскую страховку. Заявление на продление подаётся онлайн на e-ikamet.goc.gov.tr до окончания текущего ikamet; точное окно подачи уточните на goc.gov.tr." },
      { offset: "expiry", title: null, detail: "Окончание ikamet. Если заявление на продление не подано, уточните последствия и порядок выезда на goc.gov.tr." },
    ] },
    passport(), LICENCE,
  ],
  AE: [
    { id: "ae.residence", title: "Резидентская виза ОАЭ", usesGracePeriod: true, sourceURL: "https://icp.gov.ae/services-details?serviceid=64afe3c1035448005bd52e66", steps: [
      { offset: { days: -30 }, title: "Начните продление резидентской визы", detail: "Ориентир MigraHelp: продление оформляется через спонсора (работодателя) или сервисы ICP и GDRFA Dubai. Паспорт для продления должен быть действителен не менее 6 месяцев." },
      { offset: "expiry", title: null, detail: "Окончание резидентской визы. После неё действует льготный период, длина которого зависит от категории резидентства." },
      { offset: "grace", title: "Окончание льготного периода резидентской визы", detail: "За каждый день пребывания после окончания льготного периода начисляется штраф 50 AED. Продлите визу или выезжайте до этой даты." },
    ] },
    { id: "ae.emiratesid", title: "Emirates ID", sourceURL: "https://u.ae/en/information-and-services/visa-and-emirates-id/emirates-id", steps: [
      { offset: { months: -6 }, title: "Можно продлить Emirates ID", detail: "Emirates ID можно продлить начиная за 6 месяцев до окончания срока." },
      { offset: "expiry", title: null, detail: "Окончание Emirates ID." },
      { offset: { months: 1 }, title: "Последний день продления Emirates ID без штрафа", detail: "Если продлить Emirates ID позже чем через месяц после окончания, начисляется штраф 20 AED в день, максимум 1 000 AED." },
    ] },
    passport(), LICENCE,
  ],
};

/** Swift `Calendar.date(byAdding: .month…)` clamps to the last day of a shorter month. */
function addMonths(date: Date, months: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
}

/** Reminder dates for an expiry date (local midnight); past dates are skipped. */
export function statusReminderDates(document: StatusDocument, expiry: Date, graceDays: number, today: Date): { step: StatusStep; date: Date }[] {
  const base = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate());
  return document.steps.map((step) => {
    const offset = step.offset;
    const date = offset === "expiry" ? base
      : offset === "grace" ? new Date(base.getFullYear(), base.getMonth(), base.getDate() + graceDays)
      : "months" in offset ? addMonths(base, offset.months)
      : new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset.days);
    return { step, date };
  }).filter(({ date }) => date >= today);
}
