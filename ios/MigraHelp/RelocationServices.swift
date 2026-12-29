import SwiftUI

// MARK: - Model

/// One official or widely used service a newcomer needs. Titles of foreign services stay in their original
/// form (they are what people see on the site); descriptions are Russian source strings for Localizable.strings.
struct RelocationService: Identifiable {
    let id: String
    let title: String
    let detail: String
    let symbol: String
    let url: URL?
    /// Apple Maps search for the nearest office of this kind, if the service has physical locations.
    let mapQuery: String?
}

struct RelocationServiceCategory: Identifiable {
    let id: String
    let title: String
    let detail: String
    let symbol: String
    let tint: Color
    let services: [RelocationService]
}

private func service(_ id: String, _ title: String, _ detail: String, _ symbol: String,
                     url: String? = nil, map: String? = nil) -> RelocationService {
    RelocationService(id: id, title: title, detail: detail, symbol: symbol, url: url.flatMap(URL.init(string:)), mapQuery: map)
}

private enum Section {
    static func documents(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "documents", title: "Документы и статус", detail: "Визы, вид на жительство, продление", symbol: "doc.text.fill", tint: .indigo, services: s)
    }
    static func work(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "work", title: "Работа и налоги", detail: "Право на работу, налоговый номер, вакансии", symbol: "briefcase.fill", tint: Color(red: 0.13, green: 0.47, blue: 0.86), services: s)
    }
    static func money(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "money", title: "Банк и деньги", detail: "Счёт, карта, переводы, кредитная история", symbol: "creditcard.fill", tint: .emerald, services: s)
    }
    static func housing(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "housing", title: "Жильё", detail: "Аренда, права арендатора, соцжильё", symbol: "house.fill", tint: Color(red: 0.95, green: 0.55, blue: 0.13), services: s)
    }
    static func health(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "health", title: "Здоровье и страховка", detail: "Врач, страховка, аптеки, психологическая помощь", symbol: "cross.case.fill", tint: Color(red: 0.86, green: 0.25, blue: 0.36), services: s)
    }
    static func phone(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "phone", title: "Связь и интернет", detail: "SIM-карта, мобильные операторы, Wi-Fi", symbol: "simcard.fill", tint: Color(red: 0.20, green: 0.60, blue: 0.86), services: s)
    }
    static func transport(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "transport", title: "Транспорт и права", detail: "Проездной, поезда, водительское удостоверение", symbol: "tram.fill", tint: Color(red: 0.08, green: 0.56, blue: 0.50), services: s)
    }
    static func education(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "education", title: "Дети и учёба", detail: "Школа, сад, университеты, признание дипломов", symbol: "graduationcap.fill", tint: Color(red: 0.62, green: 0.38, blue: 0.85), services: s)
    }
    static func language(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "language", title: "Язык и интеграция", detail: "Курсы языка, экзамены, библиотеки", symbol: "character.bubble.fill", tint: Color(red: 0.45, green: 0.30, blue: 0.85), services: s)
    }
    static func legal(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "legal", title: "Юридическая помощь", detail: "Бесплатные консультации, проверка юристов", symbol: "building.columns.fill", tint: Color(red: 0.35, green: 0.40, blue: 0.55), services: s)
    }
    static func emergency(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "emergency", title: "Экстренные службы", detail: "Номера экстренных служб, полиция, консульства", symbol: "phone.fill", tint: .red, services: s)
    }
    static func daily(_ s: [RelocationService]) -> RelocationServiceCategory {
        .init(id: "daily", title: "Быт и город", detail: "Почта, городские службы, библиотеки", symbol: "building.2.fill", tint: Color(red: 0.55, green: 0.45, blue: 0.30), services: s)
    }
}

// MARK: - Catalog

enum RelocationCatalog {
    static func categories(for city: MapCity) -> [RelocationServiceCategory] {
        switch city {
        case .newYork: return unitedStates
        case .london: return unitedKingdom
        case .paris: return france
        case .istanbul: return turkey
        case .dubai: return unitedArabEmirates
        case .almaty, .astana: return kazakhstan(city)
        }
    }

    static func serviceCount(for city: MapCity) -> Int { categories(for: city).reduce(0) { $0 + $1.services.count } }

    // MARK: United States · New York

