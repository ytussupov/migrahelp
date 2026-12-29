import SwiftUI

// City guide model and screen; Istanbul and Dubai configurations live in CityGuidesTurkeyUAE.swift.

struct CityMigrationStep: Identifiable {
    let id: String
    let title: LocalizedStringKey
    let detail: LocalizedStringKey
    let url: URL
}

struct CityGuideResource: Identifiable {
    let id: String
    let title: String
    let symbol: String
    let url: URL
}

struct CityGuideChecklistSection: Identifiable {
    let id: String
    let title: LocalizedStringKey
    let steps: [CityMigrationStep]
}

struct CityGuideAttraction: Identifiable {
    let id: String
    /// Proper names stay in their locally used form and are still searchable in Maps.
    let name: String
    let query: String
    let symbol: String
}

struct CityGuideConfiguration {
    let city: MapCity
    let sections: [CityGuideChecklistSection]
    let resources: [CityGuideResource]
    let attractions: [CityGuideAttraction]

    static let newYork = CityGuideConfiguration(
        city: .newYork,
        sections: [
            .init(id: "route", title: "Маршрут миграции", steps: [
                .init(id: "nyc.route", title: "Проверьте иммиграционный маршрут США", detail: "Подберите категорию по гражданству и цели поездки. USA.gov ведёт к официальной информации о въезде и иммиграционных процедурах США.", url: URL(string: "https://www.usa.gov/immigration-and-citizenship")!),
                .init(id: "nyc.work", title: "Уточните разрешение на работу для своего статуса", detail: "Сверьте право на работу именно для своей категории в USCIS. Разрешение EAD требуется не всем: некоторые статусы дают право на работу при отдельных условиях.", url: URL(string: "https://www.uscis.gov/working-in-the-united-states")!),
                .init(id: "nyc.i94", title: "Проверьте разрешённый срок пребывания в I-94", detail: "После въезда откройте запись CBP I-94 и проверьте класс допуска и дату Admit Until. Срок пребывания определяется записью о допуске, а не датой окончания визы.", url: URL(string: "https://i94.cbp.dhs.gov/home")!),
                .init(id: "nyc.legal", title: "Найдите бесплатную иммиграционную помощь MOIA", detail: "MOIA публикует информацию о бесплатной правовой помощи иммигрантам в Нью-Йорке. Перед обращением проверьте актуальные часы, языки и порядок записи.", url: URL(string: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page")!)
            ]),
            .init(id: "arrival", title: "Первые 30 дней", steps: [
                .init(id: "nyc.arrival.i94", title: "Сверьте I-94 и дату разрешённого пребывания", detail: "Проверьте класс допуска и дату Admit Until в записи CBP. Если данные не совпадают с документами, обратитесь в CBP или к квалифицированному специалисту.", url: URL(string: "https://i94.cbp.dhs.gov/home")!),
                .init(id: "nyc.arrival.address", title: "Сообщайте USCIS о смене адреса", detail: "Иностранцы обязаны сообщать USCIS о новом адресе в течение 10 дней после переезда — онлайн в аккаунте USCIS или формой AR-11. Смена адреса на почте USPS не обновляет его в USCIS.", url: URL(string: "https://www.uscis.gov/addresschange")!),
                .init(id: "nyc.arrival.basics", title: "Сохраните документы и найдите городскую поддержку", detail: "Храните копии паспорта, визы, записи о въезде и документов на жильё. NYC 311 и MOIA помогут найти городские службы и бесплатную иммиграционную правовую помощь.", url: URL(string: "https://www.nyc.gov/site/immigrants/city-services/city-services-summary.page")!)
            ]),
            .init(id: "employment", title: "Работа и проверка работодателя", steps: [
                .init(id: "nyc.employer.status", title: "Подтвердите право на работу для своего статуса", detail: "Право на работу зависит от иммиграционной категории и её условий. EAD нужен не всем: проверьте правила USCIS именно для своего статуса до начала работы.", url: URL(string: "https://www.uscis.gov/working-in-the-united-states")!),
                .init(id: "nyc.employer.verify", title: "Проверьте компанию и не платите за вакансию", detail: "Сверьте название и домен компании, свяжитесь по контактам с её официального сайта и проверьте реестр штата. Запись в реестре не подтверждает вакансию; не переводите деньги за получение работы.", url: URL(string: "https://www.sba.gov/counseling/launch-your-business/state-registration-lookup/")!)
            ]),
            .init(id: "long-term", title: "Green Card: возможные основания", steps: [
                .init(id: "nyc.green-card.categories", title: "Изучите категории получения Green Card", detail: "Основания включают разные семейные, рабочие и другие категории. Наличие основания, очередь и требования зависят от конкретного случая; Green Card не предоставляется автоматически после переезда.", url: URL(string: "https://www.uscis.gov/green-card/green-card-eligibility-categories")!),
                .init(id: "nyc.green-card.process", title: "Проверьте порядок подачи и доступность визы по категории", detail: "Процедура зависит от того, подаёте ли вы из США или проходите консульский процесс, а также от категории и доступности иммиграционной визы. За помощью в Нью-Йорке обратитесь к MOIA.", url: URL(string: "https://www.uscis.gov/green-card/green-card-processes-and-procedures")!)
            ])
        ],
        resources: [
            .init(id: "nyc.moia", title: "MOIA · Immigration Legal Support", symbol: "person.2.fill", url: URL(string: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page")!),
            .init(id: "nyc.services", title: "NYC 311 · City services", symbol: "building.2.fill", url: URL(string: "https://www.nyc.gov/site/immigrants/city-services/city-services-summary.page")!),
            .init(id: "nyc.health", title: "NYC Health", symbol: "cross.case.fill", url: URL(string: "https://www.nyc.gov/site/doh/health/health-topics/immigrant-health.page")!),
            .init(id: "nyc.transit", title: "MTA", symbol: "tram.fill", url: URL(string: "https://new.mta.info/plan-your-trip")!),
            .init(id: "nyc.emergency", title: "911 · NYPD", symbol: "phone.fill", url: URL(string: "https://www.nyc.gov/site/nypd/index.page")!)
        ],
        attractions: [
            .init(id: "nyc.liberty", name: "Statue of Liberty & Ellis Island", query: "Statue of Liberty and Ellis Island New York", symbol: "figure.wave"),
            .init(id: "nyc.central", name: "Central Park", query: "Central Park New York", symbol: "tree.fill"),
            .init(id: "nyc.times", name: "Times Square", query: "Times Square New York", symbol: "sparkles"),
            .init(id: "nyc.bridge", name: "Brooklyn Bridge", query: "Brooklyn Bridge New York", symbol: "point.topleft.down.to.point.bottomright.curvepath"),
            .init(id: "nyc.memorial", name: "9/11 Memorial", query: "9/11 Memorial New York", symbol: "building.columns.fill"),
            .init(id: "nyc.met", name: "The Metropolitan Museum of Art", query: "Metropolitan Museum of Art New York", symbol: "paintpalette.fill"),
            .init(id: "nyc.highline", name: "The High Line", query: "The High Line New York", symbol: "leaf.fill"),
            .init(id: "nyc.grandcentral", name: "Grand Central Terminal", query: "Grand Central Terminal New York", symbol: "tram.fill")
        ]
    )

    static let paris = CityGuideConfiguration(
        city: .paris,
        sections: [
            .init(id: "route", title: "Маршрут миграции", steps: [
                .init(id: "paris.visa", title: "Определите визовую категорию по цели поездки", detail: "Мастер France-Visas учитывает гражданство, тип паспорта, цель и срок поездки. Он подсказывает нужную категорию и список подтверждений для подачи.", url: URL(string: "https://france-visas.gouv.fr/en/visa-wizard")!),
                .init(id: "paris.vls", title: "Проверьте, нужно ли валидировать VLS-TS", detail: "Откройте эту процедуру, только если у вас именно виза VLS-TS. Тип визы определяет, нужна ли онлайн-валидация и какие действия выполнить после приезда.", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F16162")!),
                .init(id: "paris.anef", title: "Проверьте, применима ли для вашего ВНЖ процедура ANEF", detail: "ANEF обслуживает перечисленные на портале заявления, продления и другие процедуры для иностранцев. Если нужного действия там нет, проверьте инструкцию вашей префектуры.", url: URL(string: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/")!),
                .init(id: "paris.work", title: "Подтвердите право на работу по своей визе или ВНЖ", detail: "Право на работу зависит от категории визы или карты пребывания. До начала работы проверьте условия своего документа и необходимость отдельного разрешения.", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728")!)
            ]),
            .init(id: "arrival", title: "Первые 30 дней", steps: [
                .init(id: "paris.arrival.visa", title: "Выполните действие, указанное именно в вашей визе", detail: "VLS-TS нужно валидировать онлайн в ANEF и оплатить сбор в течение 3 месяцев после въезда. Если виза требует оформить карту пребывания, порядок другой — следуйте отметке в визе и официальной инструкции.", url: URL(string: "https://france-visas.gouv.fr/en/web/france-visas/votre-arrivee-en-france")!),
                .init(id: "paris.arrival.documents", title: "Подготовьте адрес, документы и медицинское покрытие", detail: "Храните копии паспорта, подтверждения жилья и подачи. Условия доступа к Assurance Maladie/PUMa зависят от работы и проживания во Франции.", url: URL(string: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie")!)
            ]),
            .init(id: "employment", title: "Работа и проверка работодателя", steps: [
                .init(id: "paris.employer.verify", title: "Сверьте юридическое лицо и данные в договоре", detail: "Проверьте компанию в официальном каталоге предприятий по названию или SIREN/SIRET и сопоставьте адрес и реквизиты с оффером. Запись в каталоге не подтверждает подлинность конкретной вакансии.", url: URL(string: "https://annuaire-entreprises.data.gouv.fr/")!),
                .init(id: "paris.employer.right", title: "Проверьте право на работу и проверку документа", detail: "Право зависит от категории документа. В предусмотренных законом случаях работодатель подтверждает его подлинность в префектуре минимум за 2 рабочих дня до найма; есть исключения.", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728")!)
            ]),
            .init(id: "long-term", title: "Карта пребывания и продление", steps: [
                .init(id: "paris.long-term.route", title: "Определите процедуру для своего типа визы или карты", detail: "После окончания VLS-TS дальнейший порядок зависит от основания и отметки в документе. Проверьте, подаётся ли заявление через ANEF или через свою префектуру.", url: URL(string: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/")!),
                .init(id: "paris.long-term.deadline", title: "Заранее проверьте срок подачи на продление", detail: "Через ANEF заявление подаётся не раньше чем за 4 месяца и не позже чем за 2 месяца до окончания документа. Список документов зависит от типа разрешения — ориентируйтесь на официальную страницу своей процедуры.", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/N110")!)
            ])
        ],
        resources: [
            .init(id: "paris.visas", title: "France-Visas", symbol: "doc.text.magnifyingglass", url: URL(string: "https://france-visas.gouv.fr/en/")!),
            .init(id: "paris.anef", title: "ANEF", symbol: "person.text.rectangle.fill", url: URL(string: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/")!),
            .init(id: "paris.legal", title: "Mairie de Paris Centre · Legal advice", symbol: "person.2.fill", url: URL(string: "https://mairiepariscentre.paris.fr/pages/un-nouveau-rendez-vous-mensuel-pour-que-les-etrangers-puissent-s-informer-de-leurs-droits-32723")!),
            .init(id: "paris.health", title: "Assurance Maladie · PUMa", symbol: "cross.case.fill", url: URL(string: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie")!),
            .init(id: "paris.transit", title: "RATP", symbol: "tram.fill", url: URL(string: "https://www.ratp.fr/en/itineraires")!),
            .init(id: "paris.emergency", title: "112 · Service-Public.fr", symbol: "phone.fill", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954")!)
        ],
        attractions: [
            .init(id: "paris.eiffel", name: "Tour Eiffel", query: "Eiffel Tower Paris", symbol: "sparkles"),
            .init(id: "paris.louvre", name: "Musée du Louvre", query: "Louvre Museum Paris", symbol: "building.columns.fill"),
            .init(id: "paris.notredame", name: "Notre-Dame de Paris", query: "Notre-Dame Cathedral Paris", symbol: "building.columns"),
            .init(id: "paris.arc", name: "Arc de Triomphe", query: "Arc de Triomphe Paris", symbol: "archway"),
            .init(id: "paris.montmartre", name: "Montmartre · Sacré-Cœur", query: "Sacré-Cœur Montmartre Paris", symbol: "mountain.2.fill"),
            .init(id: "paris.orsay", name: "Musée d’Orsay", query: "Musée d'Orsay Paris", symbol: "paintpalette.fill"),
            .init(id: "paris.luxembourg", name: "Jardin du Luxembourg", query: "Jardin du Luxembourg Paris", symbol: "leaf.fill"),
            .init(id: "paris.pompidou", name: "Centre Pompidou", query: "Centre Pompidou Paris", symbol: "building.2.fill")
        ]
    )

    static let london = CityGuideConfiguration(
        city: .london,
        sections: [
            .init(id: "route", title: "Маршрут миграции", steps: [
                .init(id: "london.route", title: "Проверьте визу для въезда в Великобританию", detail: "Правила зависят от гражданства, цели и срока поездки. На GOV.UK выберите подходящий тип разрешения и проверьте порядок подачи.", url: URL(string: "https://www.gov.uk/apply-to-come-to-the-uk")!),
                .init(id: "london.evisa", title: "Откройте UKVI eVisa и сверьте данные", detail: "В eVisa отображаются статус и его условия, включая право на работу или учёбу. Подключите паспорт к UKVI account и проверьте данные перед поездкой.", url: URL(string: "https://www.gov.uk/evisa/set-up-ukvi-account")!),
                .init(id: "london.work", title: "Проверьте право на работу по своему статусу", detail: "Условия работы зависят от визового маршрута: могут действовать ограничения по работодателю или типу работы. Проверьте условия своего статуса до трудоустройства.", url: URL(string: "https://www.gov.uk/browse/visas-immigration/work-visas")!),
                .init(id: "london.gp", title: "Найдите поблизости GP practice", detail: "Найдите GP surgery по лондонскому почтовому индексу и отправьте заявку на регистрацию. По NHS регистрация бесплатна; для неё не нужен NHS number, подтверждение адреса или иммиграционного статуса.", url: URL(string: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/")!)
            ]),
            .init(id: "arrival", title: "Первые 30 дней", steps: [
                .init(id: "london.arrival.evisa", title: "Настройте UKVI account и проверьте eVisa", detail: "Сверьте имя, паспорт и условия статуса. National Insurance number может уже отображаться в eVisa; если его нет и вы планируете работать, подайте заявку онлайн. Начать работу можно до его получения, если право на работу подтверждено.", url: URL(string: "https://www.gov.uk/evisa/view-evisa-get-share-code-prove-immigration-status")!),
                .init(id: "london.arrival.gp", title: "Зарегистрируйтесь у местного GP", detail: "В Англии регистрация в GP practice бесплатна. Для неё не требуются NHS number, подтверждение адреса или иммиграционного статуса.", url: URL(string: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/")!)
            ]),
            .init(id: "employment", title: "Работа и проверка работодателя", steps: [
                .init(id: "london.employer.right", title: "Подтвердите право на работу до начала работы", detail: "Работодатель проверяет право на работу до её начала. Можно передать ему share code из UKVI account или подходящий иммиграционный документ; британцы и ирландцы показывают паспорт.", url: URL(string: "https://www.gov.uk/prove-right-to-work")!),
                .init(id: "london.employer.verify", title: "Проверьте работодателя, спонсорство и вакансию", detail: "Сверьте компанию с Companies House и, если ваш маршрут требует спонсора, с реестром GOV.UK. Свяжитесь с работодателем через официальный сайт; запись в реестре не подтверждает конкретный оффер. Не платите за вакансию.", url: URL(string: "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers")!)
            ]),
            .init(id: "long-term", title: "Постоянное проживание: ILR", steps: [
                .init(id: "london.ilr.route", title: "Проверьте, есть ли у вас путь к ILR", detail: "ILR — британский статус постоянного проживания, а не американская Green Card. Основания, срок проживания и требования различаются по визовым маршрутам. Правительство объявило о планах увеличить базовый срок с 5 до 10 лет; по состоянию на декабрь 2026 года новые правила ещё не вступили в силу.", url: URL(string: "https://www.gov.uk/indefinite-leave-to-remain")!),
                .init(id: "london.ilr.requirements", title: "Сверьте требования именно для своей категории", detail: "Перед подачей проверьте срок проживания, ограничения на выезды, подтверждения и дату, с которой разрешено подать заявление для вашего маршрута.", url: URL(string: "https://www.gov.uk/indefinite-leave-to-remain")!)
            ])
        ],
        resources: [
            .init(id: "london.gov", title: "GOV.UK · Visas", symbol: "doc.text.magnifyingglass", url: URL(string: "https://www.gov.uk/browse/visas-immigration")!),
            .init(id: "london.ukvi", title: "UKVI · eVisa", symbol: "person.text.rectangle.fill", url: URL(string: "https://www.gov.uk/evisa")!),
            .init(id: "london.council", title: "Find your local council", symbol: "building.2.fill", url: URL(string: "https://www.gov.uk/find-local-council")!),
            .init(id: "london.health", title: "NHS · GP registration", symbol: "cross.case.fill", url: URL(string: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/")!),
            .init(id: "london.transit", title: "TfL", symbol: "tram.fill", url: URL(string: "https://tfl.gov.uk/plan-a-journey/")!),
            .init(id: "london.emergency", title: "999 / 112 · UK Emergency", symbol: "phone.fill", url: URL(string: "https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers")!)
        ],
        attractions: [
            .init(id: "london.museum", name: "The British Museum", query: "The British Museum London", symbol: "building.columns.fill"),
            .init(id: "london.tower", name: "Tower Bridge", query: "Tower Bridge London", symbol: "bridge"),
            .init(id: "london.toweroflondon", name: "Tower of London", query: "Tower of London", symbol: "building.2.fill"),
            .init(id: "london.westminster", name: "Palace of Westminster · Big Ben", query: "Palace of Westminster Big Ben London", symbol: "building.columns"),
            .init(id: "london.eye", name: "London Eye", query: "London Eye", symbol: "circle.dashed.inset.filled"),
            .init(id: "london.naturalhistory", name: "Natural History Museum", query: "Natural History Museum London", symbol: "leaf.fill"),
            .init(id: "london.hydepark", name: "Hyde Park", query: "Hyde Park London", symbol: "tree.fill"),
            .init(id: "london.buckingham", name: "Buckingham Palace", query: "Buckingham Palace London", symbol: "building.fill")
        ]
    )
}

/// Number of checklist steps in a city guide (the home screen shows "N of M steps" for it).
enum CityGuideProgress {
    static func stepCount(for city: MapCity) -> Int {
        let guide: CityGuideConfiguration
        switch city {
        case .newYork: guide = .newYork
        case .paris: guide = .paris
        case .london: guide = .london
        case .istanbul: guide = .istanbul
        case .dubai: guide = .dubai
        default: return 0
        }
        return guide.sections.reduce(0) { $0 + $1.steps.count }
    }
}

struct NewYorkGuideView: View {
    @ObservedObject var store: MigraStore
    @AppStorage("migrahelp.city-guide.progress.new-york") private var progress = "[]"
    var body: some View { CityRelocationGuideView(store: store, guide: .newYork, progress: $progress) }
}

struct ParisGuideView: View {
    @ObservedObject var store: MigraStore
    @AppStorage("migrahelp.city-guide.progress.paris") private var progress = "[]"
    var body: some View { CityRelocationGuideView(store: store, guide: .paris, progress: $progress) }
}

struct LondonGuideView: View {
    @ObservedObject var store: MigraStore
    @AppStorage("migrahelp.city-guide.progress.london") private var progress = "[]"
    var body: some View { CityRelocationGuideView(store: store, guide: .london, progress: $progress) }
}

struct CityRelocationGuideView: View {
    @ObservedObject var store: MigraStore
    let guide: CityGuideConfiguration
    @Binding var progress: String
    @State private var showCityMap = false

    private var completed: Set<String> {
        guard let data = progress.data(using: .utf8),
              let ids = try? JSONDecoder().decode([String].self, from: data) else { return [] }
        return Set(ids)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ModuleHero(theme: .city, eyebrow: "Переезд и адаптация", title: guide.city.title,
                           subtitle: "Официальные инструкции и службы для выбранного города. Отмеченные шаги сохраняются отдельно для каждого города.")
                Text("Требования зависят от гражданства, цели поездки и статуса. Откройте официальный источник и проверьте свою категорию.")
                    .font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)

                Button { showCityMap = true } label: {
                    Label("Открыть карту выбранного города", systemImage: "map.fill")
                        .font(.system(size: 14, weight: .semibold)).frame(maxWidth: .infinity)
                        .padding(14).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(.white)
                }

                ForEach(guide.sections) { section in
                    checklistSection(section)
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("Городские службы").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                    ForEach(guide.resources) { resource in
                        Link(destination: resource.url) {
                            HStack(spacing: 12) {
                                Image(systemName: resource.symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.migraBlue)
                                    .frame(width: 40, height: 40).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                                Text(resource.title).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                                Spacer(minLength: 0)
                                Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.slate)
                            }.padding(11).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
                        }.buttonStyle(.plain)
                    }
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("Достопримечательности").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                    ForEach(guide.attractions) { attraction in
                        if let query = attraction.query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
                           let url = URL(string: "https://maps.apple.com/?q=\(query)") {
                            Link(destination: url) {
                                HStack(spacing: 11) {
                                    Image(systemName: attraction.symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(ModuleTheme.city.tint)
                                        .frame(width: 38, height: 38).background(ModuleTheme.city.tint.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
                                    Text(attraction.name).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                                    Spacer()
                                    Image(systemName: "map").font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.migraBlue)
                                }.padding(10).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                            }.buttonStyle(.plain)
                        }
                    }
                }

                NoticeCard(text: "Это общий маршрут, а не юридическая консультация. Обязательные шаги, сроки и документы зависят от гражданства, основания и вида статуса. Проверяйте официальные ссылки перед действием.", symbol: "info.circle.fill", tint: .amber)
            }.padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle(guide.city.title)
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showCityMap) {
            NavigationStack {
                MapExploreView(store: store, initialCity: guide.city)
                    .navigationTitle(guide.city.title)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { showCityMap = false } } }
            }
        }
    }

    @ViewBuilder
    private func checklistSection(_ section: CityGuideChecklistSection) -> some View {
        let completedInSection = section.steps.filter { completed.contains($0.id) }.count
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(section.title).font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Spacer()
                Text("\(completedInSection) / \(section.steps.count)")
                    .font(.system(size: 12, weight: .bold)).foregroundStyle(Color.migraBlue)
            }
            ProgressView(value: Double(completedInSection), total: Double(max(section.steps.count, 1))).tint(Color.emerald)
            ForEach(section.steps.indices, id: \.self) { index in
                let step = section.steps[index]
                let isComplete = completed.contains(step.id)
                HStack(alignment: .top, spacing: 11) {
                    Button { toggle(step.id) } label: {
                        Image(systemName: isComplete ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 22)).foregroundStyle(isComplete ? Color.emerald : Color.migraBlue)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(isComplete ? "Отметить незавершённым" : "Отметить выполненным")
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .firstTextBaseline, spacing: 5) {
                            Text("\(index + 1).")
                            Text(step.title)
                        }.font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                        Text(step.detail).font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                        Link(destination: step.url) { Label("Официальная инструкция", systemImage: "arrow.up.right.square") }
                            .font(.system(size: 11, weight: .semibold))
                    }
                }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
            }
        }
    }

    private func toggle(_ id: String) {
        var next = completed
        if next.contains(id) { next.remove(id) } else { next.insert(id) }
        if let data = try? JSONEncoder().encode(next.sorted()), let value = String(data: data, encoding: .utf8) { progress = value }
    }
}
