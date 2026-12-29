import SwiftUI

/// Istanbul and Dubai relocation guides (same model as NewYorkGuide.swift; same content as web/src/data/cityGuidesTurkeyUAE.ts).
extension CityGuideConfiguration {
    static let istanbul = CityGuideConfiguration(
        city: .istanbul,
        sections: [
            .init(id: "route", title: "Маршрут миграции", steps: [
                .init(id: "istanbul.visa", title: "Проверьте визовый режим для въезда в Турцию", detail: "Правила зависят от гражданства: безвизовый въезд, e-Visa или виза консульства. Без вида на жительство можно находиться в Турции только в пределах срока визы или безвизового режима.", url: URL(string: "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa")!),
                .init(id: "istanbul.ikamet", title: "Подайте на вид на жительство (ikamet izni) вовремя", detail: "ВНЖ обязателен, если вы остаётесь дольше срока визы, безвизового режима или 90 дней. Заявление заполняют в системе e-İkamet, затем приходят на приём в миграционную службу провинции с документами. Паспорт должен быть действителен на 60 дней дольше запрашиваемого срока.", url: URL(string: "https://e-ikamet.goc.gov.tr/")!),
                .init(id: "istanbul.work", title: "Проверьте разрешение на работу", detail: "Работать можно только с разрешением на работу (çalışma izni). Заявку подаёт работодатель через систему e-İzin Министерства труда. Действующее разрешение на работу заменяет вид на жительство.", url: URL(string: "https://www.turkiye.gov.tr/csgb-yabancilarin-calisma-izinleri-otomasyon-sistemi")!),
                .init(id: "istanbul.ykn", title: "Получите YKN и пароль e-Devlet", detail: "Вместе с ВНЖ присваивается номер иностранца YKN — 11 цифр, обычно начинается с 99. С картой ВНЖ получите пароль e-Devlet в отделении PTT: через e-Devlet регистрируют телефон, смотрят записи SGK и адрес.", url: URL(string: "https://www.turkiye.gov.tr/non-citizens")!)
            ]),
            .init(id: "arrival", title: "Первые 30 дней", steps: [
                .init(id: "istanbul.arrival.address", title: "Зарегистрируйте адрес", detail: "Адрес вносится в систему адресной регистрации (adres kayıt). Кто приехал с ВНЖ или разрешением на работу из консульства, должен зарегистрироваться не позднее 20 рабочих дней после въезда. В остальных случаях сроки уточните в миграционной службе.", url: URL(string: "https://www.goc.gov.tr/")!),
                .init(id: "istanbul.arrival.imei", title: "Зарегистрируйте телефон, привезённый из-за границы", detail: "Телефон с иностранной покупки работает в турецких сетях без регистрации 120 дней с даты въезда, затем блокируется. Владельцы YKN регистрируют IMEI через e-Devlet, предварительно оплатив сбор в банке, налоговой или онлайн в GİB. Один телефон раз в 3 года.", url: URL(string: "https://tuketici.btk.gov.tr/merkezi-cihaz-kayit-sistemi")!),
                .init(id: "istanbul.arrival.tax", title: "Оформите налоговый номер", detail: "Налоговый номер (vergi kimlik numarası) нужен для банка, аренды и покупок в рассрочку. Иностранцы могут подать заявку онлайн на портале GİB.", url: URL(string: "https://dijital.gib.gov.tr/foreigners/kimlikNoBasvuru")!),
                .init(id: "istanbul.arrival.quake", title: "Узнайте пункт сбора при землетрясении", detail: "Стамбул находится в сейсмоопасной зоне. Найдите ближайший пункт сбора (toplanma alanı) в сервисе AFAD на e-Devlet и соберите тревожный рюкзак.", url: URL(string: "https://www.turkiye.gov.tr/afet-ve-acil-durum-yonetimi-acil-toplanma-alani-sorgulama")!)
            ]),
            .init(id: "employment", title: "Работа и проверка работодателя", steps: [
                .init(id: "istanbul.employer.permit", title: "Не начинайте работу без разрешения", detail: "Разрешение на работу оформляет работодатель до начала работы. Работа без разрешения может привести к отмене ВНЖ и запрету въезда.", url: URL(string: "https://www.csgb.gov.tr/")!),
                .init(id: "istanbul.employer.sgk", title: "Проверьте, что работодатель платит SGK", detail: "Работник по трудовому договору застрахован в SGK — это пенсия и медицина. Записи о стаже видны в e-Devlet. По вопросам трудовых прав звоните ALO 170.", url: URL(string: "https://www.sgk.gov.tr/")!)
            ]),
            .init(id: "long-term", title: "Долгосрочный ВНЖ и продление", steps: [
                .init(id: "istanbul.renewal", title: "Продлевайте ВНЖ заранее", detail: "Заявление на продление подают не раньше чем за 60 дней до окончания ВНЖ и в любом случае до его истечения. После подачи выдаётся документ, с которым можно оставаться в Турции до решения.", url: URL(string: "https://e-ikamet.goc.gov.tr/")!),
                .init(id: "istanbul.long-term", title: "Узнайте условия бессрочного ВНЖ", detail: "Бессрочный ВНЖ (uzun dönem ikamet izni) можно получить после 8 лет непрерывного проживания по ВНЖ, при стабильном доходе, медицинской страховке и без социальной помощи за последние 3 года. Выезды больше 6 месяцев за год прерывают срок.", url: URL(string: "https://www.goc.gov.tr/")!)
            ])
        ],
        resources: [
            .init(id: "istanbul.goc", title: "Göç İdaresi Başkanlığı", symbol: "doc.text.magnifyingglass", url: URL(string: "https://www.goc.gov.tr/")!),
            .init(id: "istanbul.eikamet", title: "e-İkamet", symbol: "person.text.rectangle.fill", url: URL(string: "https://e-ikamet.goc.gov.tr/")!),
            .init(id: "istanbul.edevlet", title: "e-Devlet · Non-citizens", symbol: "building.2.fill", url: URL(string: "https://www.turkiye.gov.tr/non-citizens")!),
            .init(id: "istanbul.health", title: "SGK · Genel Sağlık Sigortası", symbol: "cross.case.fill", url: URL(string: "https://www.sgk.gov.tr/Content/Post/742c02df-68e1-422c-a387-fa2e4326b015/Genel-Saglik-Sigortasi-nedir-2023-01-25-11-25-46")!),
            .init(id: "istanbul.transit", title: "İETT · Istanbul transport", symbol: "tram.fill", url: URL(string: "https://www.iett.istanbul/")!),
            .init(id: "istanbul.emergency", title: "112 · Acil Çağrı", symbol: "phone.fill", url: URL(string: "https://www.112.gov.tr/")!)
        ],
        attractions: [
            .init(id: "istanbul.hagiasophia", name: "Ayasofya", query: "Hagia Sophia Istanbul", symbol: "building.columns.fill"),
            .init(id: "istanbul.bluemosque", name: "Sultanahmet Camii", query: "Sultan Ahmed Mosque Istanbul", symbol: "moon.stars.fill"),
            .init(id: "istanbul.topkapi", name: "Topkapı Sarayı", query: "Topkapi Palace Istanbul", symbol: "building.fill"),
            .init(id: "istanbul.bazaar", name: "Kapalıçarşı", query: "Grand Bazaar Istanbul", symbol: "bag.fill"),
            .init(id: "istanbul.galata", name: "Galata Kulesi", query: "Galata Tower Istanbul", symbol: "building.columns"),
            .init(id: "istanbul.cistern", name: "Yerebatan Sarnıcı", query: "Basilica Cistern Istanbul", symbol: "water.waves"),
            .init(id: "istanbul.dolmabahce", name: "Dolmabahçe Sarayı", query: "Dolmabahce Palace Istanbul", symbol: "sparkles"),
            .init(id: "istanbul.bosphorus", name: "Boğaziçi · Kadıköy vapuru", query: "Kadikoy ferry pier Istanbul", symbol: "ferry.fill")
        ]
    )