    static let unitedStates: [RelocationServiceCategory] = [
        Section.documents([
            service("us.uscis", "USCIS", "Формы, статусы, грин-карта и гражданство — официальный сайт иммиграционной службы США.", "person.text.rectangle.fill", url: "https://www.uscis.gov"),
            service("us.myuscis", "myUSCIS", "Личный кабинет USCIS: онлайн-подача форм, уведомления по делу и оплата сборов.", "person.crop.rectangle.fill", url: "https://my.uscis.gov"),
            service("us.case", "USCIS · Case Status", "Проверка статуса заявления по номеру квитанции.", "magnifyingglass", url: "https://egov.uscis.gov/"),
            service("us.fees", "USCIS · Fee Schedule", "Актуальные сборы за иммиграционные формы — сверяйтесь перед каждой подачей.", "dollarsign.circle.fill", url: "https://www.uscis.gov/g-1055"),
            service("us.uscis.contact", "USCIS Contact Center", "Вопросы по делу, запись в офис USCIS (InfoPass) и помощь с онлайн-аккаунтом.", "phone.bubble.fill", url: "https://www.uscis.gov/contactcenter"),
            service("us.i94", "CBP · I-94", "Запись о въезде и разрешённый срок пребывания (Admit Until).", "airplane.arrival", url: "https://i94.cbp.dhs.gov/home"),
            service("us.visa", "Travel.State.Gov · Visas", "Типы виз, запись на собеседование и требования консульств.", "doc.text.magnifyingglass", url: "https://travel.state.gov/content/travel/en/us-visas.html"),
            service("us.address", "USCIS · Change of Address", "Сообщить о новом адресе в течение 10 дней — обязательно для большинства иностранцев.", "envelope.fill", url: "https://www.uscis.gov/addresschange"),
            service("us.idnyc", "IDNYC", "Бесплатное городское удостоверение личности для жителей Нью-Йорка от 10 лет, независимо от иммиграционного статуса.", "person.crop.rectangle.fill", url: "https://www.nyc.gov/site/idnyc/index.page", map: "IDNYC enrollment center"),
            service("us.nondriverid", "NY DMV · Non-Driver ID", "Удостоверение личности штата Нью-Йорк для тех, у кого нет водительских прав.", "person.text.rectangle.fill", url: "https://dmv.ny.gov/id-cards/get-non-driver-id-card", map: "DMV office"),
            service("us.scams", "USCIS · Avoid Scams", "Как распознать мошенников и фальшивых «нотариусов».", "exclamationmark.shield.fill", url: "https://www.uscis.gov/avoid-scams"),
        ]),
        Section.work([
            service("us.ssn", "Social Security Number", "Номер социального страхования для работы и налогов. Выдаётся в офисе SSA.", "number", url: "https://www.ssa.gov/number-card", map: "Social Security office"),
            service("us.ead", "USCIS · Work Permit (EAD)", "Разрешение на работу для статусов, которым оно требуется (форма I-765).", "briefcase.fill", url: "https://www.uscis.gov/i-765"),
            service("us.itin", "IRS · ITIN", "Налоговый номер для тех, кто не может получить SSN.", "doc.badge.gearshape.fill", url: "https://www.irs.gov/individuals/individual-taxpayer-identification-number"),
            service("us.irs", "IRS · International Taxpayers", "Налоговые обязанности иностранцев, резидентство для налогов.", "percent", url: "https://www.irs.gov/individuals/international-taxpayers"),
            service("us.vita", "IRS · Free Tax Help (VITA)", "Бесплатная помощь с налоговой декларацией для людей с невысоким доходом.", "doc.text.fill", url: "https://www.irs.gov/individuals/free-tax-return-preparation-for-qualifying-taxpayers", map: "VITA free tax preparation"),
            service("us.nyctax", "NYC Free Tax Prep", "Бесплатная подготовка налоговой декларации от города Нью-Йорка.", "doc.badge.gearshape.fill", url: "https://www.nyc.gov/site/dca/consumers/file-your-taxes.page"),
            service("us.everify", "E-Verify", "Как работодатель проверяет ваше право на работу и что делать при несовпадении.", "checkmark.seal.fill", url: "https://www.e-verify.gov"),
            service("us.dol", "NY Department of Labor", "Вакансии, пособие по безработице и защита прав работников штата Нью-Йорк.", "person.2.fill", url: "https://dol.ny.gov"),
            service("us.minwage", "NY · Minimum Wage", "Действующая минимальная оплата труда в Нью-Йорке и штате.", "dollarsign.circle.fill", url: "https://dol.ny.gov/minimum-wage-0"),
            service("us.wageclaim", "NY DOL · Unpaid Wages", "Жалоба на невыплату зарплаты или сверхурочных — право на неё не зависит от статуса.", "hand.raised.fill", url: "https://dol.ny.gov/unpaidwithheld-wages-and-wage-supplements"),
            service("us.workersrights", "NYC · Workers' Rights", "Оплачиваемый больничный, справедливый график и защита работников доставки.", "checkmark.shield.fill", url: "https://www.nyc.gov/site/dca/workers/worker-rights.page"),
            service("us.osha", "OSHA · Workers", "Безопасность на работе и жалобы на опасные условия.", "exclamationmark.triangle.fill", url: "https://www.osha.gov/workers"),
            service("us.workforce1", "Workforce1", "Бесплатные городские центры трудоустройства: вакансии и обучение.", "person.badge.plus", url: "https://www.nyc.gov/site/sbs/careers/wf1-career-centers.page", map: "Workforce1 Career Center"),
        ]),
        Section.money([
            service("us.cfpb.bank", "CFPB · Bank Accounts", "Как открыть счёт, какие документы нужны и как избежать комиссий.", "creditcard.fill", url: "https://www.consumerfinance.gov/consumer-tools/bank-accounts/", map: "bank"),
            service("us.bankon", "Bank On", "Список недорогих банковских счетов без комиссии за овердрафт.", "checkmark.seal.fill", url: "https://joinbankon.org/accounts/"),
            service("us.cfpb.transfer", "CFPB · Money Transfers", "Ваши права при денежных переводах за границу.", "arrow.left.arrow.right", url: "https://www.consumerfinance.gov/consumer-tools/money-transfers/"),
            service("us.credit", "AnnualCreditReport.com", "Бесплатный кредитный отчёт — важен для аренды и кредитов.", "chart.line.uptrend.xyaxis", url: "https://www.annualcreditreport.com"),
            service("us.cfpb.credit", "CFPB · Credit Reports and Scores", "Как устроена кредитная история и как её построить с нуля.", "chart.bar.doc.horizontal", url: "https://www.consumerfinance.gov/consumer-tools/credit-reports-and-scores/"),
            service("us.dcwp", "NYC Consumer and Worker Protection", "Жалобы на нечестный бизнес и защита прав потребителей в Нью-Йорке.", "hand.raised.fill", url: "https://www.nyc.gov/site/dca/index.page"),
            service("us.fec", "NYC Financial Empowerment Centers", "Бесплатные индивидуальные консультации по долгам, бюджету и кредиту.", "person.2.fill", url: "https://www.nyc.gov/site/dca/consumers/get-free-financial-counseling.page"),
            service("us.accesshra", "ACCESS HRA", "Онлайн-заявка на SNAP (продуктовая помощь), Cash Assistance и другие пособия. Право зависит от статуса.", "basket.fill", url: "https://a069-access.nyc.gov/accesshra/", map: "HRA Job Center"),
            service("us.wic", "WIC", "Питание для беременных, кормящих и детей до 5 лет; иммиграционный статус не проверяется.", "figure.and.child.holdinghands", url: "https://www.health.ny.gov/prevention/nutrition/wic/", map: "WIC office"),
            service("us.cfpb.complaint", "CFPB · Submit a Complaint", "Жалоба на банк, перевод денег или коллекторов.", "megaphone.fill", url: "https://www.consumerfinance.gov/complaint/"),
            service("us.ftc", "FTC · Report Fraud", "Сообщить о мошенничестве и узнать о популярных схемах.", "exclamationmark.shield.fill", url: "https://reportfraud.ftc.gov"),
        ]),
        Section.housing([
            service("us.housingconnect", "NYC Housing Connect", "Лотереи доступного жилья в Нью-Йорке.", "house.fill", url: "https://housingconnect.nyc.gov"),
            service("us.nycha", "NYCHA", "Муниципальное жильё Нью-Йорка: заявка и очередь.", "building.fill", url: "https://www.nyc.gov/site/nycha/index.page"),
            service("us.hpd", "NYC HPD · Tenants", "Права арендаторов, ремонт, отопление и жалобы на арендодателя.", "key.fill", url: "https://www.nyc.gov/site/hpd/index.page"),
            service("us.tenants", "NYC Tenant Protection", "Городская помощь арендаторам: права, угроза выселения, юристы.", "lock.shield.fill", url: "https://www.nyc.gov/content/tenantprotection/pages/home"),
            service("us.righttocounsel", "Right to Counsel", "Бесплатный адвокат для арендаторов при выселении в жилищном суде.", "scale.3d", url: "https://www.nyc.gov/site/hra/help/legal-services-for-tenants.page"),
            service("us.homebase", "Homebase", "Бесплатная помощь семьям, которые рискуют потерять жильё.", "house.fill", url: "https://www.nyc.gov/site/dhs/prevention/homebase.page", map: "Homebase"),
            service("us.hcr", "NYS HCR · Rent Administration", "Проверить, регулируется ли аренда квартиры, и запросить историю платы.", "doc.text.magnifyingglass", url: "https://hcr.ny.gov/rent-administration"),
            service("us.rgb", "NYC Rent Guidelines Board", "Правила повышения аренды для квартир с регулируемой арендой.", "chart.bar.doc.horizontal", url: "https://rentguidelinesboard.cityofnewyork.us"),
            service("us.metcouncil", "Met Council on Housing", "Некоммерческая горячая линия для арендаторов: права и споры с арендодателем.", "phone.bubble.fill", url: "https://www.metcouncilonhousing.org"),
            service("us.hud", "HUD · Fair Housing", "Защита от дискриминации при аренде и покупке жилья.", "scale.3d", url: "https://www.hud.gov/fairhousing"),
            service("us.streeteasy", "StreetEasy", "Популярный сайт поиска квартир в Нью-Йорке.", "magnifyingglass", url: "https://streeteasy.com", map: "real estate agency"),
        ]),
        Section.health([
            service("us.nyccare", "NYC Care", "Доступная медпомощь в городских клиниках для тех, кто не может получить страховку, независимо от статуса.", "heart.fill", url: "https://www.nyccare.nyc"),
            service("us.hhc", "NYC Health + Hospitals", "Городские больницы и клиники; помощь оказывают независимо от статуса и платёжеспособности.", "building.fill", url: "https://www.nychealthandhospitals.org", map: "NYC Health + Hospitals"),
            service("us.nystateofhealth", "NY State of Health", "Официальный рынок страховок штата: Medicaid, Essential Plan и частные планы. Право зависит от статуса и дохода — правила менялись, проверяйте на сайте.", "cross.case.fill", url: "https://nystateofhealth.ny.gov"),
            service("us.medicaid", "NY Medicaid", "Бесплатная госстраховка для людей с низким доходом; экстренная помощь покрывается и без статуса.", "plus.circle.fill", url: "https://www.health.ny.gov/health_care/medicaid/"),
            service("us.healthcare", "HealthCare.gov", "Федеральный рынок медицинских страховок.", "heart.text.square.fill", url: "https://www.healthcare.gov"),
            service("us.hrsa", "Find a Health Center", "Общественные медцентры с оплатой по доходу.", "stethoscope", url: "https://findahealthcenter.hrsa.gov", map: "community health center"),
            service("us.zocdoc", "Zocdoc", "Запись к врачам онлайн с фильтром по страховке и языку.", "calendar.badge.clock", url: "https://www.zocdoc.com"),
            service("us.goodrx", "GoodRx", "Сравнение цен на лекарства в аптеках и скидочные купоны.", "pills.fill", url: "https://www.goodrx.com"),
            service("us.988", "988 Lifeline", "Круглосуточная психологическая помощь: позвоните или напишите 988.", "phone.bubble.fill", url: "https://988lifeline.org"),
            service("us.urgentcare", "Urgent Care рядом", "Клиники неотложной помощи без записи — дешевле, чем отделение скорой.", "staroflife.fill", map: "urgent care"),
            service("us.pharmacy", "Аптеки рядом", "Ближайшие аптеки на карте.", "pills.fill", map: "pharmacy"),
        ]),
        Section.phone([
            service("us.lifeline", "FCC · Lifeline", "Скидка на связь и интернет для семей с низким доходом.", "phone.fill", url: "https://www.fcc.gov/lifeline-consumers"),
            service("us.linknyc", "LinkNYC", "Бесплатный Wi-Fi и звонки по США с уличных терминалов.", "wifi", url: "https://www.link.nyc"),
            service("us.broadbandmap", "FCC · National Broadband Map", "Какие провайдеры интернета доступны по вашему адресу.", "map.fill", url: "https://broadbandmap.fcc.gov"),
            service("us.fcc.complaint", "FCC · Consumer Complaints", "Жалобы на операторов связи, роботизированные звонки и мошенничество.", "megaphone.fill", url: "https://consumercomplaints.fcc.gov"),
            service("us.tmobile", "T-Mobile", "Крупный мобильный оператор: предоплаченные и контрактные тарифы.", "simcard.fill", url: "https://www.t-mobile.com", map: "T-Mobile store"),
            service("us.verizon", "Verizon", "Крупный мобильный оператор: предоплаченные и контрактные тарифы.", "simcard.fill", url: "https://www.verizon.com", map: "Verizon store"),
            service("us.att", "AT&T", "Крупный мобильный оператор: предоплаченные и контрактные тарифы.", "simcard.fill", url: "https://www.att.com", map: "AT&T store"),
            service("us.sim", "Салоны связи", "Ближайшие салоны мобильных операторов.", "simcard.fill", map: "mobile phone store"),
        ]),
        Section.transport([
            service("us.mta", "MTA", "Метро, автобусы и пригородные поезда Нью-Йорка.", "tram.fill", url: "https://www.mta.info"),
            service("us.omny", "OMNY", "Бесконтактная оплата проезда картой или телефоном.", "wave.3.right", url: "https://omny.info"),
            service("us.fairfares", "Fair Fares NYC", "Скидка 50% на метро и автобусы для жителей с низким доходом.", "tag.fill", url: "https://www.nyc.gov/site/fairfares/index.page"),
            service("us.reducedfare", "MTA · Reduced Fare", "Половина стоимости проезда для людей от 65 лет и с инвалидностью.", "person.2.fill", url: "https://www.mta.info/fares/reduced-fare"),
            service("us.dmv", "NY DMV · Driver License", "Иностранные права не обмениваются: нужны письменный тест, 5-часовой курс и экзамен по вождению.", "car.fill", url: "https://dmv.ny.gov/driver-license/resources-for-non-us-citizens", map: "DMV office"),
            service("us.citibike", "Citi Bike", "Городской прокат велосипедов.", "bicycle", url: "https://citibikenyc.com"),
            service("us.ferry", "NYC Ferry", "Городские паромы между районами по цене поездки в метро.", "ferry.fill", url: "https://www.ferry.nyc"),
            service("us.amtrak", "Amtrak", "Междугородние поезда по США.", "train.side.front.car", url: "https://www.amtrak.com"),
            service("us.airtrain", "Port Authority · Airports", "Как добраться до аэропортов JFK, LaGuardia и Newark.", "airplane", url: "https://www.panynj.gov/airports/en/index.html"),
        ]),
        Section.education([
            service("us.schools", "NYC Public Schools · Enrollment", "Запись ребёнка в государственную школу. Право на учёбу не зависит от статуса.", "book.closed.fill", url: "https://www.schools.nyc.gov/enrollment", map: "Family Welcome Center"),
            service("us.myschools", "MySchools · 3-K и Pre-K", "Бесплатные городские программы для детей 3–4 лет.", "figure.and.child.holdinghands", url: "https://www.myschools.nyc"),
            service("us.mll", "NYC Schools · Multilingual Learners", "Программы для детей, которые изучают английский, и помощь родителям.", "character.bubble.fill", url: "https://www.schools.nyc.gov/learning/multilingual-learners"),
            service("us.childcare", "NYC ACS · Child Care", "Помощь с оплатой детского сада и присмотра за детьми.", "figure.and.child.holdinghands", url: "https://www.nyc.gov/site/acs/early-care/childcare.page"),
            service("us.cuny", "CUNY", "Городской университет Нью-Йорка: колледжи и программы для взрослых.", "graduationcap.fill", url: "https://www.cuny.edu"),
            service("us.hse", "NYSED · High School Equivalency", "Аттестат о среднем образовании для взрослых (экзамен HSE).", "doc.badge.ellipsis", url: "https://www.acces.nysed.gov/hse/high-school-equivalency-hse"),
            service("us.dream", "NYS DREAM Act", "Госпомощь на учёбу в колледже, в том числе для студентов без документов.", "graduationcap.fill", url: "https://hesc.ny.gov/applying-aid/nys-dream-act"),
            service("us.studentaid", "Federal Student Aid", "Федеральные гранты и кредиты на учёбу — для граждан и части категорий иммигрантов.", "dollarsign.circle.fill", url: "https://studentaid.gov"),
            service("us.naces", "NACES", "Организации, которые оценивают иностранные дипломы для работы и учёбы.", "doc.badge.ellipsis", url: "https://www.naces.org"),
            service("us.wes", "WES", "Оценка иностранного диплома для работодателей и вузов США.", "checkmark.seal.fill", url: "https://www.wes.org"),
        ]),
        Section.language([
            service("us.nypl.esol", "NYPL · English Classes", "Бесплатные курсы английского в библиотеках Нью-Йорка.", "character.book.closed.fill", url: "https://www.nypl.org/events/classes/english", map: "public library"),
            service("us.bpl", "Brooklyn Public Library · English", "Бесплатные занятия английским и разговорные клубы в Бруклине.", "bubble.left.and.bubble.right.fill", url: "https://www.bklynlibrary.org/learn/english"),
            service("us.qpl", "Queens Public Library · New Americans", "Курсы английского и программы для иммигрантов в Куинсе.", "person.2.fill", url: "https://www.queenslibrary.org/programs-activities/new-americans-program"),
            service("us.wespeak", "We Speak NYC", "Бесплатные городские уроки английского и видеокурс.", "bubble.left.and.bubble.right.fill", url: "https://wespeaknyc.cityofnewyork.us"),
            service("us.usalearns", "USA Learns", "Бесплатный онлайн-курс английского для взрослых.", "play.rectangle.fill", url: "https://www.usalearns.org"),
            service("us.citizenship", "USCIS · Citizenship Resource Center", "Подготовка к тесту на гражданство.", "flag.fill", url: "https://www.uscis.gov/citizenship"),
            service("us.moia", "NYC Mayor's Office of Immigrant Affairs", "Городские программы для иммигрантов: язык, услуги, помощь.", "person.2.fill", url: "https://www.nyc.gov/site/immigrants/index.page"),
        ]),
        Section.legal([
            service("us.moia.legal", "MOIA · Immigration Legal Support", "Бесплатная иммиграционная юридическая помощь в Нью-Йорке.", "phone.fill", url: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page"),
            service("us.citizenshipnow", "CUNY Citizenship Now!", "Бесплатные консультации по гражданству и иммиграционным вопросам.", "flag.fill", url: "https://www.cuny.edu/about/administration/offices/communications-marketing/citizenship-now/"),
            service("us.ona", "NY Office for New Americans", "Горячая линия штата для иммигрантов на многих языках.", "phone.bubble.fill", url: "https://dos.ny.gov/office-new-americans"),
            service("us.legalaid", "The Legal Aid Society", "Бесплатная юридическая помощь в жилищных, иммиграционных и уголовных делах.", "scale.3d", url: "https://legalaidnyc.org"),
            service("us.nylag", "NYLAG", "Бесплатная гражданская юридическая помощь жителям Нью-Йорка.", "building.columns.fill", url: "https://nylag.org"),
            service("us.nyic", "New York Immigration Coalition", "Объединение иммигрантских организаций: права, ресурсы, помощь.", "person.2.fill", url: "https://www.nyic.org"),
            service("us.eoir", "EOIR · Accredited Representatives", "Официальный список организаций, которым разрешено представлять иммигрантов.", "checkmark.shield.fill", url: "https://www.justice.gov/eoir/recognized-organizations-and-accredited-representatives-roster-state-and-city"),
            service("us.ian", "Immigration Advocates Network", "Каталог бесплатных и недорогих некоммерческих юристов.", "list.bullet.rectangle.fill", url: "https://www.immigrationadvocates.org/legaldirectory/"),
            service("us.cchr", "NYC Commission on Human Rights", "Жалобы на дискриминацию на работе, в жилье и сервисе, в том числе по происхождению и статусу.", "hand.raised.fill", url: "https://www.nyc.gov/site/cchr/index.page"),
            service("us.lawhelp", "LawHelpNY", "Бесплатная юридическая информация по жилью, работе и семье.", "doc.text.fill", url: "https://www.lawhelpny.org"),
        ]),
        Section.emergency([
            service("us.911", "911", "Полиция, пожарные, скорая помощь — звонок бесплатный.", "phone.fill", url: "tel:911"),
            service("us.311", "NYC 311", "Городская справочная: неэкстренные вопросы, жалобы, услуги.", "building.2.fill", url: "https://portal.311.nyc.gov"),
            service("us.poison", "Poison Control", "Отравления: круглосуточно и бесплатно, 1-800-222-1222, есть переводчик.", "staroflife.fill", url: "tel:18002221222"),
            service("us.safehorizon", "Safe Horizon", "Горячая линия для пострадавших от домашнего насилия: 1-800-621-4673.", "heart.fill", url: "https://www.safehorizon.org"),
            service("us.notifynyc", "Notify NYC", "Официальные городские оповещения о ЧС, погоде и транспорте.", "megaphone.fill", url: "https://a858-nycnotify.nyc.gov/"),
            service("us.em", "NYC Emergency Management", "Предупреждения о погоде и чрезвычайных ситуациях.", "exclamationmark.triangle.fill", url: "https://www.nyc.gov/site/em/index.page"),
            service("us.precinct", "NYPD · Find Your Precinct", "Ближайший полицейский участок и его контакты.", "shield.fill", url: "https://www.nyc.gov/site/nypd/bureaus/patrol/find-your-precinct.page", map: "police precinct"),
            service("us.er", "Отделения неотложной помощи", "Ближайшие emergency room на карте.", "cross.case.fill", map: "emergency room"),
            service("us.consulates", "Консульства и посольства", "Консульство вашей страны на карте.", "flag.fill", map: "consulate"),
        ]),
        Section.daily([
            service("us.usps", "USPS · Change of Address", "Переадресация почты при переезде.", "envelope.fill", url: "https://moversguide.usps.com", map: "post office"),
            service("us.informed", "USPS · Informed Delivery", "Бесплатные сканы писем, которые придут вам сегодня.", "envelope.fill", url: "https://informeddelivery.usps.com"),
            service("us.librarycard", "NYPL · Library Card", "Бесплатная библиотечная карта: книги, интернет, курсы.", "books.vertical.fill", url: "https://www.nypl.org/library-card"),
            service("us.culturepass", "Culture Pass", "Бесплатные билеты в музеи Нью-Йорка по библиотечной карте.", "ticket.fill", url: "https://www.culturepass.nyc"),
            service("us.coned", "Con Edison", "Электричество и газ: подключение при въезде в квартиру.", "bolt.fill", url: "https://www.coned.com"),
            service("us.nationalgrid", "National Grid", "Газ в Бруклине, Куинсе и на Статен-Айленде.", "flame.fill", url: "https://www.nationalgridus.com"),
            service("us.dsny", "DSNY · Trash and Recycling", "Дни вывоза мусора и правила сортировки по адресу.", "trash.fill", url: "https://www.nyc.gov/site/dsny/index.page"),
            service("us.parks", "NYC Parks", "Парки, бассейны и недорогие спортивные центры.", "leaf.fill", url: "https://www.nycgovparks.org"),
            service("us.foodbank", "Food Bank For New York City", "Бесплатные продукты и горячее питание — найти пункт рядом.", "basket.fill", url: "https://www.foodbanknyc.org", map: "food pantry"),
            service("us.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "supermarket"),
        ]),
    ]

    // MARK: United Kingdom · London

    static let unitedKingdom: [RelocationServiceCategory] = [
        Section.documents([
            service("uk.visas", "GOV.UK · Visas and immigration", "Все визы, продления и ВНЖ Великобритании.", "doc.text.magnifyingglass", url: "https://www.gov.uk/browse/visas-immigration"),
            service("uk.checkvisa", "GOV.UK · Check if you need a visa", "Нужна ли виза по вашему гражданству и цели.", "questionmark.circle.fill", url: "https://www.gov.uk/check-uk-visa"),
            service("uk.eta", "UK ETA", "Электронное разрешение на въезд для граждан безвизовых стран.", "airplane.arrival", url: "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta"),
            service("uk.evisa", "UKVI · eVisa", "Электронное подтверждение статуса: карты BRP больше не служат доказательством — нужен аккаунт UKVI.", "person.text.rectangle.fill", url: "https://www.gov.uk/evisa"),
            service("uk.prove", "View and prove your status", "Получить share code для работодателя или арендодателя.", "qrcode", url: "https://www.gov.uk/view-prove-immigration-status"),
            service("uk.update", "Update your UKVI account", "Сообщить о новом паспорте, адресе или контактах.", "pencil.circle.fill", url: "https://www.gov.uk/update-uk-visas-immigration-account-details"),
            service("uk.ukvicontact", "UKVI Contact Centre", "Вопросы о заявлении, eVisa и статусе, если вы в Великобритании.", "phone.bubble.fill", url: "https://www.gov.uk/contact-ukvi-inside-outside-uk"),
            service("uk.fees", "Visa fees", "Официальная таблица сборов за визы и продления.", "sterlingsign.circle.fill", url: "https://www.gov.uk/government/publications/visa-regulations-revised-table"),
            service("uk.ilr", "Indefinite leave to remain", "Бессрочный ВНЖ: требования меняются — проверяйте актуальные правила на GOV.UK.", "checkmark.seal.fill", url: "https://www.gov.uk/indefinite-leave-to-remain"),
            service("uk.lifeintheuk", "Life in the UK Test", "Тест для ILR и гражданства.", "flag.fill", url: "https://www.gov.uk/life-in-the-uk-test"),
            service("uk.citizenship", "Become a British citizen", "Пути к британскому гражданству и подача заявления.", "flag.fill", url: "https://www.gov.uk/becoming-a-british-citizen"),
        ]),
        Section.work([
            service("uk.ni", "National Insurance number", "Номер социального страхования для работы и налогов.", "number", url: "https://www.gov.uk/apply-national-insurance-number"),
            service("uk.righttowork", "Prove your right to work", "Как подтвердить работодателю право на работу.", "checkmark.seal.fill", url: "https://www.gov.uk/prove-right-to-work"),
            service("uk.findajob", "Find a job (DWP)", "Государственный сайт вакансий.", "briefcase.fill", url: "https://findajob.dwp.gov.uk", map: "Jobcentre Plus"),
            service("uk.minwage", "National Minimum Wage", "Минимальная оплата труда по возрасту.", "sterlingsign.circle.fill", url: "https://www.gov.uk/national-minimum-wage-rates"),
            service("uk.holiday", "Holiday entitlement", "Право на оплачиваемый отпуск и калькулятор дней.", "calendar.badge.checkmark", url: "https://www.gov.uk/holiday-entitlement-rights"),
            service("uk.tax", "HMRC · Income Tax", "Налоговые ставки, налоговый код и вычеты.", "percent", url: "https://www.gov.uk/income-tax"),
            service("uk.pta", "HMRC · Personal tax account", "Личный налоговый кабинет и приложение HMRC.", "person.crop.rectangle.fill", url: "https://www.gov.uk/personal-tax-account"),
            service("uk.selfassessment", "Self Assessment", "Налоговая декларация для самозанятых и при дополнительных доходах.", "doc.text.fill", url: "https://www.gov.uk/self-assessment-tax-returns"),
            service("uk.acas", "Acas", "Бесплатные консультации о трудовых правах.", "person.2.fill", url: "https://www.acas.org.uk"),
            service("uk.gla", "GLAA", "Жалобы на эксплуатацию работников и принудительный труд.", "exclamationmark.shield.fill", url: "https://www.gla.gov.uk"),
        ]),
        Section.money([
            service("uk.banking", "MoneyHelper · Banking", "Как выбрать и открыть банковский счёт.", "creditcard.fill", url: "https://www.moneyhelper.org.uk/en/everyday-money/banking", map: "bank"),
            service("uk.moneyhelper", "MoneyHelper", "Бесплатные советы по долгам, бюджету и пенсиям.", "sterlingsign.circle.fill", url: "https://www.moneyhelper.org.uk"),
            service("uk.fca", "FCA Register", "Проверить, что банк или финансовая компания легальны.", "checkmark.shield.fill", url: "https://register.fca.org.uk"),
            service("uk.fos", "Financial Ombudsman Service", "Бесплатные жалобы на банки, страховщиков и сервисы переводов.", "scale.3d", url: "https://www.financial-ombudsman.org.uk"),
            service("uk.stepchange", "StepChange", "Бесплатная благотворительная помощь с долгами.", "hand.raised.fill", url: "https://www.stepchange.org"),
            service("uk.benefitscalc", "Benefits calculators", "Узнать, на какие пособия вы можете иметь право.", "list.bullet.rectangle.fill", url: "https://www.gov.uk/benefits-calculators"),
            service("uk.uc", "Universal Credit", "Пособие при низком доходе. Недоступно при визе с условием «no recourse to public funds».", "banknote.fill", url: "https://www.gov.uk/universal-credit", map: "Jobcentre Plus"),
            service("uk.childbenefit", "Child Benefit", "Пособие на детей; при условии «no recourse to public funds» обычно недоступно.", "figure.and.child.holdinghands", url: "https://www.gov.uk/child-benefit"),
            service("uk.nrpf", "Public funds (NRPF)", "Какие пособия считаются public funds и почему важно не получать их без права.", "info.circle.fill", url: "https://www.gov.uk/government/publications/public-funds--2/public-funds"),
        ]),
        Section.housing([
            service("uk.renting", "GOV.UK · Private renting", "Права и обязанности арендаторов в Англии.", "key.fill", url: "https://www.gov.uk/private-renting"),
            service("uk.righttorent", "Prove your right to rent", "Подтверждение права на аренду для арендодателя.", "doc.badge.ellipsis", url: "https://www.gov.uk/prove-right-to-rent"),
            service("uk.deposit", "Tenancy deposit protection", "Депозит должен храниться в государственной схеме защиты.", "lock.shield.fill", url: "https://www.gov.uk/tenancy-deposit-protection"),
            service("uk.dps", "Deposit Protection Service", "Одна из трёх госсхем защиты депозита: проверьте, где лежат ваши деньги.", "lock.shield.fill", url: "https://www.depositprotection.com"),
            service("uk.tds", "Tenancy Deposit Scheme", "Госсхема защиты депозита и бесплатное решение споров при выезде.", "lock.shield.fill", url: "https://www.tenancydepositscheme.com"),
            service("uk.mydeposits", "mydeposits", "Госсхема защиты депозита: проверка и споры.", "lock.shield.fill", url: "https://www.mydeposits.co.uk"),
            service("uk.councilhousing", "Apply for council housing", "Заявка на муниципальное жильё через местный совет.", "building.2.fill", url: "https://www.gov.uk/apply-for-council-housing"),
            service("uk.counciltax", "Council Tax", "Местный налог на жильё, льготы и скидки.", "building.2.fill", url: "https://www.gov.uk/council-tax"),
            service("uk.shelter", "Shelter", "Бесплатная помощь по жилью и выселению.", "house.fill", url: "https://england.shelter.org.uk"),
            service("uk.rightmove", "Rightmove", "Крупнейший сайт поиска жилья в Великобритании.", "magnifyingglass", url: "https://www.rightmove.co.uk", map: "letting agent"),
            service("uk.zoopla", "Zoopla", "Поиск квартир и домов в аренду.", "magnifyingglass", url: "https://www.zoopla.co.uk"),
            service("uk.spareroom", "SpareRoom", "Аренда комнат и поиск соседей.", "key.fill", url: "https://www.spareroom.co.uk"),
        ]),
        Section.health([
            service("uk.gp", "NHS · Register with a GP", "Регистрация у семейного врача — бесплатно, документы о статусе не обязательны.", "stethoscope", url: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/", map: "GP surgery"),
            service("uk.nhsapp", "NHS App", "Запись к GP, повторные рецепты и медкарта в телефоне.", "iphone", url: "https://www.nhs.uk/nhs-app/"),
            service("uk.111", "NHS 111", "Срочная медицинская помощь, если это не экстренный случай.", "phone.bubble.fill", url: "https://111.nhs.uk"),
            service("uk.ihs", "Immigration Health Surcharge", "Медицинский сбор при подаче на визу и доступ к NHS.", "cross.case.fill", url: "https://www.gov.uk/healthcare-immigration-application"),
            service("uk.pharmacy", "NHS · Find a pharmacy", "Ближайшие аптеки и их часы работы.", "pills.fill", url: "https://www.nhs.uk/service-search/pharmacy/find-a-pharmacy", map: "pharmacy"),
            service("uk.dentist", "NHS · Find a dentist", "Стоматологи, принимающие пациентов NHS.", "mouth.fill", url: "https://www.nhs.uk/service-search/find-a-dentist"),
            service("uk.lowincome", "NHS Low Income Scheme", "Помощь с оплатой рецептов, стоматолога и очков при низком доходе.", "sterlingsign.circle.fill", url: "https://www.nhsbsa.nhs.uk/nhs-low-income-scheme"),
            service("uk.healthystart", "Healthy Start", "Карта на молоко, фрукты и витамины для беременных и детей до 4 лет при низком доходе.", "basket.fill", url: "https://www.healthystart.nhs.uk"),
            service("uk.mental", "NHS · Mental health", "Психологическая помощь и куда обратиться.", "brain.head.profile", url: "https://www.nhs.uk/mental-health/"),
            service("uk.samaritans", "Samaritans · 116 123", "Круглосуточная бесплатная эмоциональная поддержка.", "heart.fill", url: "https://www.samaritans.org"),
            service("uk.dotw", "Doctors of the World UK", "Помощь мигрантам с регистрацией у GP и доступом к NHS.", "person.2.fill", url: "https://www.doctorsoftheworld.org.uk"),
            service("uk.utc", "Urgent treatment centres", "Неотложная помощь без записи при травмах и несложных случаях.", "staroflife.fill", map: "urgent treatment centre"),
        ]),
        Section.phone([
            service("uk.ofcom", "Ofcom", "Как сменить оператора и права потребителей связи.", "antenna.radiowaves.left.and.right", url: "https://www.ofcom.org.uk"),
            service("uk.ofcomchecker", "Ofcom · Coverage checker", "Качество мобильной связи и скорость интернета по вашему адресу.", "map.fill", url: "https://www.ofcom.org.uk/mobile-coverage-checker"),
            service("uk.socialtariff", "Ofcom · Social tariffs", "Дешёвый интернет и связь для получателей пособий.", "tag.fill", url: "https://www.ofcom.org.uk/phones-and-broadband/saving-money/social-tariffs"),
            service("uk.ee", "EE", "Крупный мобильный оператор: SIM без контракта и контракты.", "simcard.fill", url: "https://ee.co.uk", map: "EE store"),
            service("uk.o2", "O2", "Крупный мобильный оператор: SIM без контракта и контракты.", "simcard.fill", url: "https://www.o2.co.uk", map: "O2 store"),
            service("uk.vodafone", "Vodafone", "Крупный мобильный оператор: SIM без контракта и контракты.", "simcard.fill", url: "https://www.vodafone.co.uk", map: "Vodafone store"),
            service("uk.three", "Three", "Мобильный оператор: SIM без контракта и контракты.", "simcard.fill", url: "https://www.three.co.uk", map: "Three store"),
            service("uk.giffgaff", "giffgaff", "SIM без контракта с бесплатной доставкой по Великобритании.", "simcard.fill", url: "https://www.giffgaff.com"),
            service("uk.sim", "Салоны связи", "Ближайшие салоны мобильных операторов.", "simcard.fill", map: "mobile phone shop"),
        ]),
        Section.transport([
            service("uk.tfl", "TfL · Plan a journey", "Метро, автобусы, Overground и Elizabeth line.", "tram.fill", url: "https://tfl.gov.uk/plan-a-journey/"),
            service("uk.oyster", "Oyster and contactless", "Оплата проезда в Лондоне и лимиты стоимости.", "wave.3.right", url: "https://oyster.tfl.gov.uk"),
            service("uk.tfldiscounts", "TfL · Free and discounted travel", "Бесплатный и льготный проезд для детей, студентов и пожилых.", "tag.fill", url: "https://tfl.gov.uk/fares/free-and-discounted-travel"),
            service("uk.citymapper", "Citymapper", "Удобные маршруты по Лондону с учётом всех видов транспорта.", "map.fill", url: "https://citymapper.com"),
            service("uk.rail", "National Rail", "Поезда по Великобритании, расписание и билеты.", "train.side.front.car", url: "https://www.nationalrail.co.uk"),
            service("uk.railcard", "Railcards", "Скидка 1/3 на поезда для молодёжи, семей, пожилых и других.", "tag.fill", url: "https://www.railcard.co.uk"),
            service("uk.coach", "National Express", "Междугородние автобусы по Великобритании.", "bus.fill", url: "https://www.nationalexpress.com"),
            service("uk.licence", "Exchange a foreign driving licence", "Обмен иностранных прав на британские.", "car.fill", url: "https://www.gov.uk/exchange-foreign-driving-licence"),
            service("uk.driving", "Driving in GB on a non-GB licence", "Сколько можно ездить по своим правам.", "steeringwheel", url: "https://www.gov.uk/driving-nongb-licence"),
            service("uk.provisional", "DVLA · Provisional licence", "Ученические права, чтобы учиться вождению и сдать экзамен в Великобритании.", "car.fill", url: "https://www.gov.uk/apply-first-provisional-driving-licence"),
            service("uk.ulez", "TfL · ULEZ", "Проверьте, нужно ли платить за въезд автомобиля в зону с низкими выбросами.", "leaf.fill", url: "https://tfl.gov.uk/modes/driving/ultra-low-emission-zone"),
            service("uk.cycles", "Santander Cycles", "Городской прокат велосипедов в Лондоне.", "bicycle", url: "https://tfl.gov.uk/modes/cycling/santander-cycles"),
        ]),
        Section.education([
            service("uk.schools", "School admissions", "Как подать заявление в школу через местный совет.", "book.closed.fill", url: "https://www.gov.uk/schools-admissions"),
            service("uk.schoolperf", "Compare school performance", "Результаты и показатели школ рядом с домом.", "chart.bar.doc.horizontal", url: "https://www.compare-school-performance.service.gov.uk"),
            service("uk.ofsted", "Ofsted reports", "Официальные отчёты о качестве школ и детских садов.", "doc.text.magnifyingglass", url: "https://reports.ofsted.gov.uk"),
            service("uk.fsm", "Free school meals", "Бесплатное питание в школе: кто имеет право и как подать заявку.", "fork.knife", url: "https://www.gov.uk/apply-free-school-meals"),
            service("uk.childcare", "Childcare Choices", "Бесплатные часы детского сада и помощь с оплатой.", "figure.and.child.holdinghands", url: "https://www.childcarechoices.gov.uk"),
            service("uk.ucas", "UCAS", "Поступление в университеты Великобритании.", "graduationcap.fill", url: "https://www.ucas.com"),
            service("uk.studentfinance", "Student finance", "Кредиты на обучение и проживание — право зависит от статуса и срока проживания.", "sterlingsign.circle.fill", url: "https://www.gov.uk/student-finance"),
            service("uk.ecctis", "Ecctis", "Признание иностранных дипломов и квалификаций.", "doc.badge.ellipsis", url: "https://www.ecctis.com"),
        ]),
        Section.language([
            service("uk.selt", "Secure English Language Tests", "Одобренные экзамены по английскому для визы.", "character.book.closed.fill", url: "https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt"),
            service("uk.esol", "Курсы английского (ESOL)", "Курсы английского для взрослых рядом с вами.", "bubble.left.and.bubble.right.fill", map: "ESOL English classes"),
            service("uk.bbcle", "BBC Learning English", "Бесплатные уроки, видео и подкасты для изучения английского.", "play.rectangle.fill", url: "https://www.bbc.co.uk/learningenglish"),
            service("uk.learnenglish", "British Council · LearnEnglish", "Бесплатные упражнения по грамматике, лексике и аудированию.", "character.book.closed.fill", url: "https://learnenglish.britishcouncil.org"),
            service("uk.library", "Local library services", "Бесплатные библиотеки: книги, интернет, разговорные клубы.", "books.vertical.fill", url: "https://www.gov.uk/local-library-services", map: "public library"),
        ]),
        Section.legal([
            service("uk.adviser", "Find an immigration adviser", "Иммиграционные советы могут давать только зарегистрированные консультанты и юристы.", "checkmark.shield.fill", url: "https://www.gov.uk/find-an-immigration-adviser"),
            service("uk.iaa", "Immigration Advice Authority", "Регулятор иммиграционных консультантов (бывший OISC): проверка и жалобы.", "checkmark.seal.fill", url: "https://www.gov.uk/government/organisations/immigration-advice-authority"),
            service("uk.sra", "SRA · Solicitors Register", "Проверить, что юрист (solicitor) имеет право практиковать.", "magnifyingglass", url: "https://www.sra.org.uk/consumers/register/"),
            service("uk.cab", "Citizens Advice", "Бесплатные консультации по работе, жилью, долгам и статусу.", "person.2.fill", url: "https://www.citizensadvice.org.uk", map: "Citizens Advice"),
            service("uk.legalaid", "Check if you can get legal aid", "Бесплатная юридическая помощь от государства.", "scale.3d", url: "https://www.gov.uk/check-legal-aid"),
            service("uk.lawcentres", "Law Centres Network", "Некоммерческие юридические центры по всей Англии.", "building.columns.fill", url: "https://www.lawcentres.org.uk"),
            service("uk.jcwi", "JCWI", "Некоммерческая организация: информация о правах мигрантов и юридическая помощь.", "person.2.fill", url: "https://www.jcwi.org.uk"),
            service("uk.refugeecouncil", "Refugee Council", "Поддержка беженцев и просителей убежища.", "hand.raised.fill", url: "https://www.refugeecouncil.org.uk"),
            service("uk.eass", "Equality Advisory Support Service", "Бесплатная помощь при дискриминации.", "scale.3d", url: "https://www.equalityadvisoryservice.com"),
        ]),
        Section.emergency([
            service("uk.999", "999 / 112", "Полиция, пожарные, скорая помощь, береговая охрана.", "phone.fill", url: "tel:999"),
            service("uk.101", "Police · 101", "Неэкстренная связь с полицией и онлайн-заявления.", "shield.lefthalf.filled", url: "https://www.police.uk"),
            service("uk.met", "Metropolitan Police", "Полиция Лондона: заявления и советы по безопасности.", "shield.fill", url: "https://www.met.police.uk"),
            service("uk.gas", "Gas emergency · 0800 111 999", "Запах газа или утечка угарного газа — звоните круглосуточно.", "flame.fill", url: "tel:0800111999"),
            service("uk.105", "105 · Power cut", "Отключение электричества — бесплатный номер.", "bolt.fill", url: "tel:105"),
            service("uk.domesticabuse", "National Domestic Abuse Helpline", "Круглосуточная бесплатная линия: 0808 2000 247.", "heart.fill", url: "https://www.nationaldahelpline.org.uk"),
            service("uk.modernslavery", "Modern Slavery Helpline", "Принудительный труд и эксплуатация: 08000 121 700, анонимно.", "exclamationmark.shield.fill", url: "https://www.modernslaveryhelpline.org"),
            service("uk.crimestoppers", "Crimestoppers", "Анонимно сообщить о преступлении: 0800 555 111.", "megaphone.fill", url: "https://crimestoppers-uk.org"),
            service("uk.alerts", "Emergency Alerts", "Государственные экстренные оповещения на телефон.", "exclamationmark.triangle.fill", url: "https://www.gov.uk/alerts"),
            service("uk.ae", "A&E рядом", "Ближайшие отделения неотложной помощи на карте.", "cross.case.fill", map: "A&E"),
            service("uk.consulates", "Консульства и посольства", "Посольство вашей страны на карте.", "flag.fill", map: "embassy"),
        ]),
        Section.daily([
            service("uk.council", "Find your local council", "Ваш районный совет: мусор, парковка, школы, налоги.", "building.2.fill", url: "https://www.gov.uk/find-local-council"),
            service("uk.redirect", "Royal Mail · Redirection", "Переадресация почты при переезде.", "envelope.fill", url: "https://www.royalmail.com/personal/receiving-mail/redirection", map: "post office"),
            service("uk.postoffice", "Post Office", "Почта, переводы денег, проверка документов и оплата счетов.", "envelope.fill", url: "https://www.postoffice.co.uk", map: "Post Office"),
            service("uk.energy", "Ofgem · Energy advice", "Как выбрать поставщика электричества и газа, жалобы и помощь со счетами.", "bolt.fill", url: "https://www.ofgem.gov.uk/information-consumers/energy-advice-households"),
            service("uk.tvlicence", "TV Licensing", "Лицензия нужна для просмотра ТВ в прямом эфире и BBC iPlayer.", "tv.fill", url: "https://www.tvlicensing.co.uk"),
            service("uk.citizencard", "CitizenCard", "Удостоверение с голограммой PASS для подтверждения возраста — не нужно носить паспорт.", "person.crop.rectangle.fill", url: "https://www.citizencard.com"),
            service("uk.trussell", "Trussell", "Сеть продовольственных банков: бесплатные продукты по направлению.", "basket.fill", url: "https://www.trussell.org.uk", map: "food bank"),
            service("uk.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "supermarket"),
        ]),
    ]

    // MARK: France · Paris

    static let france: [RelocationServiceCategory] = [
        Section.documents([
            service("fr.visas", "France-Visas", "Официальный портал виз во Францию.", "doc.text.magnifyingglass", url: "https://france-visas.gouv.fr"),
            service("fr.anef", "ANEF", "Онлайн-подача на вид на жительство и валидация визы VLS-TS.", "person.text.rectangle.fill", url: "https://administration-etrangers-en-france.interieur.gouv.fr"),
            service("fr.servicepublic", "Service-Public · Étrangers", "Официальные правила для иностранцев: статусы, продление, семья.", "info.circle.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/N110"),
            service("fr.timbres", "Timbres fiscaux", "Электронные гербовые марки для оплаты сборов за ВНЖ и документы.", "eurosign.circle.fill", url: "https://timbres.impots.gouv.fr", map: "bureau de tabac"),
            service("fr.ofii", "OFII", "Республиканский контракт интеграции, медосмотр, курсы французского.", "person.2.fill", url: "https://www.ofii.fr", map: "OFII"),
            service("fr.prefecture", "Préfecture de police de Paris", "Приём иностранцев в Париже, записи и адреса.", "building.columns.fill", url: "https://www.prefecturedepolice.interieur.gouv.fr", map: "préfecture de police"),
            service("fr.naturalisation", "Naturalisation", "Условия и порядок получения французского гражданства.", "flag.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2213"),
            service("fr.ants", "ANTS", "Онлайн-заявления на водительские права и регистрацию автомобиля.", "car.fill", url: "https://ants.gouv.fr"),
        ]),
        Section.work([
            service("fr.francetravail", "France Travail", "Вакансии, регистрация безработных и пособия.", "briefcase.fill", url: "https://www.francetravail.fr", map: "France Travail"),
            service("fr.autorisation", "Autorisation de travail", "Кому из иностранцев нужно разрешение на работу и как его получить.", "checkmark.seal.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728"),
            service("fr.codetravail", "Code du travail numérique", "Трудовые права простым языком.", "doc.text.fill", url: "https://code.travail.gouv.fr"),
            service("fr.smic", "SMIC", "Минимальная зарплата во Франции — актуальная сумма на Service-Public.", "eurosign.circle.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2300"),
            service("fr.apec", "Apec", "Вакансии и карьерные консультации для специалистов и руководителей.", "person.badge.plus", url: "https://www.apec.fr"),
            service("fr.wttj", "Welcome to the Jungle", "Популярный сайт вакансий и описаний компаний.", "magnifyingglass", url: "https://www.welcometothejungle.com/fr"),
            service("fr.impots", "impots.gouv.fr", "Налоговый номер, декларации и личный кабинет.", "percent", url: "https://www.impots.gouv.fr"),
            service("fr.urssaf", "URSSAF · Auto-entrepreneur", "Регистрация микропредприятия и взносы.", "building.2.fill", url: "https://www.autoentrepreneur.urssaf.fr"),
        ]),
        Section.money([
            service("fr.droitcompte", "Banque de France · Droit au compte", "Право на банковский счёт, если банки отказали.", "creditcard.fill", url: "https://particuliers.banque-france.fr", map: "banque"),
            service("fr.banquepostale", "La Banque Postale", "Банк при почте: счёт и сберегательная книжка Livret A в любом отделении.", "building.columns", url: "https://www.labanquepostale.fr", map: "La Banque Postale"),
            service("fr.nickel", "Nickel", "Счёт и карта, которые открывают в табачном киоске за несколько минут.", "creditcard.fill", url: "https://nickel.eu/fr", map: "Nickel point de vente"),
            service("fr.caf", "CAF", "Пособия на жильё, детей и низкий доход.", "eurosign.circle.fill", url: "https://www.caf.fr", map: "CAF"),
            service("fr.mesdroits", "Mes droits sociaux", "Симулятор всех социальных пособий, на которые у вас может быть право.", "list.bullet.rectangle.fill", url: "https://www.mesdroitssociaux.gouv.fr"),
            service("fr.chequeenergie", "Chèque énergie", "Помощь с оплатой энергии при низком доходе — приходит автоматически по налоговой декларации.", "bolt.fill", url: "https://chequeenergie.gouv.fr"),
            service("fr.mesquestions", "Mes questions d'argent", "Финансовая грамотность от Банка Франции: счёт, кредит, бюджет.", "info.circle.fill", url: "https://www.mesquestionsdargent.fr"),
            service("fr.signalconso", "SignalConso", "Жалоба на магазин, банк или сервис.", "megaphone.fill", url: "https://signal.conso.gouv.fr"),
        ]),
        Section.housing([
            service("fr.visale", "Visale", "Бесплатный государственный поручитель для аренды.", "checkmark.shield.fill", url: "https://www.visale.fr"),
            service("fr.apl", "CAF · Aides au logement", "Пособие на оплату аренды (APL) — симулятор и заявка.", "eurosign.circle.fill", url: "https://www.caf.fr/allocataires/aides-et-demarches/droits-et-prestations/logement"),
            service("fr.anil", "ANIL / ADIL", "Бесплатные консультации по аренде и правам арендатора.", "key.fill", url: "https://www.anil.org", map: "ADIL"),
            service("fr.encadrement", "Encadrement des loyers", "Проверка максимальной арендной платы в Париже.", "chart.bar.doc.horizontal", url: "https://www.paris.fr/pages/l-encadrement-des-loyers-parisiens-en-vigueur-le-1er-aout-2712"),
            service("fr.hlm", "Demande de logement social", "Заявка на социальное жильё.", "house.fill", url: "https://www.demande-logement-social.gouv.fr"),
            service("fr.actionlogement", "Action Logement", "Помощь с жильём для работников частных компаний.", "briefcase.fill", url: "https://www.actionlogement.fr"),
            service("fr.lokaviz", "Lokaviz", "Жильё для студентов от CROUS.", "graduationcap.fill", url: "https://www.lokaviz.fr"),
            service("fr.seloger", "SeLoger", "Популярный сайт аренды и покупки жилья.", "magnifyingglass", url: "https://www.seloger.com", map: "agence immobilière"),
            service("fr.leboncoin", "Leboncoin", "Объявления об аренде, в том числе от собственников.", "magnifyingglass", url: "https://www.leboncoin.fr"),
            service("fr.pap", "PAP", "Аренда напрямую у владельцев, без агентской комиссии.", "key.fill", url: "https://www.pap.fr"),
        ]),
        Section.health([
            service("fr.ameli", "Ameli · Assurance Maladie", "Медицинская страховка, номер социального страхования, карта Vitale.", "cross.case.fill", url: "https://www.ameli.fr", map: "CPAM"),
            service("fr.puma", "PUMa", "Базовое медстрахование для постоянно проживающих.", "heart.text.square.fill", url: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie"),
            service("fr.css", "Complémentaire santé solidaire", "Бесплатная или недорогая дополнительная страховка.", "plus.circle.fill", url: "https://www.complementaire-sante-solidaire.gouv.fr"),
            service("fr.ame", "Aide médicale de l'État (AME)", "Медпомощь для иностранцев без документов с низким доходом, живущих во Франции более 3 месяцев. Заявление — лично в CPAM.", "heart.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F3079"),
            service("fr.monespacesante", "Mon espace santé", "Личная электронная медкарта: анализы, рецепты, переписка с врачами.", "iphone", url: "https://www.monespacesante.fr"),
            service("fr.doctolib", "Doctolib", "Запись к врачу онлайн.", "calendar.badge.clock", url: "https://www.doctolib.fr"),
            service("fr.santefr", "Santé.fr", "Официальный справочник врачей, центров и аптек.", "magnifyingglass", url: "https://www.sante.fr"),
            service("fr.sosmedecins", "SOS Médecins", "Врач на дом и срочный приём круглосуточно.", "stethoscope", url: "https://sosmedecins.fr"),
            service("fr.pharmacy", "Pharmacies de garde · 3237", "Дежурные аптеки ночью и в выходные.", "pills.fill", url: "https://www.3237.fr", map: "pharmacie"),
            service("fr.3114", "3114", "Круглосуточная бесплатная линия психологической помощи и профилактики суицида.", "phone.bubble.fill", url: "https://3114.fr"),
            service("fr.mdm", "Médecins du Monde", "Бесплатный приём и помощь с доступом к медицине.", "person.2.fill", url: "https://www.medecinsdumonde.org"),
            service("fr.comede", "Comede", "Медицинская, психологическая и социальная помощь мигрантам.", "hand.raised.fill", url: "https://www.comede.org"),
        ]),
        Section.phone([
            service("fr.orange", "Orange", "Оператор мобильной связи и домашнего интернета.", "simcard.fill", url: "https://www.orange.fr", map: "boutique Orange"),
            service("fr.sfr", "SFR", "Оператор мобильной связи и домашнего интернета.", "simcard.fill", url: "https://www.sfr.fr", map: "boutique SFR"),
            service("fr.bouygues", "Bouygues Telecom", "Оператор мобильной связи и домашнего интернета.", "simcard.fill", url: "https://www.bouyguestelecom.fr", map: "boutique Bouygues Telecom"),
            service("fr.free", "Free", "Недорогой оператор мобильной связи и интернета.", "simcard.fill", url: "https://www.free.fr", map: "Free Center"),
            service("fr.arcep", "Arcep · Mon réseau mobile", "Карта покрытия и качества мобильной связи по операторам.", "map.fill", url: "https://monreseaumobile.arcep.fr"),
            service("fr.wifi", "Paris Wi-Fi", "Бесплатный Wi-Fi в парках, библиотеках и мэриях.", "wifi", url: "https://www.paris.fr/pages/paris-wi-fi-152"),
            service("fr.sim", "Салоны связи", "Ближайшие салоны мобильных операторов.", "simcard.fill", map: "boutique téléphonie mobile"),
        ]),
        Section.transport([
            service("fr.idfm", "Île-de-France Mobilités", "Проездной Navigo, тарифы и маршруты по региону.", "tram.fill", url: "https://www.iledefrance-mobilites.fr"),
            service("fr.solidarite", "Solidarité Transport", "Скидки на проезд в Иль-де-Франс при низком доходе.", "tag.fill", url: "https://www.iledefrance-mobilites.fr/titres-et-tarifs/tarifs-reduits-et-gratuite"),
            service("fr.ratp", "RATP", "Метро, автобусы и трамваи Парижа.", "tram.circle.fill", url: "https://www.ratp.fr"),
            service("fr.sncf", "SNCF Connect", "Поезда по Франции и Европе.", "train.side.front.car", url: "https://www.sncf-connect.com"),
            service("fr.blablacar", "BlaBlaCar", "Поездки с попутчиками и междугородние автобусы.", "car.fill", url: "https://www.blablacar.fr"),
            service("fr.permis", "Échange de permis étranger", "Права, выданные вне ЕС, нужно обменять в течение года после получения первого ВНЖ — онлайн через ANTS.", "car.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1460"),
            service("fr.velib", "Vélib' Métropole", "Городской прокат велосипедов.", "bicycle", url: "https://www.velib-metropole.fr"),
        ]),
        Section.education([
            service("fr.education", "Éducation nationale", "Школьная система и запись детей в школу.", "book.closed.fill", url: "https://www.education.gouv.fr", map: "école"),
            service("fr.monenfant", "monenfant.fr", "Поиск яслей, нянь и центров досуга от CAF.", "figure.and.child.holdinghands", url: "https://monenfant.fr"),
            service("fr.parcoursup", "Parcoursup", "Поступление в вузы Франции после школы.", "graduationcap.fill", url: "https://www.parcoursup.gouv.fr"),
            service("fr.campusfrance", "Campus France", "Учёба во Франции для иностранных студентов.", "graduationcap.fill", url: "https://www.campusfrance.org"),
            service("fr.etudiant", "etudiant.gouv.fr", "Стипендии, общежития и студенческие услуги CROUS.", "building.fill", url: "https://www.etudiant.gouv.fr"),
            service("fr.enicnaric", "France Éducation international", "Признание дипломов (ENIC-NARIC) и экзамены DELF/DALF.", "doc.badge.ellipsis", url: "https://www.france-education-international.fr"),
        ]),
        Section.language([
            service("fr.reseaualpha", "Réseau Alpha", "Карта курсов французского для взрослых в Иль-де-Франс, многие бесплатные.", "map.fill", url: "https://www.reseau-alpha.org"),
            service("fr.cma", "Cours d'Adultes de Paris", "Курсы французского от мэрии Парижа для всех старше 18 лет; запись на scap.paris.fr.", "building.2.fill", url: "https://www.paris.fr/pages/cours-municipaux-d-adultes-205"),
            service("fr.alliance", "Alliance Française Paris", "Платные курсы французского всех уровней.", "character.bubble.fill", url: "https://www.alliancefr.org"),
            service("fr.tv5", "TV5MONDE · Apprendre le français", "Бесплатные уроки французского онлайн.", "play.rectangle.fill", url: "https://apprendre.tv5monde.com"),
            service("fr.rfi", "RFI · Apprendre le français", "Бесплатные аудиоуроки и новости на простом французском.", "antenna.radiowaves.left.and.right", url: "https://francaisfacile.rfi.fr"),
            service("fr.libraries", "Bibliothèques de Paris", "Бесплатные библиотеки и разговорные клубы.", "books.vertical.fill", url: "https://bibliotheques.paris.fr", map: "bibliothèque"),
            service("fr.courses", "Курсы французского", "Курсы французского для взрослых рядом с вами.", "character.bubble.fill", map: "cours de français pour adultes"),
        ]),
        Section.legal([
            service("fr.cimade", "La Cimade", "Бесплатная помощь иностранцам по документам и правам.", "person.2.fill", url: "https://www.lacimade.org"),
            service("fr.gisti", "GISTI", "Юридическая информация и консультации для иностранцев.", "doc.text.fill", url: "https://www.gisti.org"),
            service("fr.fta", "France terre d'asile", "Помощь просителям убежища и беженцам.", "hand.raised.fill", url: "https://www.france-terre-asile.org"),
            service("fr.pointjustice", "Point-justice", "Бесплатные юридические консультации рядом с домом; единый номер 3039.", "building.columns.fill", url: "https://www.justice.gouv.fr/annuaire/lieux-daccueil-dinformation/point-justice", map: "point-justice"),
            service("fr.aj", "Aide juridictionnelle", "Оплата адвоката государством при низком доходе.", "eurosign.circle.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F18074"),
            service("fr.barreau", "Barreau de Paris", "Бесплатные анонимные консультации адвокатов, в том числе по праву иностранцев.", "scale.3d", url: "https://www.avocats.paris/consultations-gratuites"),
            service("fr.defenseur", "Défenseur des droits", "Жалобы на дискриминацию и проблемы с госорганами.", "scale.3d", url: "https://www.defenseurdesdroits.fr"),
        ]),
        Section.emergency([
            service("fr.112", "112 · 15 · 17 · 18", "112 — общий номер, 15 — скорая, 17 — полиция, 18 — пожарные.", "phone.fill", url: "tel:112"),
            service("fr.114", "114", "Экстренная связь по SMS, чату или видео для людей с нарушениями слуха и речи.", "bubble.left.and.bubble.right.fill", url: "https://www.info.urgence114.fr"),
            service("fr.115", "115 · Samu social", "Экстренное жильё и помощь бездомным — бесплатно, круглосуточно.", "house.fill", url: "tel:115"),
            service("fr.3919", "3919 · Violences Femmes Info", "Бесплатная анонимная линия для пострадавших от насилия.", "heart.fill", url: "https://arretonslesviolences.gouv.fr"),
            service("fr.119", "119 · Enfance en danger", "Круглосуточная линия, если ребёнок в опасности.", "figure.and.child.holdinghands", url: "tel:119"),
            service("fr.antipoison", "Centre antipoison de Paris", "Отравления: круглосуточно, 01 40 05 48 48.", "staroflife.fill", url: "https://centres-antipoison.net/capparis"),
            service("fr.masecurite", "Ma Sécurité", "Онлайн-чат с полицией и жандармерией, предварительное заявление о преступлении.", "shield.fill", url: "https://www.masecurite.interieur.gouv.fr"),
            service("fr.fralert", "FR-Alert", "Государственные экстренные оповещения на телефон.", "exclamationmark.triangle.fill", url: "https://www.fr-alert.gouv.fr"),
            service("fr.urgences", "Service-Public · Numéros d'urgence", "Все экстренные номера Франции.", "exclamationmark.triangle.fill", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954"),
            service("fr.consulates", "Консульства и посольства", "Посольство вашей страны на карте.", "flag.fill", map: "ambassade"),
        ]),
        Section.daily([
            service("fr.paris", "Paris.fr", "Мэрия Парижа: услуги, документы, семья, мусор.", "building.2.fill", url: "https://www.paris.fr", map: "mairie"),
            service("fr.dansmarue", "DansMaRue", "Сообщить мэрии о мусоре, поломках и проблемах на улице.", "megaphone.fill", url: "https://www.paris.fr/dossiers/l-application-dansmarue-65"),
            service("fr.laposte", "La Poste", "Почта, переадресация, посылки.", "envelope.fill", url: "https://www.laposte.fr", map: "La Poste"),
            service("fr.energieinfo", "Énergie-Info", "Официальный сервис: как выбрать поставщика электричества и газа.", "bolt.fill", url: "https://www.energie-info.fr"),
            service("fr.restos", "Restos du Cœur", "Бесплатная продуктовая помощь и горячее питание.", "fork.knife", url: "https://www.restosducoeur.org", map: "Restos du Cœur"),
            service("fr.secourspop", "Secours populaire", "Продуктовая, вещевая и социальная помощь.", "gift.fill", url: "https://www.secourspopulaire.fr", map: "Secours populaire"),
            service("fr.emmaus", "Emmaüs", "Недорогие подержанные мебель, одежда и техника.", "bag.fill", url: "https://emmaus-france.org", map: "Emmaüs"),
            service("fr.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "supermarché"),
        ]),
    ]

    // MARK: Türkiye · Istanbul

    static let turkey: [RelocationServiceCategory] = [
        Section.documents([
            service("tr.goc", "Göç İdaresi Başkanlığı", "Миграционная служба Турции: виды ВНЖ, правила и новости для иностранцев.", "person.text.rectangle.fill", url: "https://www.goc.gov.tr/", map: "İl Göç İdaresi Müdürlüğü"),
            service("tr.eikamet", "e-İkamet", "Онлайн-заявление на ВНЖ и его продление, запись на приём и проверка статуса.", "doc.badge.gearshape.fill", url: "https://e-ikamet.goc.gov.tr/"),
            service("tr.edevlet", "e-Devlet Kapısı", "Портал госуслуг: адрес, записи SGK, регистрация телефона. Пароль выдают в PTT по карте ВНЖ.", "building.columns.fill", url: "https://www.turkiye.gov.tr/non-citizens"),
            service("tr.visa", "MFA · Visa information", "Визовый режим для граждан разных стран — официальная страница МИД Турции.", "doc.text.magnifyingglass", url: "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa"),
            service("tr.evisa", "e-Visa", "Официальная электронная виза Турции для граждан, которым она доступна.", "airplane.arrival", url: "https://www.evisa.gov.tr/"),
            service("tr.law", "Закон 6458 об иностранцах", "Полный текст закона: ВНЖ, продление за 60 дней, бессрочный ВНЖ после 8 лет.", "book.closed.fill", url: "https://www.mevzuat.gov.tr/mevzuatmetin/1.5.6458.pdf"),
            service("tr.nvi", "Nüfus ve Vatandaşlık İşleri", "Регистрация адреса, обмен водительских прав и гражданство.", "person.crop.rectangle.fill", url: "https://www.nvi.gov.tr/", map: "nüfus müdürlüğü"),
        ]),
        Section.work([
            service("tr.workpermit", "e-İzin · Çalışma izni", "Разрешение на работу оформляет работодатель; действующее разрешение заменяет ВНЖ.", "briefcase.fill", url: "https://www.turkiye.gov.tr/csgb-yabancilarin-calisma-izinleri-otomasyon-sistemi"),
            service("tr.csgb", "Çalışma ve Sosyal Güvenlik Bakanlığı", "Министерство труда: правила работы иностранцев и защита трудовых прав.", "person.2.fill", url: "https://www.csgb.gov.tr/"),
            service("tr.sgk", "SGK", "Социальное страхование: пенсионный стаж и медицина для работающих по договору.", "checkmark.shield.fill", url: "https://www.sgk.gov.tr/", map: "SGK sosyal güvenlik merkezi"),
            service("tr.alo170", "ALO 170", "Горячая линия Министерства труда по работе и соцстрахованию.", "phone.bubble.fill", url: "tel:170"),
            service("tr.taxnumber", "GİB · Vergi kimlik numarası", "Налоговый номер для иностранцев — заявка онлайн.", "number", url: "https://dijital.gib.gov.tr/foreigners/kimlikNoBasvuru"),
            service("tr.gib", "Gelir İdaresi Başkanlığı", "Налоговая служба: налоги, декларации и онлайн-оплата сборов.", "percent", url: "https://www.gib.gov.tr/", map: "vergi dairesi"),
            service("tr.iskur", "İŞKUR", "Государственная служба занятости: вакансии и курсы.", "magnifyingglass", url: "https://www.iskur.gov.tr/", map: "İŞKUR"),
            service("tr.kariyer", "Kariyer.net", "Популярный сайт вакансий в Турции.", "list.bullet.rectangle.fill", url: "https://www.kariyer.net/"),
        ]),
        Section.money([
            service("tr.ziraat", "Ziraat Bankası", "Крупнейший государственный банк. Для счёта обычно нужны паспорт и налоговый номер.", "building.columns", url: "https://www.ziraatbank.com.tr/", map: "Ziraat Bankası"),
            service("tr.isbank", "Türkiye İş Bankası", "Один из крупнейших частных банков Турции.", "creditcard.fill", url: "https://www.isbank.com.tr/", map: "İş Bankası"),
            service("tr.garanti", "Garanti BBVA", "Частный банк с мобильным приложением и отделениями по всему Стамбулу.", "creditcard.fill", url: "https://www.garantibbva.com.tr/", map: "Garanti BBVA"),
            service("tr.tcmb", "TCMB · Döviz kurları", "Официальные курсы валют Центрального банка Турции.", "chart.line.uptrend.xyaxis", url: "https://www.tcmb.gov.tr/"),
            service("tr.bddk", "BDDK", "Регулятор банков: список лицензированных банков и жалобы.", "scale.3d", url: "https://www.bddk.org.tr/"),
            service("tr.ptt.money", "PTT", "Почта и денежные переводы; здесь же выдают пароль e-Devlet.", "envelope.fill", url: "https://www.ptt.gov.tr/", map: "PTT"),
        ]),
        Section.housing([
            service("tr.sahibinden", "sahibinden.com", "Самый крупный сайт объявлений об аренде и продаже жилья.", "house.fill", url: "https://www.sahibinden.com/"),
            service("tr.emlakjet", "Emlakjet", "Объявления об аренде квартир.", "key.fill", url: "https://www.emlakjet.com/"),
            service("tr.hepsiemlak", "Hepsiemlak", "Объявления об аренде и продаже жилья.", "building.fill", url: "https://www.hepsiemlak.com/"),
            service("tr.dask", "DASK · Zorunlu Deprem Sigortası", "Обязательное страхование жилья от землетрясений; полис оформляется на собственника.", "shield.fill", url: "https://www.dask.gov.tr/tr/sss"),
            service("tr.igdas", "İGDAŞ", "Природный газ в Стамбуле: подключение и счета.", "flame.fill", url: "https://igdas.istanbul/"),
            service("tr.ayedas", "AYEDAŞ", "Электросети азиатской части Стамбула: отключения и аварии.", "bolt.fill", url: "https://www.ayedas.com.tr/"),
            service("tr.realestate", "Агентства недвижимости рядом", "Ближайшие агентства (emlak ofisi) на карте.", "magnifyingglass", map: "emlak ofisi"),
        ]),
        Section.health([
            service("tr.gss", "SGK · Genel Sağlık Sigortası", "Общее медстрахование: иностранцы, живущие в Турции больше года, могут подключиться по заявлению.", "heart.text.square.fill", url: "https://www.sgk.gov.tr/Content/Post/742c02df-68e1-422c-a387-fa2e4326b015/Genel-Saglik-Sigortasi-nedir-2023-01-25-11-25-46"),
            service("tr.saglik", "Sağlık Bakanlığı", "Министерство здравоохранения: больницы и программы здоровья.", "cross.case.fill", url: "https://www.saglik.gov.tr/"),
            service("tr.mhrs", "MHRS", "Запись к врачу в государственные больницы: сайт, приложение или телефон 182.", "calendar.badge.clock", url: "https://www.mhrs.gov.tr/"),
            service("tr.enabiz", "e-Nabız", "Личная медкарта: анализы, рецепты и прививки.", "stethoscope", url: "https://enabiz.gov.tr/"),
            service("tr.pharmacy", "Nöbetçi eczane", "Дежурные аптеки Стамбула ночью и в выходные.", "pills.fill", url: "https://www.istanbuleczaciodasi.org.tr/", map: "eczane"),
            service("tr.hospital", "Больницы рядом", "Ближайшие государственные больницы на карте.", "cross.case.fill", map: "devlet hastanesi"),
        ]),
        Section.phone([
            service("tr.turkcell", "Turkcell", "Крупнейший мобильный оператор Турции.", "simcard.fill", url: "https://www.turkcell.com.tr/", map: "Turkcell"),
            service("tr.vodafone", "Vodafone Türkiye", "Мобильная связь и домашний интернет.", "antenna.radiowaves.left.and.right", url: "https://www.vodafone.com.tr/", map: "Vodafone"),
            service("tr.turktelekom", "Türk Telekom", "Мобильная связь и домашний интернет.", "wifi", url: "https://www.turktelekom.com.tr/", map: "Türk Telekom"),
            service("tr.imei", "BTK · Регистрация телефона", "Телефон из-за границы работает 120 дней; затем его нужно зарегистрировать через e-Devlet.", "iphone", url: "https://tuketici.btk.gov.tr/merkezi-cihaz-kayit-sistemi"),
            service("tr.imei.register", "e-Devlet · IMEI kayıt", "Регистрация IMEI для владельцев YKN после оплаты сбора.", "qrcode", url: "https://www.turkiye.gov.tr/btk-imei-kaydet"),
            service("tr.imei.fee", "GİB · Cep telefonu harcı", "Онлайн-оплата сбора за регистрацию телефона.", "dollarsign.circle.fill", url: "https://dijital.gib.gov.tr/hizliOdemeler/cepTelefonuHarciOdeme"),
        ]),
        Section.transport([
            service("tr.istanbulkart", "Istanbulkart", "Транспортная карта Стамбула: метро, автобусы, трамваи, паромы.", "creditcard.fill", url: "https://www.istanbulkart.istanbul/"),
            service("tr.iett", "İETT", "Городские автобусы и метробус: маршруты и тарифы.", "bus.fill", url: "https://www.iett.istanbul/"),
            service("tr.metro", "Metro İstanbul", "Метро, трамваи и фуникулёры Стамбула.", "tram.fill", url: "https://www.metro.istanbul/"),
            service("tr.ferry", "Şehir Hatları", "Городские паромы через Босфор.", "ferry.fill", url: "https://www.sehirhatlari.istanbul/"),
            service("tr.tcdd", "TCDD Taşımacılık", "Marmaray и поезда по Турции.", "train.side.front.car", url: "https://www.tcddtasimacilik.gov.tr/"),
            service("tr.ist", "İstanbul Havalimanı", "Главный аэропорт Стамбула.", "airplane", url: "https://www.istairport.com/"),
            service("tr.saw", "Sabiha Gökçen", "Аэропорт на азиатской стороне Стамбула.", "airplane", url: "https://www.sabihagokcen.aero/"),
            service("tr.bitaksi", "BiTaksi", "Приложение для вызова такси в Стамбуле.", "car.fill", url: "https://www.bitaksi.com/"),
            service("tr.licence", "NVİ · Sürücü belgesi", "Обмен иностранных водительских прав на турецкие.", "steeringwheel", url: "https://www.nvi.gov.tr/", map: "nüfus müdürlüğü"),
        ]),
        Section.education([
            service("tr.meb", "MEB", "Министерство образования: школы, правила приёма и учебный календарь.", "graduationcap.fill", url: "https://www.meb.gov.tr/"),
            service("tr.istanbulmeb", "İstanbul İl Milli Eğitim Müdürlüğü", "Управление образования Стамбула: школы и запись.", "building.2.fill", url: "https://istanbul.meb.gov.tr/"),
            service("tr.yok", "YÖK", "Высшее образование и признание иностранных дипломов (denklik).", "checkmark.seal.fill", url: "https://www.yok.gov.tr/"),
            service("tr.studyin", "Study in Türkiye", "Официальный портал об учёбе в турецких вузах.", "books.vertical.fill", url: "https://www.studyinturkiye.gov.tr/"),
            service("tr.burslari", "Türkiye Bursları", "Государственные стипендии Турции для иностранных студентов.", "gift.fill", url: "https://www.turkiyeburslari.gov.tr/"),
            service("tr.schools", "Школы рядом", "Ближайшие школы на карте.", "graduationcap.fill", map: "okul"),
        ]),
        Section.language([
            service("tr.yee", "Yunus Emre Enstitüsü", "Курсы турецкого языка и культуры.", "character.bubble.fill", url: "https://www.yee.org.tr/"),
            service("tr.eyaygin", "e-Yaygın · Halk Eğitim", "Курсы центров народного образования МЕВ, в том числе турецкий для иностранцев.", "character.book.closed.fill", url: "https://e-yaygin.meb.gov.tr/", map: "halk eğitim merkezi"),
            service("tr.ismek", "Enstitü İstanbul İSMEK", "Курсы мэрии Стамбула: языки и профессии.", "pencil.circle.fill", url: "https://enstitu.ibb.istanbul/"),
            service("tr.library", "Библиотеки рядом", "Ближайшие библиотеки на карте.", "books.vertical.fill", map: "kütüphane"),
        ]),
        Section.legal([
            service("tr.baro", "İstanbul Barosu", "Коллегия адвокатов Стамбула: поиск адвоката и бесплатная юридическая помощь (adli yardım).", "building.columns.fill", url: "https://istanbulbarosu.org.tr/"),
            service("tr.cimer", "CİMER", "Обращения и жалобы в госорганы через администрацию президента.", "megaphone.fill", url: "https://www.cimer.gov.tr/"),
            service("tr.ombudsman", "Kamu Denetçiliği Kurumu", "Омбудсмен: жалобы на действия госорганов.", "scale.3d", url: "https://ombudsman.gov.tr/"),
            service("tr.uyap", "UYAP Vatandaş", "Портал судебных дел для граждан и иностранцев с e-Devlet.", "doc.text.fill", url: "https://vatandas.uyap.gov.tr/"),
            service("tr.unhcr", "UNHCR Türkiye · Help", "Информация для беженцев и лиц под международной защитой.", "hand.raised.fill", url: "https://help.unhcr.org/turkiye"),
            service("tr.notary", "Нотариусы рядом", "Ближайшие нотариусы и присяжные переводчики на карте.", "signature", map: "noter"),
        ]),
        Section.emergency([
            service("tr.112", "112", "Единый номер: скорая, полиция, пожарные.", "staroflife.fill", url: "tel:112"),
            service("tr.afad", "AFAD", "Служба по чрезвычайным ситуациям: подготовка к землетрясениям.", "exclamationmark.triangle.fill", url: "https://www.afad.gov.tr/"),
            service("tr.assembly", "e-Devlet · Toplanma alanı", "Найти ближайший пункт сбора при землетрясении.", "map.fill", url: "https://www.turkiye.gov.tr/afet-ve-acil-durum-yonetimi-acil-toplanma-alani-sorgulama"),
            service("tr.dask125", "ALO DASK 125", "Вопросы по обязательному страхованию от землетрясений.", "phone.fill", url: "tel:125"),
            service("tr.police", "Отделения полиции рядом", "Ближайшие отделения полиции на карте.", "shield.fill", map: "polis merkezi"),
            service("tr.er", "Приёмные отделения рядом", "Ближайшие отделения неотложной помощи.", "cross.case.fill", map: "acil servis"),
            service("tr.consulates", "Консульства", "Консульство вашей страны на карте.", "flag.fill", map: "konsolosluk"),
        ]),
        Section.daily([
            service("tr.153", "153 · İBB", "Линия мэрии Стамбула по городским проблемам.", "phone.fill", url: "tel:153"),
            service("tr.ptt", "PTT", "Почта Турции: письма, посылки и переводы.", "shippingbox.fill", url: "https://www.ptt.gov.tr/", map: "PTT"),
            service("tr.migros", "Migros Sanal Market", "Онлайн-доставка продуктов.", "basket.fill", url: "https://www.migros.com.tr/"),
            service("tr.getir", "Getir", "Быстрая доставка продуктов.", "bag.fill", url: "https://getir.com/"),
            service("tr.yemeksepeti", "Yemeksepeti", "Доставка еды из ресторанов.", "fork.knife", url: "https://www.yemeksepeti.com/"),
            service("tr.trendyol", "Trendyol", "Крупный интернет-магазин.", "cart.fill", url: "https://www.trendyol.com/"),
            service("tr.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "süpermarket"),
        ]),
    ]

    // MARK: UAE · Dubai

    static let unitedArabEmirates: [RelocationServiceCategory] = [
        Section.documents([
            service("ae.icp", "ICP", "Федеральная служба: визы, резидентство и Emirates ID.", "person.text.rectangle.fill", url: "https://icp.gov.ae/"),
            service("ae.gdrfa", "GDRFA Dubai", "Иммиграционная служба Дубая: визы, продление и центры Amer.", "building.columns.fill", url: "https://gdrfad.gov.ae/", map: "Amer centre"),
            service("ae.visas", "u.ae · Types of visas", "Все виды виз и резидентства на официальном портале ОАЭ.", "doc.text.magnifyingglass", url: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas"),
            service("ae.eid", "u.ae · Emirates ID", "Обязательное удостоверение резидента; продление за 6 месяцев до окончания.", "person.crop.rectangle.fill", url: "https://u.ae/en/information-and-services/visa-and-emirates-id/emirates-id"),
            service("ae.uaepass", "UAE PASS", "Цифровая личность для входа на госпорталы и подписи документов.", "lock.shield.fill", url: "https://uaepass.ae/"),
            service("ae.fines", "GDRFA · Fines inquiry", "Проверка штрафов за просрочку пребывания.", "exclamationmark.shield.fill", url: "https://www.gdrfad.gov.ae/en/fines-inquiry-service"),
            service("ae.golden", "u.ae · Golden Visa", "Долгосрочная виза на 5 или 10 лет для инвесторов, предпринимателей и талантов.", "checkmark.seal.fill", url: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/golden-visa"),
            service("ae.family", "u.ae · Family visa", "Условия спонсорства супруга и детей.", "person.2.fill", url: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/Residence-visa/residence-visa-for-family-members"),
        ]),
        Section.work([
            service("ae.mohre", "MOHRE", "Министерство труда: разрешения на работу, договоры и жалобы.", "briefcase.fill", url: "https://www.mohre.gov.ae/", map: "Tasheel"),
            service("ae.workpermits", "u.ae · Work permits", "Работать без разрешения MOHRE незаконно; заявление подаёт работодатель.", "doc.badge.gearshape.fill", url: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/work-permits"),
            service("ae.wps", "u.ae · Payment of wages (WPS)", "Зарплата выплачивается в срок через систему WPS.", "banknote.fill", url: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/payment-of-wages"),
            service("ae.iloe", "ILOE", "Обязательное страхование от потери работы.", "checkmark.shield.fill", url: "https://www.iloe.ae/"),
            service("ae.80084", "MOHRE · 80084", "Бесплатная линия консультаций и трудовых жалоб.", "phone.bubble.fill", url: "tel:80084"),
            service("ae.gratuity", "u.ae · End of service", "Выплата при увольнении после года работы.", "dollarsign.circle.fill", url: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/end-of-service-benefits-for-employees-in-the-private-sector"),
            service("ae.tax", "u.ae · Taxation", "Подоходного налога для физлиц нет; НДС 5%.", "percent", url: "https://u.ae/en/information-and-services/finance-and-investment/taxation"),
            service("ae.dubaicareers", "Dubai Careers", "Вакансии в госучреждениях Дубая.", "magnifyingglass", url: "https://dubaicareers.ae/"),
            service("ae.bayt", "Bayt.com", "Популярный сайт вакансий в регионе.", "list.bullet.rectangle.fill", url: "https://www.bayt.com/"),
        ]),
        Section.money([
            service("ae.banking", "u.ae · Banking", "Какие документы нужны для открытия счёта.", "info.circle.fill", url: "https://u.ae/en/information-and-services/finance-and-investment/banking-in-uae"),
            service("ae.cbuae", "Central Bank of the UAE", "Центральный банк: лицензированные банки и обменные компании.", "building.columns", url: "https://www.centralbank.ae/"),
            service("ae.sanadak", "Sanadak", "Омбудсмен по жалобам на банки и страховщиков.", "scale.3d", url: "https://sanadak.gov.ae/"),
            service("ae.enbd", "Emirates NBD", "Один из крупнейших банков Дубая.", "creditcard.fill", url: "https://www.emiratesnbd.com/", map: "Emirates NBD"),
            service("ae.fab", "First Abu Dhabi Bank", "Крупнейший банк ОАЭ.", "creditcard.fill", url: "https://www.bankfab.com/", map: "FAB"),
            service("ae.exchange", "Обменные пункты рядом", "Обмен валют и переводы на карте.", "arrow.left.arrow.right", map: "exchange house"),
        ]),
        Section.housing([
            service("ae.ejari", "DLD · Ejari", "Регистрация договора аренды онлайн, в приложении Dubai REST или в центрах Trustee.", "signature", url: "https://dubailand.gov.ae/en/eservices/register-renew-tenancy-contract/"),
            service("ae.dld", "Dubai Land Department", "Земельный департамент Дубая: аренда и недвижимость.", "building.2.fill", url: "https://dubailand.gov.ae/"),
            service("ae.rdc", "Rental Disputes Centre", "Центр по спорам арендаторов и арендодателей в Дубае.", "scale.3d", url: "https://rdc.gov.ae/"),
            service("ae.dewa", "DEWA", "Электричество и вода; подключение после Ejari.", "bolt.fill", url: "https://www.dewa.gov.ae/"),
            service("ae.leasing", "u.ae · Leasing a property", "Права и обязанности арендатора в ОАЭ.", "doc.text.fill", url: "https://u.ae/en/information-and-services/moving-to-the-uae/leasing-a-property-in-the-uae"),
            service("ae.bayut", "Bayut", "Объявления об аренде жилья.", "house.fill", url: "https://www.bayut.com/"),
            service("ae.propertyfinder", "Property Finder", "Объявления об аренде и продаже жилья.", "key.fill", url: "https://www.propertyfinder.ae/"),
            service("ae.dubizzle", "dubizzle", "Объявления: жильё, мебель и вещи.", "tag.fill", url: "https://dubai.dubizzle.com/"),
        ]),
        Section.health([
            service("ae.insurance", "u.ae · Health insurance", "В Дубае страховку работнику оформляет работодатель, семье — спонсор.", "heart.text.square.fill", url: "https://u.ae/en/information-and-services/health-and-fitness/Healthcare-access-and-insurance/getting-a-health-insurance"),
            service("ae.dha", "Dubai Health Authority", "Регулятор здравоохранения Дубая.", "cross.case.fill", url: "https://www.dha.gov.ae/"),
            service("ae.fitness", "Dubai Health · Medical fitness", "Центры медосмотра для резидентской визы.", "stethoscope", url: "https://dubaihealth.ae/medical-fitness-centers", map: "medical fitness centre"),
            service("ae.medicalrules", "u.ae · Health conditions for visa", "Какие обследования нужны для визы.", "info.circle.fill", url: "https://u.ae/en/information-and-services/health-and-fitness/Health-and-travel/health-conditions-for-uae-residence-visa"),
            service("ae.pharmacy", "Аптеки рядом", "Ближайшие аптеки на карте.", "pills.fill", map: "pharmacy"),
            service("ae.hospital", "Больницы рядом", "Ближайшие больницы и клиники на карте.", "cross.case.fill", map: "hospital"),
        ]),
        Section.phone([
            service("ae.du", "du", "Мобильная связь и домашний интернет.", "simcard.fill", url: "https://www.du.ae/", map: "du store"),
            service("ae.etisalat", "e& (Etisalat)", "Мобильная связь и домашний интернет.", "antenna.radiowaves.left.and.right", url: "https://www.etisalat.ae/", map: "e& store"),
            service("ae.virgin", "Virgin Mobile UAE", "Мобильный оператор с оформлением через приложение.", "iphone", url: "https://www.virginmobile.ae/"),
            service("ae.tdra", "TDRA", "Регулятор связи; сервис Hesabati покажет номера на вашем Emirates ID.", "wifi", url: "https://www.tdra.gov.ae/"),
            service("ae.sim.visitors", "u.ae · Mobile for visitors", "Туристам для SIM-карты нужны паспорт и виза.", "info.circle.fill", url: "https://u.ae/en/information-and-services/visiting-and-exploring-the-uae/Arrival-and-accommodation/mobile-and-internet-services"),
        ]),
        Section.transport([
            service("ae.nol", "RTA · nol", "Транспортные карты nol для метро, автобусов и трамвая.", "creditcard.fill", url: "https://www.rta.ae/wps/portal/rta/ae/public-transport/Nol-Home"),
            service("ae.rta", "RTA", "Транспортное управление Дубая: метро, автобусы, права.", "tram.fill", url: "https://www.rta.ae/", map: "RTA customer happiness centre"),
            service("ae.publictransport", "u.ae · Public transport", "Метро, автобусы и водные такси в ОАЭ.", "bus.fill", url: "https://u.ae/en/information-and-services/transportation/Modes-of-transport/public-transport"),
            service("ae.licence", "RTA · Licence exchange", "Обмен иностранных прав для граждан стран из списка RTA.", "steeringwheel", url: "https://www.rta.ae/wps/portal/rta/ae/home/rta-services/service-details?serviceId=121"),
            service("ae.getlicence", "u.ae · Driving licence", "Если обмен невозможен — обучение в автошколе и экзамены.", "car.fill", url: "https://u.ae/en/information-and-services/transportation/Driving-and-licensing/get-a-driving-licence"),
            service("ae.salik", "Salik", "Платные дороги Дубая.", "ticket.fill", url: "https://www.salik.ae/en"),
            service("ae.careem", "Careem", "Такси и доставка через приложение.", "car.fill", url: "https://www.careem.com/"),
            service("ae.dxb", "Dubai Airports", "Аэропорты DXB и DWC.", "airplane", url: "https://www.dubaiairports.ae/"),
        ]),
        Section.education([
            service("ae.khda", "KHDA", "Регулятор частных школ Дубая: рейтинги и список школ.", "graduationcap.fill", url: "https://web.khda.gov.ae/en/"),
            service("ae.privateschools", "u.ae · Private schools", "Рейтинги инспекций и правила платы за обучение.", "books.vertical.fill", url: "https://u.ae/en/information-and-services/education/school-education-k-12/private-schools-in-the-uae"),
            service("ae.publicschools", "u.ae · Government schools", "Условия приёма иностранцев в государственные школы.", "building.2.fill", url: "https://u.ae/en/information-and-services/education/school-education-k-12/admission-to-uae-government-schools"),
            service("ae.moe", "Ministry of Education", "Министерство образования ОАЭ: признание документов об образовании.", "checkmark.seal.fill", url: "https://www.moe.gov.ae/"),
            service("ae.schools", "Школы рядом", "Ближайшие школы на карте.", "graduationcap.fill", map: "school"),
        ]),
        Section.language([
            service("ae.arabic", "Курсы арабского рядом", "Языковые центры с курсами арабского на карте.", "character.bubble.fill", map: "Arabic language course"),
            service("ae.culture", "Dubai Culture", "Музеи, библиотеки и культурные события Дубая.", "book.closed.fill", url: "https://dubaiculture.gov.ae/"),
            service("ae.library", "Библиотеки рядом", "Ближайшие публичные библиотеки на карте.", "books.vertical.fill", map: "public library"),
            service("ae.portal", "u.ae", "Официальный портал ОАЭ на английском и арабском.", "globe", url: "https://u.ae/"),
        ]),
        Section.legal([
            service("ae.labourdispute", "u.ae · Labour disputes", "Как подать трудовую жалобу в MOHRE.", "hand.raised.fill", url: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/labour-dispute"),
            service("ae.moj", "Ministry of Justice", "Министерство юстиции ОАЭ.", "building.columns.fill", url: "https://www.moj.gov.ae/"),
            service("ae.cda", "Community Development Authority", "Социальные службы Дубая.", "person.2.fill", url: "https://www.cda.gov.ae/"),
            service("ae.dfwac", "Dubai Foundation for Women and Children", "Помощь пострадавшим от насилия женщинам и детям.", "heart.fill", url: "https://www.dfwac.ae/"),
            service("ae.notary", "Нотариусы и юристы рядом", "Нотариусы и юридические переводчики на карте.", "signature", map: "notary public"),
        ]),
        Section.emergency([
            service("ae.999", "999", "Полиция.", "shield.fill", url: "tel:999"),
            service("ae.998", "998", "Скорая помощь.", "staroflife.fill", url: "tel:998"),
            service("ae.997", "997", "Пожарные (гражданская оборона).", "flame.fill", url: "tel:997"),
            service("ae.991", "991 · DEWA", "Аварии электро- и водоснабжения в Дубае.", "bolt.fill", url: "tel:991"),
            service("ae.emergencyinfo", "u.ae · Emergencies", "Все экстренные номера ОАЭ.", "info.circle.fill", url: "https://u.ae/en/information-and-services/justice-safety-and-the-law/Safety/handling-emergencies"),
            service("ae.dubaipolice", "Dubai Police", "Полиция Дубая: сообщения и штрафы онлайн.", "exclamationmark.shield.fill", url: "https://www.dubaipolice.gov.ae/", map: "police station"),
            service("ae.consulates", "Консульства", "Консульство вашей страны на карте.", "flag.fill", map: "consulate"),
        ]),
        Section.daily([
            service("ae.dubaiae", "Dubai.ae", "Портал правительства Дубая.", "building.2.fill", url: "https://www.dubai.ae/"),
            service("ae.dm", "Dubai Municipality", "Городские службы Дубая.", "building.fill", url: "https://www.dm.gov.ae/"),
            service("ae.post", "Emirates Post", "Почта и посылки.", "shippingbox.fill", url: "https://www.emiratespost.ae/", map: "Emirates Post"),
            service("ae.talabat", "talabat", "Доставка еды и продуктов.", "fork.knife", url: "https://www.talabat.com/"),
            service("ae.noon", "noon", "Крупный интернет-магазин.", "bag.fill", url: "https://www.noon.com/"),
            service("ae.carrefour", "Carrefour UAE", "Онлайн-доставка продуктов.", "basket.fill", url: "https://www.carrefouruae.com/"),
            service("ae.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "supermarket"),
        ]),
    ]

    // MARK: Kazakhstan

    static func kazakhstan(_ city: MapCity) -> [RelocationServiceCategory] {
        [
            Section.documents([
                service("kz.egov", "eGov.kz", "Портал госуслуг: ИИН, справки, разрешения, запись в ЦОН.", "building.columns.fill", url: "https://egov.kz"),
                service("kz.vmp", "vmp.gov.kz", "Визово-миграционный портал МВД: уведомление о прибытии, разрешения на проживание, ETA.", "person.text.rectangle.fill", url: "https://vmp.gov.kz/ru", map: "миграционная служба"),
                service("kz.notice", "Уведомление о пребывании", "Подаёт принимающая сторона онлайн с ЭЦП или в органе МВД. Бесплатно.", "envelope.fill", url: "https://vmp.gov.kz/ru/services/notice-service"),
                service("kz.iin", "ИИН для иностранцев", "Бесплатно, 1 рабочий день, лично в ЦОН.", "number", url: "https://egov.kz/ru/services/presale/for_foreigners_pass011_mvd", map: "ЦОН"),
                service("kz.qazeta", "QazETA", "Приложение для электронного разрешения на въезд (ETA) и онлайн-ИИН (пилот МВД). Нужна ли ETA вам — уточните на vmp.gov.kz.", "iphone", url: "https://qazeta.kz"),
                service("kz.rvp", "РВП · eGov", "Разрешение на временное проживание: бесплатно, лично в ЦОН; нужна медстраховка.", "doc.text.fill", url: "https://egov.kz/ru/services/presale/P4107"),
                service("kz.mfa", "МИД РК · Визы", "Визовый режим и консульские услуги.", "doc.text.magnifyingglass", url: "https://www.gov.kz/memleket/entities/mfa"),
                service("kz.con", "ЦОН рядом", "Центры обслуживания населения: ИИН, справки, регистрация.", "building.2.fill", map: "ЦОН"),
                service("kz.1414", "1414", "Единый контакт-центр по госуслугам.", "phone.fill", url: "tel:1414"),
            ]),
            Section.work([
                service("kz.workpermit", "Разрешение трудовому иммигранту", "Для работы у физических лиц: заявка на eGov с ЭЦП или SMS, 2 рабочих дня. Ежемесячный налог уточните в КГД.", "briefcase.fill", url: "https://egov.kz/ru/services/presale/P4044"),
                service("kz.enbek", "Enbek.kz", "Государственная биржа труда: вакансии и трудовые договоры.", "briefcase.fill", url: "https://www.enbek.kz"),
                service("kz.hh", "hh.kz", "Крупнейший сайт вакансий в Казахстане.", "magnifyingglass", url: "https://hh.kz"),
                service("kz.olxjobs", "OLX.kz · Работа", "Объявления о вакансиях и подработке.", "magnifyingglass", url: "https://www.olx.kz/rabota/"),
                service("kz.employment", "Центры занятости", "Государственная помощь в поиске работы и обучении.", "person.2.fill", map: "центр трудовой мобильности"),
                service("kz.labour", "Министерство труда РК", "Трудовые права, миграция рабочей силы и жалобы на работодателя.", "building.columns.fill", url: "https://www.gov.kz/memleket/entities/enbek"),
                service("kz.kgd", "КГД МФ РК", "Налоги, кабинет налогоплательщика, ИП.", "percent", url: "https://kgd.gov.kz"),
                service("kz.pki", "НУЦ РК · ЭЦП", "Электронная цифровая подпись для онлайн-услуг.", "signature", url: "https://pki.gov.kz"),
            ]),
            Section.money([
                service("kz.kaspi", "Kaspi.kz", "Банк, переводы и платежи в одном приложении.", "creditcard.fill", url: "https://kaspi.kz", map: "Kaspi"),
                service("kz.halyk", "Halyk Bank", "Один из крупнейших банков страны.", "building.columns", url: "https://halykbank.kz", map: "Halyk Bank"),
                service("kz.freedom", "Freedom Bank", "Банк с онлайн-открытием счёта и картой в приложении.", "creditcard.fill", url: "https://bankffin.kz", map: "Freedom Bank"),
                service("kz.forte", "ForteBank", "Универсальный банк: карты, переводы, депозиты.", "creditcard.fill", url: "https://forte.kz", map: "ForteBank"),
                service("kz.bcc", "Bank CenterCredit", "Универсальный банк: карты, переводы, депозиты.", "creditcard.fill", url: "https://www.bcc.kz", map: "Банк ЦентрКредит"),
                service("kz.nbk", "Национальный банк РК", "Официальные курсы валют.", "chart.line.uptrend.xyaxis", url: "https://nationalbank.kz"),
                service("kz.ardfm", "АРРФР", "Регулятор финансового рынка: проверить лицензию банка или МФО и подать жалобу.", "checkmark.shield.fill", url: "https://www.gov.kz/memleket/entities/ardfm"),
                service("kz.kdif", "КФГД", "Фонд гарантирования депозитов: какие вклады и на какую сумму защищены; линия 1460.", "lock.shield.fill", url: "https://kdif.kz"),
                service("kz.1cb", "Первое кредитное бюро", "Кредитная история и кредитный рейтинг.", "chart.bar.doc.horizontal", url: "https://1cb.kz"),
                service("kz.exchange", "Обменные пункты рядом", "Ближайшие обменники на карте.", "arrow.left.arrow.right", map: "обмен валют"),
            ]),
            Section.housing([
                service("kz.krisha", "Krisha.kz", "Крупнейший сайт аренды и продажи жилья.", "house.fill", url: "https://krisha.kz", map: "агентство недвижимости"),
                service("kz.olxhome", "OLX.kz · Недвижимость", "Объявления об аренде квартир и комнат.", "magnifyingglass", url: "https://www.olx.kz/nedvizhimost/"),
                service("kz.tempreg", "Временная регистрация (ВНЖ)", "Для владельцев ВНЖ: бесплатно, лично в ЦОН, нужно присутствие и согласие собственника жилья.", "key.fill", url: "https://egov.kz/ru/services/presale/registration_pass201004_mvd", map: "ЦОН"),
                service("kz.hostel", "Хостелы и гостиницы рядом", "Жильё на первые дни после приезда.", "bed.double.fill", map: "хостел"),
            ]),
            Section.health([
                service("kz.fms", "ФСМС · msqory.kz", "ОСМС: статус застрахованного и прикрепление. Иностранцы без ВНЖ в ОСМС не участвуют, владельцы ВНЖ — наравне с гражданами.", "cross.case.fill", url: "https://msqory.kz"),
                service("kz.damumed", "Damumed", "Запись к врачу, результаты анализов и электронная медкарта.", "calendar.badge.clock", url: "https://damumed.kz"),
                service("kz.idoctor", "iDoctor.kz", "Отзывы о врачах и клиниках, онлайн-запись в частные центры.", "stethoscope", url: "https://idoctor.kz"),
                service("kz.103", "103", "Скорая медицинская помощь.", "phone.fill", url: "tel:103"),
                service("kz.clinic", "Поликлиники рядом", "Ближайшие поликлиники на карте.", "stethoscope", map: "поликлиника"),
                service("kz.lab", "Лаборатории рядом", "Частные лаборатории для анализов без направления.", "staroflife.fill", map: "медицинская лаборатория"),
                service("kz.dentist", "Стоматологии рядом", "Ближайшие стоматологические клиники.", "mouth.fill", map: "стоматология"),
                service("kz.insurance", "Страховые компании рядом", "Медстраховка для иностранцев — нужна для РВП.", "lock.shield.fill", map: "страховая компания"),
                service("kz.pharmacy", "Аптеки рядом", "Ближайшие аптеки на карте.", "pills.fill", map: "аптека"),
            ]),
            Section.phone([
                service("kz.beeline", "Beeline", "Мобильный оператор.", "simcard.fill", url: "https://beeline.kz", map: "Beeline"),
                service("kz.kcell", "Kcell", "Мобильный оператор.", "simcard.fill", url: "https://www.kcell.kz", map: "Kcell"),
                service("kz.activ", "activ", "Мобильный оператор (сеть Kcell).", "simcard.fill", url: "https://www.activ.kz", map: "activ"),
                service("kz.tele2", "Tele2 / Altel", "Мобильный оператор.", "simcard.fill", url: "https://tele2.kz", map: "Tele2"),
                service("kz.telecom", "Казахтелеком", "Домашний интернет и телефон.", "wifi", url: "https://telecom.kz", map: "Казахтелеком"),
                service("kz.sim", "Салоны связи", "Ближайшие салоны мобильных операторов.", "simcard.fill", map: "салон связи"),
            ]),
            Section.transport((city == .almaty ? [
                service("kz.onay", "Onay", "Транспортная карта Алматы и оплата проезда по QR.", "tram.fill", url: "https://onay.kz"),
                service("kz.metro", "Метро Алматы", "Схема и часы работы; оплата картой Onay, банковской картой или QR.", "tram.circle.fill", url: "https://metroalmaty.kz"),
            ] : []) + (city == .astana ? [
                service("kz.bus", "Автобусные остановки рядом", "Ближайшие остановки общественного транспорта.", "bus.fill", map: "автобусная остановка"),
            ] : []) + [
                service("kz.2gis", "2ГИС", "Карта города, маршруты автобусов и время в пути.", "map.fill", url: "https://2gis.kz"),
                service("kz.yandexgo", "Yandex Go", "Такси и доставка в одном приложении.", "car.fill", url: "https://go.yandex/ru_kz/"),
                service("kz.indrive", "inDrive", "Такси, где цену предлагает пассажир.", "car.fill", url: "https://indrive.com"),
                service("kz.ktz", "Қазақстан темір жолы", "Билеты на поезда по Казахстану.", "train.side.front.car", url: "https://bilet.railways.kz"),
                service("kz.airastana", "Air Astana", "Национальная авиакомпания: внутренние и международные рейсы.", "airplane", url: "https://airastana.com"),
                service("kz.flyarystan", "FlyArystan", "Лоукостер: недорогие перелёты по Казахстану.", "airplane", url: "https://flyarystan.com"),
                service("kz.license", "Специализированные ЦОН", "Водительские права, экзамены и регистрация автомобиля.", "car.fill", map: "специализированный ЦОН"),
            ]),
            Section.education([
                service("kz.enic", "ENIC-Kazakhstan", "Признание иностранных дипломов — госуслуга через eGov или ЦОН.", "doc.badge.ellipsis", url: "https://enic-kazakhstan.edu.kz"),
                service("kz.edu", "Министерство просвещения РК", "Правила приёма в школы и детские сады.", "book.closed.fill", url: "https://www.gov.kz/memleket/entities/edu"),
                service("kz.sci", "Министерство науки и высшего образования", "Вузы, гранты и поступление.", "graduationcap.fill", url: "https://www.gov.kz/memleket/entities/sci"),
                service("kz.testcenter", "Национальный центр тестирования", "ЕНТ и другие экзамены для поступления.", "checkmark.seal.fill", url: "https://testcenter.kz"),
                service("kz.kindergarten", "Детские сады рядом", "Ближайшие детские сады на карте.", "figure.and.child.holdinghands", map: "детский сад"),
                service("kz.school", "Школы рядом", "Ближайшие школы на карте.", "book.closed.fill", map: "школа"),
            ]),
            Section.language([
                service("kz.soyle", "Soyle.kz", "Бесплатный онлайн-курс казахского языка от A1 до C2.", "character.bubble.fill", url: "https://soyle.kz"),
                service("kz.sozdik", "Sozdik.kz", "Казахско-русский и русско-казахский словарь.", "books.vertical.fill", url: "https://sozdik.kz"),
                service("kz.kandas", "Центры адаптации кандасов", "Временное жильё, курсы языка и помощь кандасам.", "house.fill", map: "центр адаптации кандасов"),
                service("kz.courses", "Курсы казахского языка", "Курсы казахского для взрослых рядом с вами.", "bubble.left.and.bubble.right.fill", map: "курсы казахского языка"),
                service("kz.library", "Библиотеки рядом", "Бесплатные библиотеки и читальные залы.", "books.vertical.fill", map: "библиотека"),
            ]),
            Section.legal([
                service("kz.adilet", "Әділет", "Официальная база законов Казахстана.", "doc.text.fill", url: "https://adilet.zan.kz"),
                service("kz.119", "119", "Бесплатная правовая информация Минюста.", "phone.bubble.fill", url: "tel:119"),
                service("kz.advokat", "Республиканская коллегия адвокатов", "Найти адвоката и узнать о гарантированной государством юридической помощи.", "scale.3d", url: "https://advokatura.kz"),
                service("kz.notariat", "Республиканская нотариальная палата", "Поиск нотариуса для переводов, доверенностей и согласий.", "signature", url: "https://notariat.kz", map: "нотариус"),
                service("kz.ombudsman", "Уполномоченный по правам человека", "Жалобы на нарушение прав госорганами.", "building.columns.fill", url: "https://www.gov.kz/memleket/entities/ombudsman"),
                service("kz.bureau", "Казахстанское бюро по правам человека", "Консультации по правам мигрантов.", "person.2.fill", url: "https://bureau.kz"),
                service("kz.redcrescent", "Казахстанский Красный Полумесяц", "Помощь беженцам и лицам, ищущим убежище, розыск родственников, психологическая поддержка.", "cross.case.fill", url: "https://redcrescent.kz"),
                service("kz.iom", "МОМ (IOM) Казахстан", "Международная организация по миграции: помощь мигрантам и информация о правах.", "globe", url: "https://kazakhstan.iom.int"),
            ]),
            Section.emergency([
                service("kz.112", "112", "Единый номер экстренных служб.", "phone.fill", url: "tel:112"),
                service("kz.102", "102", "Полиция.", "shield.lefthalf.filled", url: "tel:102"),
                service("kz.101", "101", "Пожарная служба.", "flame.fill", url: "tel:101"),
                service("kz.104", "104", "Аварийная газовая служба.", "flame.fill", url: "tel:104"),
                service("kz.111", "111", "Контакт-центр по вопросам семьи, женщин и защиты прав детей.", "heart.fill", url: "tel:111"),
                service("kz.150", "150", "Бесплатный телефон доверия для детей и молодёжи.", "phone.bubble.fill", url: "tel:150"),
                service("kz.police", "Отделения полиции рядом", "Ближайшие отделения полиции на карте.", "shield.fill", map: "отделение полиции"),
                service("kz.trauma", "Травмпункты рядом", "Неотложная помощь при травмах.", "cross.case.fill", map: "травмпункт"),
                service("kz.consulates", "Консульства и посольства", "Посольство вашей страны на карте.", "flag.fill", map: "посольство"),
            ]),
            Section.daily((city == .almaty ? [
                service("kz.akimat.almaty", "Акимат Алматы", "Городские услуги, новости и обращения.", "building.2.fill", url: "https://www.gov.kz/memleket/entities/almaty"),
            ] : []) + (city == .astana ? [
                service("kz.akimat.astana", "Акимат Астаны", "Городские услуги, новости и обращения.", "building.2.fill", url: "https://www.gov.kz/memleket/entities/astana"),
            ] : []) + [
                service("kz.109", "109", "Единый контакт-центр акимата: коммунальные проблемы, дороги, жалобы.", "phone.fill", url: "tel:109"),
                service("kz.post", "Казпочта", "Почта, посылки и платежи.", "envelope.fill", url: "https://post.kz", map: "Казпочта"),
                service("kz.cdek", "CDEK", "Доставка посылок по Казахстану и за рубеж.", "shippingbox.fill", url: "https://www.cdek.kz", map: "CDEK"),
                service("kz.olx", "OLX.kz", "Объявления: мебель, техника и вещи для дома.", "tag.fill", url: "https://www.olx.kz"),
                service("kz.wolt", "Wolt", "Доставка еды и продуктов.", "bag.fill", url: "https://wolt.com/ru/kaz"),
                service("kz.arbuz", "Arbuz.kz", "Онлайн-доставка продуктов.", "basket.fill", url: "https://arbuz.kz"),
                service("kz.supermarket", "Супермаркеты рядом", "Ближайшие продуктовые магазины на карте.", "cart.fill", map: "супермаркет"),
            ]),
        ].filter { !$0.services.isEmpty }
    }
}

// MARK: - Screens

/// All relocation services for the selected city, grouped by need, with search.
struct RelocationServicesView: View {
    let city: MapCity
    @State private var query = ""
    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    private var categories: [RelocationServiceCategory] { RelocationCatalog.categories(for: city) }

    private var searchResults: [(RelocationServiceCategory, RelocationService)] {
        let text = query.trimmingCharacters(in: .whitespaces)
        guard !text.isEmpty else { return [] }
        return categories.flatMap { category in category.services.map { (category, $0) } }.filter { _, item in
            item.title.localizedCaseInsensitiveContains(text) || appLocalized(item.detail).localizedCaseInsensitiveContains(text)
                || item.detail.localizedCaseInsensitiveContains(text)
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: ModuleTheme(tint: .indigo, secondary: Color(red: 0.36, green: 0.42, blue: 0.95), symbol: "square.grid.3x3.fill"),
                           eyebrow: "Сервисы для переезда", title: city.title,
                           subtitle: "Официальные сайты и места на карте по всем бытовым вопросам: документы, работа, банк, жильё, медицина и другое.")
                HStack(spacing: 9) {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                    TextField("Найти сервис…", text: $query).font(.system(size: 14))
                    if !query.isEmpty { Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.tertiary) }.accessibilityLabel("Очистить") }
                }.padding(.horizontal, 14).frame(height: 46).background(Color.card, in: RoundedRectangle(cornerRadius: 14))

                if query.trimmingCharacters(in: .whitespaces).isEmpty {
                    LazyVGrid(columns: columns, spacing: 12) {
                        ForEach(categories) { category in
                            NavigationLink { RelocationCategoryView(city: city, category: category) } label: {
                                RelocationCategoryTile(category: category)
                            }.buttonStyle(PressableStyle())
                        }
                    }
                } else if searchResults.isEmpty {
                    Text("Ничего не найдено. Попробуйте изменить запрос или фильтр.").font(.system(size: 13)).foregroundStyle(Color.slate)
                } else {
                    VStack(spacing: 10) {
                        ForEach(searchResults, id: \.1.id) { _, item in RelocationServiceRow(item: item, city: city) }
                    }
                }

                NoticeCard(text: "Ссылки ведут на официальные сайты и известные сервисы. Условия и цены меняются — проверяйте их на сайте перед действием.", symbol: "info.circle.fill", tint: .amber)
            }.padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Сервисы для переезда")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct RelocationCategoryView: View {
    let city: MapCity
    let category: RelocationServiceCategory

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 12) {
                    Image(systemName: category.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                        .frame(width: 48, height: 48).background(category.tint, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(LocalizedStringKey(category.title)).font(.system(size: 22, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        Text(LocalizedStringKey(category.detail)).font(.system(size: 13)).foregroundStyle(Color.slate)
                    }
                }.padding(.bottom, 6)
                ForEach(category.services) { item in RelocationServiceRow(item: item, city: city) }
            }.padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle(Text(LocalizedStringKey(category.title)))
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct RelocationCategoryTile: View {
    let category: RelocationServiceCategory

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: category.symbol).font(.system(size: 18, weight: .semibold)).foregroundStyle(.white)
                    .frame(width: 40, height: 40).background(.white.opacity(0.22), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Spacer()
                Text("\(category.services.count)").font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    .padding(.horizontal, 8).padding(.vertical, 4).background(.white.opacity(0.22), in: Capsule())
            }
            Spacer(minLength: 0)
            Text(LocalizedStringKey(category.title)).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(.white)
                .lineLimit(2).minimumScaleFactor(0.85).multilineTextAlignment(.leading)
            Text(LocalizedStringKey(category.detail)).font(.system(size: 11)).foregroundStyle(.white.opacity(0.88)).lineLimit(2).multilineTextAlignment(.leading)
        }
        .padding(14)
        .frame(maxWidth: .infinity, minHeight: 140, alignment: .topLeading)
        .background(LinearGradient(colors: [category.tint, category.tint.opacity(0.72)], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: category.tint.opacity(0.2), radius: 8, y: 4)
    }
}

struct RelocationServiceRow: View {
    let item: RelocationService
    let city: MapCity
    @Environment(\.openURL) private var openURL

    private var mapURL: URL? {
        guard let query = item.mapQuery,
              let encoded = "\(query) \(city.queryName)".addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return nil }
        return URL(string: "https://maps.apple.com/?q=\(encoded)&sll=\(city.center.latitude),\(city.center.longitude)&z=12")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: item.symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.migraBlue)
                    .frame(width: 40, height: 40).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                VStack(alignment: .leading, spacing: 4) {
                    Text(LocalizedStringKey(item.title)).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                    Text(LocalizedStringKey(item.detail)).font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
            }
            HStack(spacing: 8) {
                if let url = item.url {
                    Button { openURL(url) } label: {
                        Label(url.scheme == "tel" ? "Позвонить" : "Открыть сайт",
                              systemImage: url.scheme == "tel" ? "phone.fill" : "arrow.up.right.square")
                            .font(.system(size: 12, weight: .semibold)).foregroundStyle(.white)
                            .padding(.horizontal, 12).padding(.vertical, 8).background(Color.migraBlue, in: Capsule())
                    }.buttonStyle(.plain)
                }
                if let mapURL {
                    Button { openURL(mapURL) } label: {
                        Label("Рядом на карте", systemImage: "map.fill")
                            .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            .padding(.horizontal, 12).padding(.vertical, 8).background(Color.migraBlue.opacity(0.1), in: Capsule())
                    }.buttonStyle(.plain)
                }
            }.padding(.leading, 52)
        }
        .padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
    }
}
