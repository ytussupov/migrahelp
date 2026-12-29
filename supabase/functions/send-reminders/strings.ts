import { TITLES } from "./titles.ts";

export const LANGS = ["ru", "en", "kk", "tr", "zh", "hi"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (value: unknown): value is Lang => typeof value === "string" && (LANGS as readonly string[]).includes(value);
/** Accepts profile values like "zh-Hans" or "en_US". */
export const toLang = (value: unknown): Lang | null => {
  if (typeof value !== "string") return null;
  const base = value.split(/[-_]/)[0].toLowerCase();
  return isLang(base) ? base : null;
};

export const INTL_LOCALE: Record<Lang, string> = { ru: "ru-RU", en: "en-US", kk: "kk-KZ", tr: "tr-TR", zh: "zh-CN", hi: "hi-IN" };

type Strings = {
  today: string;
  tomorrow: string;
  inDays: (n: number) => string;
  subjectOne: (when: string, title: string) => string;
  subjectMany: (n: number) => string;
  heading: string;
  intro: string;
  openCalendar: string;
  openDocuments: string;
  disclaimer: string;
  footer: string;
  manage: string;
  unsubscribe: string;
  pushTitle: string;
  testTitle: string;
  testBody: string;
  unsubscribed: string;
};

const ruPlural = new Intl.PluralRules("ru");

export const STRINGS: Record<Lang, Strings> = {
  ru: {
    today: "сегодня",
    tomorrow: "завтра",
    inDays: (n) => `через ${n} ${({ one: "день", few: "дня", many: "дней", other: "дня" } as Record<string, string>)[ruPlural.select(n)] ?? "дней"}`,
    subjectOne: (when, title) => `${capitalize(when)}: ${title}`,
    subjectMany: (n) => `Приближаются ваши сроки (${n}) — MigraHelp`,
    heading: "Приближаются ваши сроки",
    intro: "Напоминаем о датах, которые вы сохранили в MigraHelp. Проверьте требования и подготовьте документы заранее.",
    openCalendar: "Открыть календарь",
    openDocuments: "Открыть проверку документов",
    disclaimer: "Даты рассчитаны для напоминания. Подтвердите актуальный срок в официальном источнике. MigraHelp не подаёт заявления за вас.",
    footer: "Вы получили это письмо, потому что сохранили сроки в аккаунте MigraHelp.",
    manage: "Настроить напоминания",
    unsubscribe: "Отписаться от писем",
    pushTitle: "MigraHelp · напоминание о сроке",
    testTitle: "Тестовое напоминание MigraHelp",
    testBody: "Так будут приходить напоминания о ваших сроках.",
    unsubscribed: "Вы отписались от email-напоминаний MigraHelp.",
  },
  en: {
    today: "today",
    tomorrow: "tomorrow",
    inDays: (n) => `in ${n} ${n === 1 ? "day" : "days"}`,
    subjectOne: (when, title) => `${capitalize(when)}: ${title}`,
    subjectMany: (n) => `Your deadlines are coming up (${n}) — MigraHelp`,
    heading: "Your deadlines are coming up",
    intro: "A reminder about the dates you saved in MigraHelp. Check the requirements and prepare your documents in advance.",
    openCalendar: "Open calendar",
    openDocuments: "Open document check",
    disclaimer: "Dates are calculated as reminders. Confirm the current deadline with the official source. MigraHelp does not file applications on your behalf.",
    footer: "You received this email because you saved deadlines in your MigraHelp account.",
    manage: "Manage reminders",
    unsubscribe: "Unsubscribe from emails",
    pushTitle: "MigraHelp · deadline reminder",
    testTitle: "MigraHelp test reminder",
    testBody: "This is how your deadline reminders will look.",
    unsubscribed: "You have unsubscribed from MigraHelp email reminders.",
  },
  kk: {
    today: "бүгін",
    tomorrow: "ертең",
    inDays: (n) => `${n} күннен кейін`,
    subjectOne: (when, title) => `${capitalize(when)}: ${title}`,
    subjectMany: (n) => `Мерзімдеріңіз жақындап келеді (${n}) — MigraHelp`,
    heading: "Мерзімдеріңіз жақындап келеді",
    intro: "MigraHelp-те сақтаған күндеріңізді еске саламыз. Талаптарды тексеріп, құжаттарды алдын ала дайындаңыз.",
    openCalendar: "Күнтізбені ашу",
    openDocuments: "Құжаттарды тексеруді ашу",
    disclaimer: "Күндер еске салу үшін есептелген. Нақты мерзімді ресми дереккөзден растаңыз. MigraHelp сіздің атыңыздан өтініш бермейді.",
    footer: "Бұл хатты MigraHelp аккаунтыңызда мерзімдерді сақтағаныңыз үшін алдыңыз.",
    manage: "Еске салғыштарды баптау",
    unsubscribe: "Хаттардан бас тарту",
    pushTitle: "MigraHelp · мерзім туралы еске салу",
    testTitle: "MigraHelp сынақ еске салуы",
    testBody: "Мерзімдеріңіз туралы еске салулар осылай келеді.",
    unsubscribed: "Сіз MigraHelp email-еске салуларынан бас тарттыңыз.",
  },
  tr: {
    today: "bugün",
    tomorrow: "yarın",
    inDays: (n) => `${n} gün sonra`,
    subjectOne: (when, title) => `${capitalize(when, "tr")}: ${title}`,
    subjectMany: (n) => `Son tarihleriniz yaklaşıyor (${n}) — MigraHelp`,
    heading: "Son tarihleriniz yaklaşıyor",
    intro: "MigraHelp'te kaydettiğiniz tarihleri hatırlatıyoruz. Gereklilikleri kontrol edin ve belgelerinizi önceden hazırlayın.",
    openCalendar: "Takvimi aç",
    openDocuments: "Belge kontrolünü aç",
    disclaimer: "Tarihler hatırlatma amacıyla hesaplanmıştır. Güncel süreyi resmi kaynaktan doğrulayın. MigraHelp sizin adınıza başvuru yapmaz.",
    footer: "Bu e-postayı MigraHelp hesabınızda son tarihler kaydettiğiniz için aldınız.",
    manage: "Hatırlatıcıları yönet",
    unsubscribe: "E-postalardan çık",
    pushTitle: "MigraHelp · son tarih hatırlatması",
    testTitle: "MigraHelp test hatırlatması",
    testBody: "Son tarih hatırlatmalarınız böyle görünecek.",
    unsubscribed: "MigraHelp e-posta hatırlatmalarından çıktınız.",
  },
  zh: {
    today: "今天",
    tomorrow: "明天",
    inDays: (n) => `${n} 天后`,
    subjectOne: (when, title) => `${when}：${title}`,
    subjectMany: (n) => `您的期限即将到来（${n}）— MigraHelp`,
    heading: "您的期限即将到来",
    intro: "提醒您在 MigraHelp 中保存的日期。请提前核实要求并准备好材料。",
    openCalendar: "打开日历",
    openDocuments: "打开证件检查",
    disclaimer: "日期仅作提醒之用。请通过官方来源确认当前期限。MigraHelp 不会代您提交申请。",
    footer: "您收到此邮件，是因为您在 MigraHelp 账户中保存了期限。",
    manage: "管理提醒",
    unsubscribe: "退订邮件",
    pushTitle: "MigraHelp · 期限提醒",
    testTitle: "MigraHelp 测试提醒",
    testBody: "期限提醒将以这种方式送达。",
    unsubscribed: "您已退订 MigraHelp 邮件提醒。",
  },
  hi: {
    today: "आज",
    tomorrow: "कल",
    inDays: (n) => (n === 1 ? "1 दिन में" : `${n} दिनों में`),
    subjectOne: (when, title) => `${when}: ${title}`,
    subjectMany: (n) => `आपकी समय-सीमाएँ नज़दीक हैं (${n}) — MigraHelp`,
    heading: "आपकी समय-सीमाएँ नज़दीक हैं",
    intro: "MigraHelp में सहेजी गई तारीख़ों की याद दिला रहे हैं। आवश्यकताएँ जाँचें और दस्तावेज़ पहले से तैयार करें।",
    openCalendar: "कैलेंडर खोलें",
    openDocuments: "दस्तावेज़ जाँच खोलें",
    disclaimer: "तारीख़ें रिमाइंडर के लिए गणना की गई हैं। मौजूदा समय-सीमा की पुष्टि आधिकारिक स्रोत से करें। MigraHelp आपकी ओर से आवेदन नहीं करता।",
    footer: "आपको यह ईमेल इसलिए मिला क्योंकि आपने अपने MigraHelp खाते में समय-सीमाएँ सहेजी हैं।",
    manage: "रिमाइंडर प्रबंधित करें",
    unsubscribe: "ईमेल से सदस्यता छोड़ें",
    pushTitle: "MigraHelp · समय-सीमा रिमाइंडर",
    testTitle: "MigraHelp टेस्ट रिमाइंडर",
    testBody: "आपके समय-सीमा रिमाइंडर इस तरह आएँगे।",
    unsubscribed: "आपने MigraHelp ईमेल रिमाइंडर की सदस्यता छोड़ दी है।",
  },
};

function capitalize(value: string, locale = "ru") {
  return value.charAt(0).toLocaleUpperCase(locale) + value.slice(1);
}

export function whenText(lang: Lang, daysLeft: number): string {
  const s = STRINGS[lang];
  return daysLeft <= 0 ? s.today : daysLeft === 1 ? s.tomorrow : s.inDays(daysLeft);
}

const EXPIRY_PREFIX = "Окончание срока: ";

/** Same rule as the apps: built-in titles are Russian source strings; the expiry title carries the type after a prefix. */
export function localizeTitle(lang: Lang, title: string, kind: "deadline" | "document"): string {
  const tr = (key: string) => (lang === "ru" ? key : TITLES[key]?.[lang] ?? key);
  if (kind === "document") return `${tr("Окончание срока:")} ${tr(title)}`;
  if (title.startsWith(EXPIRY_PREFIX)) return `${tr("Окончание срока:")} ${tr(title.slice(EXPIRY_PREFIX.length))}`;
  return tr(title);
}

export function formatDay(lang: Lang, day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[lang], { dateStyle: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  } catch {
    return day;
  }
}
