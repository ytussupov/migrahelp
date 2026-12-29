"use client";

import Link from "next/link";
import { Banknote, CalendarCheck, CalendarClock, FileImage, FilePlus, Map as MapIcon, Phone, Route, ScanLine, ShieldHalf, BriefcaseMedical } from "lucide-react";
import { Row, SectionTitle } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { CITIES, CITY_IDS, type CityID } from "@/lib/cities";
import { useDestination } from "@/lib/destination";
import { CITY_GUIDE_TAGLINE, isCityGuideID } from "@/data/cityGuides";
import { countryGuidesFor, emergencyGuideFor } from "@/data/countryGuides";
import { gradientOf, MODULE_THEMES } from "@/data/moduleThemes";
import { INTL_PHRASEBOOK_META, intlPhrasebookFor } from "@/data/intlPhrasebook";
import { relocationCategories, relocationServiceCount } from "@/data/relocationServices";
import { IntlToolsSection } from "@/components/intl-tools/IntlToolsSection";
import { iconFor } from "./icons";
import { CategoryGrid, SquareTile, WideTile } from "./parts";
import { useAppFeatures } from "./useAppFeatures";
import { useIsPremium } from "./usePremium";

/** "Сервисы" tab (iOS ServicesHubView): modules and tools for the selected destination. */
export function ServicesHub() {
  const { t } = useI18n();
  const [city, setCity] = useDestination();
  const isKazakhstan = CITIES[city].country === "KZ";

  return (
    <>
      <header className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand">{t("Пункт назначения")}</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t(CITIES[city].title)}</h1>
        <p className="max-w-2xl text-[13px] text-slate md:text-[15px]">{t("Персональный маршрут, карта и службы для выбранного города.")}</p>
      </header>

      <div role="radiogroup" aria-label={t("Пункт назначения")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {CITY_IDS.map((id) => {
          const selected = id === city;
          return (
            <button key={id} type="button" role="radio" aria-checked={selected} onClick={() => setCity(id)}
              className={`min-h-11 shrink-0 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${selected ? "bg-brand text-white" : "bg-card text-ink hover:bg-brand-soft"}`}>
              {t(CITIES[id].title)}
            </button>
          );
        })}
      </div>

      {isKazakhstan ? <KazakhstanServices city={city} /> : <InternationalServices city={city} />}
      <RelocationSection city={city} />
    </>
  );
}

function KazakhstanServices({ city }: { city: CityID }) {
  const { t, href } = useI18n();
  const premium = useIsPremium();
  const features = useAppFeatures();
  const premiumBadge = premium ? undefined : "Premium";
  const tile = (theme: keyof typeof MODULE_THEMES) => ({ gradient: gradientOf(theme), shadow: MODULE_THEMES[theme].tint });

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SquareTile href={href("/medicine")} icon="BriefcaseMedical" title={t("Медицина")} detail={t("Аналоги лекарств, поликлиника")} {...tile("health")} />
        <SquareTile href={href("/work")} icon="Briefcase" title={t("Работа и ИП")} detail={t("Зарплата на руки, открытие ИП")} {...tile("work")} />
        <SquareTile href={href("/family")} icon="Baby" title={t("Семья и учёба")} detail={t("Школа, сад, дипломы, вузы")} {...tile("family")} />
        <SquareTile href={href("/phrasebook")} icon="Languages" title={t("Разговорник")} detail={t("Русский и казахский с озвучкой")} {...tile("language")} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {city === "almaty" && (
          <WideTile href={href("/almaty")} icon="Building2" title={t(CITIES.almaty.title)} detail={t("Где поесть, отели, Золотой квадрат, достопримечательности")} {...tile("city")} />
        )}
        <WideTile href={href("/kandas")} icon="Sun" title={t("Кандасам")} detail={t("Статус, ВНЖ, гражданство, регионы и субсидии")} {...tile("kandas")} />
        <WideTile href={href("/auto")} icon="Car" title={t("Авто")} detail={t("Обмен прав, ввоз и регистрация автомобиля")} {...tile("auto")} />
      </div>

      <section className="space-y-2.5">
        <SectionTitle>{t("Первые шаги и безопасность")}</SectionTitle>
        <div className="grid gap-2.5 md:grid-cols-2">
          <Row href={href("/guides/start.first30")} icon={CalendarCheck} color={MODULE_THEMES.work.tint} title={t("Первые 30 дней")} detail={t("SIM-карта, банк, жильё, страховка, транспорт")} />
          <Row href={href("/scan")} icon={ScanLine} title={t("Проверка документов по фото")} detail={t("Что истекает и чего не хватает")} badge={premiumBadge} />
          <Row href={href("/fraud")} icon={ShieldHalf} color={MODULE_THEMES.safety.tint} title={t("Защита от мошенников")} detail={t("Проверка работодателя, схемы обмана, жалоба")} />
          <Row href={href("/expenses")} icon={Banknote} color={MODULE_THEMES.budget.tint} title={t("Калькулятор расходов")} detail={t("Разрешения, страховка, пошлины, переводы")} />
          <Row href={href("/guides/start.rvp")} icon={iconFor("IdCard")} color={MODULE_THEMES.work.tint} title={t("Разрешение на временное проживание (РВП)")} detail={t("Основания, документы, срок")} />
          <Row href={href("/guides/start.residence")} icon={iconFor("Contact")} color={MODULE_THEMES.work.tint} title={t("Вид на жительство (ПМЖ)")} detail={t("Удостоверение, РВП на время рассмотрения")} />
          <Row href={href("/guides/start.iin")} icon={iconFor("Hash")} color={MODULE_THEMES.work.tint} title={t("ИИН: в ЦОН и онлайн в QazETA (пилот)")} detail={t("Бесплатно, 1 рабочий день")} />
          <Row href={href("/guides/start.eta")} icon={iconFor("PlaneLanding")} color={MODULE_THEMES.work.tint} title={t("Электронное разрешение на въезд ETA (QazETA)")} detail={t("Что известно и где проверить")} />
          <Row href={href("/guides/start.housing")} icon={iconFor("House")} color={MODULE_THEMES.work.tint} title={t("Аренда жилья и уведомление о прибытии")} detail={t("Договор, проверка собственника, 3 рабочих дня")} />
          <Row href={href("/guides/start.bank")} icon={iconFor("CreditCard")} color={MODULE_THEMES.budget.tint} title={t("Банковский счёт и переводы")} detail={t("Счёт нерезиденту, переводы, защита карты")} />
          <Row href={href("/guides/work.permit")} icon={iconFor("FileBadge")} color={MODULE_THEMES.work.tint} title={t("Разрешение трудовому иммигранту")} detail={t("Работа у физлиц · eGov.kz · предоплата ИПН")} />
          <Row href={href("/guides/work.eaeu")} icon={iconFor("Users")} color={MODULE_THEMES.work.tint} title={t("Работа для граждан ЕАЭС")} detail={t("Трудовой договор, РВП, ИИН, ОСМС")} />
          <Row href={href("/guides/health.foreigners")} icon={iconFor("HeartPulse")} color={MODULE_THEMES.health.tint} title={t("Медстрахование для иностранцев")} detail={t("ОСМС, ДМС и бесплатная помощь")} />
        </div>
      </section>

      <section className="space-y-2.5">
        <SectionTitle>{t("Инструменты")}</SectionTitle>
        <div className="grid gap-2.5 md:grid-cols-2">
          <Row href={href("/paths")} icon={Route} color="var(--emerald)" title={t("Маршрут миграции")} detail={t("Инструкции для выбранного города")} />
          <Row href={href(`/map?city=${city}`)} icon={MapIcon} title={t("Карта мест и услуг")} detail={t("Только места выбранного города")} />
          <Row href={href("/tools/presence")} icon={CalendarClock} title={t("Калькулятор пребывания")} detail={t("Дни в РК · скользящие 12 месяцев")} />
          <Row href={href("/calendar")} icon={CalendarClock} color="var(--emerald)" title={t("Календарь легализации")} detail={t("Дедлайны и уведомления 30/14/3")} />
          {features?.letter_drafts && (
            <Row href={href("/tools/letter")} icon={FileImage} color="var(--emerald)" title={t("Подготовить заявление")} detail={t("Черновик на русском или қазақша")} badge={premiumBadge} />
          )}
          <Row href={href("/tools/forms")} icon={FilePlus} title={t("Шаблоны и PDF")} detail={t("Оффлайн-формы без AI")} badge={premiumBadge} />
          <Row href={href("/sos")} icon={BriefcaseMedical} color="#ff3b30" title={t("SOS и консульская помощь")} detail={t("112 · карта · официальные контакты")} />
        </div>
      </section>
    </>
  );
}

