import type { IconName } from "@/components/services/icons";
import { TURKEY_UAE_CITY_GUIDES, TURKEY_UAE_CITY_TAGLINES } from "./cityGuidesTurkeyUAE";

/**
 * Relocation guides for New York, Paris and London (iOS NewYorkGuide.swift). Step texts are Russian source strings;
 * resource titles and attraction names stay in their original form, as on iOS.
 * Progress: "migrahelp.city-guide.progress.<city>" = sorted JSON array of step ids.
 */
export type CityGuideStep = { id: string; title: string; detail: string; url: string };
export type CityGuideSection = { id: string; title: string; steps: CityGuideStep[] };
export type CityGuideResource = { id: string; title: string; icon: IconName; url: string };
export type CityGuideAttraction = { id: string; name: string; query: string; icon: IconName };
export type CityGuide = { city: CityGuideID; sections: CityGuideSection[]; resources: CityGuideResource[]; attractions: CityGuideAttraction[] };

export const CITY_GUIDE_IDS = ["new-york", "paris", "london", "istanbul", "dubai"] as const;
export type CityGuideID = (typeof CITY_GUIDE_IDS)[number];
export const isCityGuideID = (value: string): value is CityGuideID => (CITY_GUIDE_IDS as readonly string[]).includes(value);
export const cityGuideProgressKey = (city: CityGuideID) => `migrahelp.city-guide.progress.${city}`;

/** Short line under the city tile on the services hub (same as iOS). */
export const CITY_GUIDE_TAGLINE: Record<CityGuideID, string> = {
  "new-york": "USA.gov · USCIS · I-94 · NYC MOIA · MTA",
  paris: "France-Visas · ANEF · Mairie de Paris · RATP",
  london: "GOV.UK · UKVI eVisa · NHS · TfL",
  ...TURKEY_UAE_CITY_TAGLINES,
};

