/**
 * Kazakhstan migration path (iOS MigrationPathsView.swift).
 * Stored under "migrahelp.migration-path.progress" as {"kazakhstan": [sorted step ids]}; older iOS builds stored a flat array.
 */
export const MIGRATION_PATH_KEY = "migrahelp.migration-path.progress";
export const MIGRATION_PATH_STORAGE = "kazakhstan";
export const MIGRATION_PATH_PREFIX = "kz.";

export type MigrationPathStep = { id: string; title: string; detail: string; url: string };

export const KAZAKHSTAN_PATH: MigrationPathStep[] = [
  { id: "kz.entry", title: "Проверьте условия въезда по гражданству и цели поездки", detail: "Визовый режим, разрешённая длительность и право на работу различаются. Без визы по общему правилу можно находиться 30 дней с даты въезда (гражданам ЕАЭС — 90 дней), если договором не установлено иное. Проверьте свою страну в таблице МИД до покупки билетов.", url: "https://www.gov.kz/org/mfa/activities/34747?parentId=3053&lang=ru" },
  { id: "kz.host", title: "Согласуйте уведомление о прибытии с принимающей стороной", detail: "В Казахстане уведомление подаёт принимающее лицо, обычно в течение трёх рабочих дней после прибытия. Это не действие самого мигранта; подтвердите, что отель или хозяин его подал.", url: "https://vmp.gov.kz/ru/services/notice-service" },
  { id: "kz.status", title: "Уточните, нужно ли вам разрешение на временное проживание (РВП)", detail: "Потребность зависит от гражданства, основания и длительности пребывания. Проверьте перечень документов и ответственное лицо на официальном портале или в миграционной службе.", url: "https://egov.kz/ru/services/presale/P4107" },
  { id: "kz.iin", title: "Проверьте, требуется ли ИИН для вашей процедуры", detail: "ИИН может понадобиться для конкретных государственных, банковских или налоговых услуг. Требования и способы оформления подтверждайте перед визитом.", url: "https://egov.kz/ru/services/presale/for_foreigners_pass011_mvd" },
  { id: "kz.work", title: "Проверьте право на работу", detail: "Граждане ЕАЭС работают по трудовому договору без разрешения на работу. Гражданам других безвизовых стран для работы у физических лиц нужно разрешение трудовому иммигранту на eGov.kz; для работы в компании действуют другие основания.", url: "https://egov.kz/ru/services/presale/P4044" },
  { id: "kz.health", title: "Разберитесь с медицинским страхованием и услугами", detail: "Доступ к медпомощи зависит от статуса и страхового покрытия. Проверьте условия у Фонда социального медицинского страхования или страховщика.", url: "https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/" },
];

export const MIGRATION_PATH_DISCLAIMER = "Это общий маршрут, а не юридическая консультация. Обязательные шаги, сроки и документы определяются вашим гражданством, основанием и видом статуса. Проверяйте официальные ссылки перед действием.";