function InternationalServices({ city }: { city: CityID }) {
  const { t, href } = useI18n();
  const cityTile = { gradient: gradientOf("city"), shadow: MODULE_THEMES.city.tint };
  const guides = countryGuidesFor(city);
  const emergency = emergencyGuideFor(city);
  const phrasebook = intlPhrasebookFor(city);
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        {isCityGuideID(city) && (
          <WideTile href={href(`/city/${city}`)} icon="Building2" title={t(CITIES[city].title)} detail={t(CITY_GUIDE_TAGLINE[city])} {...cityTile} />
        )}
        <Row href={href(`/map?city=${city}`)} icon={MapIcon} title={t("Карта мест и услуг")} detail={t("Только места выбранного города")} />
        {emergency && (
          <Row href={href(`/guides/${emergency.id}`)} icon={Phone} color="#ff3b30" title={t("Экстренная помощь")} detail={t(emergency.summary)} />
        )}
        {phrasebook && (
          <Row href={href(`/phrasebook/${phrasebook}`)} icon={iconFor("Languages")} color={MODULE_THEMES.language.tint} title={t("Разговорник")} detail={t(INTL_PHRASEBOOK_META[phrasebook].title)} />
        )}
      </div>
      {guides.length > 0 && (
        <section className="space-y-2.5">
          <SectionTitle>{t("Пошаговые гиды")}</SectionTitle>
          <div className="grid gap-2.5 md:grid-cols-2">
            {guides.map((guide) => (
              <Row key={guide.id} href={href(`/guides/${guide.id}`)} icon={iconFor(guide.icon)} color={MODULE_THEMES[guide.theme].tint} title={t(guide.title)} detail={t(guide.summary)} />
            ))}
          </div>
        </section>
      )}
      <IntlToolsSection countryCode={CITIES[city].country} />
    </>
  );
}

/** Every category of the relocation catalog for the active city. */
function RelocationSection({ city }: { city: CityID }) {
  const { t, href, lang } = useI18n();
  return (
    <section className="space-y-3">
      <SectionTitle action={<Link href={href(`/services/${city}`)} className="text-[13px] font-semibold text-brand">{t("Все %lld", relocationServiceCount(city))}</Link>}>
        {t("Сервисы для переезда")}
      </SectionTitle>
      <CategoryGrid lang={lang} city={city} categories={relocationCategories(city)} t={t} />
    </section>
  );
}