    static let dubai = CityGuideConfiguration(
        city: .dubai,
        sections: [
            .init(id: "route", title: "Маршрут миграции", steps: [
                .init(id: "dubai.visa", title: "Определите тип визы и ВНЖ", detail: "Виды виз и резидентства зависят от цели: работа, семья, учёба, инвестиции, Golden или Green Visa. Начните со справочника видов виз на официальном портале u.ae.", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas")!),
                .init(id: "dubai.work-bundle", title: "Пройдите шаги рабочей визы", detail: "Рабочую визу оформляет работодатель. Порядок: разрешение на въезд, медицинское освидетельствование, биометрия, Emirates ID и разрешение на проживание. Рабочая виза выдаётся на 2 года и продлевается.", url: URL(string: "https://icp.gov.ae/en/faq/")!),
                .init(id: "dubai.medical", title: "Пройдите медосмотр", detail: "Заявители от 18 лет проходят медосмотр в государственных центрах медицинского освидетельствования (в Дубае — Dubai Health, сеть Salem). Проверяют в том числе на ВИЧ и туберкулёз; для ряда профессий список шире.", url: URL(string: "https://u.ae/en/information-and-services/health-and-fitness/Health-and-travel/health-conditions-for-uae-residence-visa")!),
                .init(id: "dubai.insurance", title: "Проверьте медицинскую страховку", detail: "В Дубае работодатель обязан застраховать работника, а спонсор — членов семьи. Без страховки резидентскую визу не выдадут и не продлят.", url: URL(string: "https://u.ae/en/information-and-services/health-and-fitness/Healthcare-access-and-insurance/getting-a-health-insurance")!)
            ]),
            .init(id: "arrival", title: "Первые 30 дней", steps: [
                .init(id: "dubai.arrival.eid", title: "Получите Emirates ID и UAE PASS", detail: "Emirates ID обязателен для всех резидентов, включая детей. Он нужен для банка, SIM-карты и госуслуг. Через UAE PASS вы входите на госпорталы, в том числе u.ae.", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/emirates-id")!),
                .init(id: "dubai.arrival.ejari", title: "Зарегистрируйте договор аренды в Ejari", detail: "Договор аренды в Дубае регистрируется в Ejari Земельного департамента Дубая — онлайн, в приложении Dubai REST или в центрах Trustee. Без регистрации не подключат свет и воду.", url: URL(string: "https://dubailand.gov.ae/en/eservices/register-renew-tenancy-contract/")!),
                .init(id: "dubai.arrival.dewa", title: "Подключите DEWA", detail: "Подключение электричества и воды связано с Ejari: после регистрации договора DEWA присылает письмо с данными о залоге и ссылкой на оплату.", url: URL(string: "https://u.ae/en/information-and-services/housing/public-utilities")!),
                .init(id: "dubai.arrival.bank", title: "Откройте банковский счёт", detail: "Обычно нужны Emirates ID, действующая резидентская виза, паспорт и справка о зарплате или письмо работодателя. Зарплата по закону перечисляется через систему WPS на счёт.", url: URL(string: "https://u.ae/en/information-and-services/finance-and-investment/banking-in-uae")!)
            ]),
            .init(id: "employment", title: "Работа и проверка работодателя", steps: [
                .init(id: "dubai.employer.permit", title: "Работайте только с разрешением MOHRE", detail: "Работать в ОАЭ без действующего разрешения на работу MOHRE незаконно. Сверьте, что в трудовом договоре MOHRE указаны ваша должность и зарплата из оффера. Испытательный срок — не больше 6 месяцев.", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/work-permits")!),
                .init(id: "dubai.employer.iloe", title: "Подпишитесь на страхование от потери работы", detail: "Участие в программе ILOE обязательно для работников частного сектора, за неподписку — штраф. Если работодатель задерживает зарплату, звоните в колл-центр MOHRE 80084 или подайте жалобу в приложении MOHRE.", url: URL(string: "https://u.ae/en/information-and-services/jobs/Workplace-regulations/insurance/unemployment-insurance-scheme")!)
            ]),
            .init(id: "long-term", title: "Продление и долгосрочные визы", steps: [
                .init(id: "dubai.renewal", title: "Продлевайте визу и Emirates ID вовремя", detail: "Emirates ID можно продлить за 6 месяцев до окончания. После отмены или истечения ВНЖ даётся льготный период — до 6 месяцев в зависимости от категории. За просрочку начисляются штрафы, проверить их можно на сайте GDRFA.", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Visa-information/general-provisions-for-the-residence-visa")!),
                .init(id: "dubai.golden", title: "Узнайте о Golden и Green Visa", detail: "Постоянного вида на жительство в ОАЭ нет: долгосрочные визы продлеваемые. Golden Visa выдаётся на 5 или 10 лет (инвесторы, предприниматели, таланты, выпускники), Green Visa — на 5 лет (квалифицированные специалисты, фрилансеры, инвесторы).", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/golden-visa")!)
            ])
        ],
        resources: [
            .init(id: "dubai.icp", title: "ICP · Identity and Citizenship", symbol: "doc.text.magnifyingglass", url: URL(string: "https://icp.gov.ae/")!),
            .init(id: "dubai.gdrfa", title: "GDRFA Dubai", symbol: "person.text.rectangle.fill", url: URL(string: "https://gdrfad.gov.ae/")!),
            .init(id: "dubai.uae", title: "u.ae · UAE Government portal", symbol: "building.2.fill", url: URL(string: "https://u.ae/")!),
            .init(id: "dubai.health", title: "Dubai Health · Medical fitness", symbol: "cross.case.fill", url: URL(string: "https://dubaihealth.ae/medical-fitness-centers")!),
            .init(id: "dubai.transit", title: "RTA · nol", symbol: "tram.fill", url: URL(string: "https://www.rta.ae/wps/portal/rta/ae/public-transport/Nol-Home")!),
            .init(id: "dubai.emergency", title: "999 / 998 / 997 · UAE Emergency", symbol: "phone.fill", url: URL(string: "https://u.ae/en/information-and-services/justice-safety-and-the-law/Safety/handling-emergencies")!)
        ],
        attractions: [
            .init(id: "dubai.burj", name: "Burj Khalifa", query: "Burj Khalifa Dubai", symbol: "building.fill"),
            .init(id: "dubai.mall", name: "The Dubai Mall", query: "The Dubai Mall", symbol: "bag.fill"),
            .init(id: "dubai.fahidi", name: "Al Fahidi Historical Neighbourhood", query: "Al Fahidi Historical Neighbourhood Dubai", symbol: "building.columns.fill"),
            .init(id: "dubai.creek", name: "Dubai Creek · Abra", query: "Dubai Creek abra station", symbol: "ferry.fill"),
            .init(id: "dubai.future", name: "Museum of the Future", query: "Museum of the Future Dubai", symbol: "sparkles"),
            .init(id: "dubai.frame", name: "Dubai Frame", query: "Dubai Frame", symbol: "photo.artframe"),
            .init(id: "dubai.kite", name: "Kite Beach", query: "Kite Beach Dubai", symbol: "sun.max.fill"),
            .init(id: "dubai.marina", name: "Dubai Marina", query: "Dubai Marina", symbol: "water.waves")
        ]
    )

}

struct IstanbulGuideView: View {
    @ObservedObject var store: MigraStore
    @AppStorage("migrahelp.city-guide.progress.istanbul") private var progress = "[]"
    var body: some View { CityRelocationGuideView(store: store, guide: .istanbul, progress: $progress) }
}

struct DubaiGuideView: View {
    @ObservedObject var store: MigraStore
    @AppStorage("migrahelp.city-guide.progress.dubai") private var progress = "[]"
    var body: some View { CityRelocationGuideView(store: store, guide: .dubai, progress: $progress) }
}