export const CITY_GUIDES: Record<CityGuideID, CityGuide> = {
  "new-york": {
    city: "new-york",
    sections: [
      { id: "route", title: "Маршрут миграции", steps: [
        { id: "nyc.route", title: "Проверьте иммиграционный маршрут США", detail: "Подберите категорию по гражданству и цели поездки. USA.gov ведёт к официальной информации о въезде и иммиграционных процедурах США.", url: "https://www.usa.gov/immigration-and-citizenship" },
        { id: "nyc.work", title: "Уточните разрешение на работу для своего статуса", detail: "Сверьте право на работу именно для своей категории в USCIS. Разрешение EAD требуется не всем: некоторые статусы дают право на работу при отдельных условиях.", url: "https://www.uscis.gov/working-in-the-united-states" },
        { id: "nyc.i94", title: "Проверьте разрешённый срок пребывания в I-94", detail: "После въезда откройте запись CBP I-94 и проверьте класс допуска и дату Admit Until. Срок пребывания определяется записью о допуске, а не датой окончания визы.", url: "https://i94.cbp.dhs.gov/home" },
        { id: "nyc.legal", title: "Найдите бесплатную иммиграционную помощь MOIA", detail: "MOIA публикует информацию о бесплатной правовой помощи иммигрантам в Нью-Йорке. Перед обращением проверьте актуальные часы, языки и порядок записи.", url: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page" },
      ] },
      { id: "arrival", title: "Первые 30 дней", steps: [
        { id: "nyc.arrival.i94", title: "Сверьте I-94 и дату разрешённого пребывания", detail: "Проверьте класс допуска и дату Admit Until в записи CBP. Если данные не совпадают с документами, обратитесь в CBP или к квалифицированному специалисту.", url: "https://i94.cbp.dhs.gov/home" },
        { id: "nyc.arrival.address", title: "Сообщайте USCIS о смене адреса", detail: "Иностранцы обязаны сообщать USCIS о новом адресе в течение 10 дней после переезда — онлайн в аккаунте USCIS или формой AR-11. Смена адреса на почте USPS не обновляет его в USCIS.", url: "https://www.uscis.gov/addresschange" },
        { id: "nyc.arrival.basics", title: "Сохраните документы и найдите городскую поддержку", detail: "Храните копии паспорта, визы, записи о въезде и документов на жильё. NYC 311 и MOIA помогут найти городские службы и бесплатную иммиграционную правовую помощь.", url: "https://www.nyc.gov/site/immigrants/city-services/city-services-summary.page" },
      ] },
      { id: "employment", title: "Работа и проверка работодателя", steps: [
        { id: "nyc.employer.status", title: "Подтвердите право на работу для своего статуса", detail: "Право на работу зависит от иммиграционной категории и её условий. EAD нужен не всем: проверьте правила USCIS именно для своего статуса до начала работы.", url: "https://www.uscis.gov/working-in-the-united-states" },
        { id: "nyc.employer.verify", title: "Проверьте компанию и не платите за вакансию", detail: "Сверьте название и домен компании, свяжитесь по контактам с её официального сайта и проверьте реестр штата. Запись в реестре не подтверждает вакансию; не переводите деньги за получение работы.", url: "https://www.sba.gov/counseling/launch-your-business/state-registration-lookup/" },
      ] },
      { id: "long-term", title: "Green Card: возможные основания", steps: [
        { id: "nyc.green-card.categories", title: "Изучите категории получения Green Card", detail: "Основания включают разные семейные, рабочие и другие категории. Наличие основания, очередь и требования зависят от конкретного случая; Green Card не предоставляется автоматически после переезда.", url: "https://www.uscis.gov/green-card/green-card-eligibility-categories" },
        { id: "nyc.green-card.process", title: "Проверьте порядок подачи и доступность визы по категории", detail: "Процедура зависит от того, подаёте ли вы из США или проходите консульский процесс, а также от категории и доступности иммиграционной визы. За помощью в Нью-Йорке обратитесь к MOIA.", url: "https://www.uscis.gov/green-card/green-card-processes-and-procedures" },
      ] },
    ],
    resources: [
      { id: "nyc.moia", title: "MOIA · Immigration Legal Support", icon: "Users", url: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page" },
      { id: "nyc.services", title: "NYC 311 · City services", icon: "Building2", url: "https://www.nyc.gov/site/immigrants/city-services/city-services-summary.page" },
      { id: "nyc.health", title: "NYC Health", icon: "BriefcaseMedical", url: "https://www.nyc.gov/site/doh/health/health-topics/immigrant-health.page" },
      { id: "nyc.transit", title: "MTA", icon: "TramFront", url: "https://new.mta.info/plan-your-trip" },
      { id: "nyc.emergency", title: "911 · NYPD", icon: "Phone", url: "https://www.nyc.gov/site/nypd/index.page" },
    ],
    attractions: [
      { id: "nyc.liberty", name: "Statue of Liberty & Ellis Island", query: "Statue of Liberty and Ellis Island New York", icon: "PersonStanding" },
      { id: "nyc.central", name: "Central Park", query: "Central Park New York", icon: "TreeDeciduous" },
      { id: "nyc.times", name: "Times Square", query: "Times Square New York", icon: "Sparkles" },
      { id: "nyc.bridge", name: "Brooklyn Bridge", query: "Brooklyn Bridge New York", icon: "Bridge" },
      { id: "nyc.memorial", name: "9/11 Memorial", query: "9/11 Memorial New York", icon: "Landmark" },
      { id: "nyc.met", name: "The Metropolitan Museum of Art", query: "Metropolitan Museum of Art New York", icon: "Palette" },
      { id: "nyc.highline", name: "The High Line", query: "The High Line New York", icon: "Leaf" },
      { id: "nyc.grandcentral", name: "Grand Central Terminal", query: "Grand Central Terminal New York", icon: "TramFront" },
    ],
  },
  paris: {
    city: "paris",
    sections: [
      { id: "route", title: "Маршрут миграции", steps: [
        { id: "paris.visa", title: "Определите визовую категорию по цели поездки", detail: "Мастер France-Visas учитывает гражданство, тип паспорта, цель и срок поездки. Он подсказывает нужную категорию и список подтверждений для подачи.", url: "https://france-visas.gouv.fr/en/visa-wizard" },
        { id: "paris.vls", title: "Проверьте, нужно ли валидировать VLS-TS", detail: "Откройте эту процедуру, только если у вас именно виза VLS-TS. Тип визы определяет, нужна ли онлайн-валидация и какие действия выполнить после приезда.", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F16162" },
        { id: "paris.anef", title: "Проверьте, применима ли для вашего ВНЖ процедура ANEF", detail: "ANEF обслуживает перечисленные на портале заявления, продления и другие процедуры для иностранцев. Если нужного действия там нет, проверьте инструкцию вашей префектуры.", url: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/" },
        { id: "paris.work", title: "Подтвердите право на работу по своей визе или ВНЖ", detail: "Право на работу зависит от категории визы или карты пребывания. До начала работы проверьте условия своего документа и необходимость отдельного разрешения.", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728" },
      ] },
      { id: "arrival", title: "Первые 30 дней", steps: [
        { id: "paris.arrival.visa", title: "Выполните действие, указанное именно в вашей визе", detail: "VLS-TS нужно валидировать онлайн в ANEF и оплатить сбор в течение 3 месяцев после въезда. Если виза требует оформить карту пребывания, порядок другой — следуйте отметке в визе и официальной инструкции.", url: "https://france-visas.gouv.fr/en/web/france-visas/votre-arrivee-en-france" },
        { id: "paris.arrival.documents", title: "Подготовьте адрес, документы и медицинское покрытие", detail: "Храните копии паспорта, подтверждения жилья и подачи. Условия доступа к Assurance Maladie/PUMa зависят от работы и проживания во Франции.", url: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie" },
      ] },
      { id: "employment", title: "Работа и проверка работодателя", steps: [
        { id: "paris.employer.verify", title: "Сверьте юридическое лицо и данные в договоре", detail: "Проверьте компанию в официальном каталоге предприятий по названию или SIREN/SIRET и сопоставьте адрес и реквизиты с оффером. Запись в каталоге не подтверждает подлинность конкретной вакансии.", url: "https://annuaire-entreprises.data.gouv.fr/" },
        { id: "paris.employer.right", title: "Проверьте право на работу и проверку документа", detail: "Право зависит от категории документа. В предусмотренных законом случаях работодатель подтверждает его подлинность в префектуре минимум за 2 рабочих дня до найма; есть исключения.", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728" },
      ] },
      { id: "long-term", title: "Карта пребывания и продление", steps: [
        { id: "paris.long-term.route", title: "Определите процедуру для своего типа визы или карты", detail: "После окончания VLS-TS дальнейший порядок зависит от основания и отметки в документе. Проверьте, подаётся ли заявление через ANEF или через свою префектуру.", url: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/" },
        { id: "paris.long-term.deadline", title: "Заранее проверьте срок подачи на продление", detail: "Через ANEF заявление подаётся не раньше чем за 4 месяца и не позже чем за 2 месяца до окончания документа. Список документов зависит от типа разрешения — ориентируйтесь на официальную страницу своей процедуры.", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/N110" },
      ] },
    ],
    resources: [
      { id: "paris.visas", title: "France-Visas", icon: "FileSearch", url: "https://france-visas.gouv.fr/en/" },
      { id: "paris.anef", title: "ANEF", icon: "IdCard", url: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/" },
      { id: "paris.legal", title: "Mairie de Paris Centre · Legal advice", icon: "Users", url: "https://mairiepariscentre.paris.fr/pages/un-nouveau-rendez-vous-mensuel-pour-que-les-etrangers-puissent-s-informer-de-leurs-droits-32723" },
      { id: "paris.health", title: "Assurance Maladie · PUMa", icon: "BriefcaseMedical", url: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie" },
      { id: "paris.transit", title: "RATP", icon: "TramFront", url: "https://www.ratp.fr/en/itineraires" },
      { id: "paris.emergency", title: "112 · Service-Public.fr", icon: "Phone", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954" },
    ],
    attractions: [
      { id: "paris.eiffel", name: "Tour Eiffel", query: "Eiffel Tower Paris", icon: "Sparkles" },
      { id: "paris.louvre", name: "Musée du Louvre", query: "Louvre Museum Paris", icon: "Landmark" },
      { id: "paris.notredame", name: "Notre-Dame de Paris", query: "Notre-Dame Cathedral Paris", icon: "Landmark" },
      { id: "paris.arc", name: "Arc de Triomphe", query: "Arc de Triomphe Paris", icon: "Castle" },
      { id: "paris.montmartre", name: "Montmartre · Sacré-Cœur", query: "Sacré-Cœur Montmartre Paris", icon: "MountainSnow" },
      { id: "paris.orsay", name: "Musée d’Orsay", query: "Musée d'Orsay Paris", icon: "Palette" },
      { id: "paris.luxembourg", name: "Jardin du Luxembourg", query: "Jardin du Luxembourg Paris", icon: "Leaf" },
      { id: "paris.pompidou", name: "Centre Pompidou", query: "Centre Pompidou Paris", icon: "Building2" },
    ],
  },
  london: {
    city: "london",
    sections: [
      { id: "route", title: "Маршрут миграции", steps: [
        { id: "london.route", title: "Проверьте визу для въезда в Великобританию", detail: "Правила зависят от гражданства, цели и срока поездки. На GOV.UK выберите подходящий тип разрешения и проверьте порядок подачи.", url: "https://www.gov.uk/apply-to-come-to-the-uk" },
        { id: "london.evisa", title: "Откройте UKVI eVisa и сверьте данные", detail: "В eVisa отображаются статус и его условия, включая право на работу или учёбу. Подключите паспорт к UKVI account и проверьте данные перед поездкой.", url: "https://www.gov.uk/evisa/set-up-ukvi-account" },
        { id: "london.work", title: "Проверьте право на работу по своему статусу", detail: "Условия работы зависят от визового маршрута: могут действовать ограничения по работодателю или типу работы. Проверьте условия своего статуса до трудоустройства.", url: "https://www.gov.uk/browse/visas-immigration/work-visas" },
        { id: "london.gp", title: "Найдите поблизости GP practice", detail: "Найдите GP surgery по лондонскому почтовому индексу и отправьте заявку на регистрацию. По NHS регистрация бесплатна; для неё не нужен NHS number, подтверждение адреса или иммиграционного статуса.", url: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/" },
      ] },
      { id: "arrival", title: "Первые 30 дней", steps: [
        { id: "london.arrival.evisa", title: "Настройте UKVI account и проверьте eVisa", detail: "Сверьте имя, паспорт и условия статуса. National Insurance number может уже отображаться в eVisa; если его нет и вы планируете работать, подайте заявку онлайн. Начать работу можно до его получения, если право на работу подтверждено.", url: "https://www.gov.uk/evisa/view-evisa-get-share-code-prove-immigration-status" },
        { id: "london.arrival.gp", title: "Зарегистрируйтесь у местного GP", detail: "В Англии регистрация в GP practice бесплатна. Для неё не требуются NHS number, подтверждение адреса или иммиграционного статуса.", url: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/" },
      ] },
      { id: "employment", title: "Работа и проверка работодателя", steps: [
        { id: "london.employer.right", title: "Подтвердите право на работу до начала работы", detail: "Работодатель проверяет право на работу до её начала. Можно передать ему share code из UKVI account или подходящий иммиграционный документ; британцы и ирландцы показывают паспорт.", url: "https://www.gov.uk/prove-right-to-work" },
        { id: "london.employer.verify", title: "Проверьте работодателя, спонсорство и вакансию", detail: "Сверьте компанию с Companies House и, если ваш маршрут требует спонсора, с реестром GOV.UK. Свяжитесь с работодателем через официальный сайт; запись в реестре не подтверждает конкретный оффер. Не платите за вакансию.", url: "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers" },
      ] },
      { id: "long-term", title: "Постоянное проживание: ILR", steps: [
        { id: "london.ilr.route", title: "Проверьте, есть ли у вас путь к ILR", detail: "ILR — британский статус постоянного проживания, а не американская Green Card. Основания, срок проживания и требования различаются по визовым маршрутам. Правительство объявило о планах увеличить базовый срок с 5 до 10 лет; по состоянию на декабрь 2026 года новые правила ещё не вступили в силу.", url: "https://www.gov.uk/indefinite-leave-to-remain" },
        { id: "london.ilr.requirements", title: "Сверьте требования именно для своей категории", detail: "Перед подачей проверьте срок проживания, ограничения на выезды, подтверждения и дату, с которой разрешено подать заявление для вашего маршрута.", url: "https://www.gov.uk/indefinite-leave-to-remain" },
      ] },
    ],
    resources: [
      { id: "london.gov", title: "GOV.UK · Visas", icon: "FileSearch", url: "https://www.gov.uk/browse/visas-immigration" },
      { id: "london.ukvi", title: "UKVI · eVisa", icon: "IdCard", url: "https://www.gov.uk/evisa" },
      { id: "london.council", title: "Find your local council", icon: "Building2", url: "https://www.gov.uk/find-local-council" },
      { id: "london.health", title: "NHS · GP registration", icon: "BriefcaseMedical", url: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/" },
      { id: "london.transit", title: "TfL", icon: "TramFront", url: "https://tfl.gov.uk/plan-a-journey/" },
      { id: "london.emergency", title: "999 / 112 · UK Emergency", icon: "Phone", url: "https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers" },
    ],
    attractions: [
      { id: "london.museum", name: "The British Museum", query: "The British Museum London", icon: "Landmark" },
      { id: "london.tower", name: "Tower Bridge", query: "Tower Bridge London", icon: "Bridge" },
      { id: "london.toweroflondon", name: "Tower of London", query: "Tower of London", icon: "Castle" },
      { id: "london.westminster", name: "Palace of Westminster · Big Ben", query: "Palace of Westminster Big Ben London", icon: "Landmark" },
      { id: "london.eye", name: "London Eye", query: "London Eye", icon: "FerrisWheel" },
      { id: "london.naturalhistory", name: "Natural History Museum", query: "Natural History Museum London", icon: "Leaf" },
      { id: "london.hydepark", name: "Hyde Park", query: "Hyde Park London", icon: "TreeDeciduous" },
      { id: "london.buckingham", name: "Buckingham Palace", query: "Buckingham Palace London", icon: "Building" },
    ],
  },
  ...TURKEY_UAE_CITY_GUIDES,
};
