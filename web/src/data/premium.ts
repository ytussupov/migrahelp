/** Premium features (iOS PremiumKit.swift `PremiumFeature`); titles are translation keys. */
export const PREMIUM_FEATURES = [
  { id: "reminders", icon: "bell", title: "Напоминания о сроках документов", detail: "Уведомим заранее, когда истекает паспорт, виза или регистрация" },
  { id: "photoCheck", icon: "scan", title: "Проверка документов по фото", detail: "Сфотографируйте паспорт — приложение найдёт сроки прямо на устройстве" },
  { id: "unlimitedAI", icon: "sparkles", title: "Безлимитный ИИ-помощник", detail: "Вопросы MigraAI без месячного лимита при обычном использовании" },
  { id: "employerCheck", icon: "shield", title: "Проверка работодателя по БИН", detail: "Проверка БИН и официальные реестры перед подписанием договора" },
  { id: "templates", icon: "file", title: "Шаблоны заявлений", detail: "Черновики заявлений и PDF-формы за минуту" },
] as const;

export type PremiumFeatureID = (typeof PREMIUM_FEATURES)[number]["id"];
