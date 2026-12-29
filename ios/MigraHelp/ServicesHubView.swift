import SwiftUI

/// "Сервисы" tab: daily-life modules (health, work, family, language, auto) and practical tools.
struct ServicesHubView: View {
    @ObservedObject var store: MigraStore
    @ObservedObject private var config = AppConfig.shared
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var destinationCity = "Astana"
    @State private var tool: ToolRoute?
    @State private var showPaywall = false
    @ObservedObject private var premium = PremiumAccess.shared
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    private var premiumBadge: String? { premium.canPurchase && !premium.isPremium ? "Premium" : nil }
    @State private var path: [ServiceRoute] = LaunchOptions.servicePath

    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    private var activeCity: MapCity {
        MapCity.destination(countryCode: destinationCountry, cityName: destinationCity)
    }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    PageHeader(eyebrow: "Пункт назначения", title: activeCity.title)
                    Text("Персональный маршрут, карта и службы для выбранного города.")
                        .font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                    if destinationCountry.uppercased() == "KZ" {
                        kazakhstanServices
                    } else {
                        internationalCityServices
                    }
                }
                .padding(20).readableContent()
            }
            .background(Color.canvas.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: ServiceRoute.self) { route in destination(route) }
            .sheet(isPresented: $showPaywall) { PaywallView() }
            .sheet(item: $tool) { route in
                switch route {
                case .presence: PresenceCalculatorView()
                case .calendar: LegalizationCalendarView()
                case .letter: DocumentDraftView()
                case .forms: OfflineDocumentGeneratorView()
                case .sos: SOSSupportView()
                }
            }
        }
    }

    @ViewBuilder private var kazakhstanServices: some View {
        LazyVGrid(columns: columns, spacing: 12) {
            NavigationLink { HealthModuleView() } label: { ModuleTile(theme: .health, title: "Медицина", detail: "Аналоги лекарств, поликлиника") }
            NavigationLink { WorkModuleView() } label: { ModuleTile(theme: .work, title: "Работа и ИП", detail: "Зарплата на руки, открытие ИП") }
            NavigationLink { FamilyModuleView() } label: { ModuleTile(theme: .family, title: "Семья и учёба", detail: "Школа, сад, дипломы, вузы") }
            NavigationLink { PhrasebookView() } label: { ModuleTile(theme: .language, title: "Разговорник", detail: "Русский и казахский с озвучкой") }
        }.buttonStyle(PressableStyle())

        if activeCity == .almaty {
            NavigationLink { AlmatyGuideView() } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "Где поесть, отели, Золотой квадрат, достопримечательности")
            }.buttonStyle(PressableStyle())
        }

        NavigationLink { KandasHubView() } label: { ModuleWideTile(theme: .kandas, title: "Кандасам", detail: "Статус, ВНЖ, гражданство, регионы и субсидии") }
            .buttonStyle(PressableStyle())
        NavigationLink { AutoModuleView() } label: { ModuleWideTile(theme: .auto, title: "Авто", detail: "Обмен прав, ввоз и регистрация автомобиля") }
            .buttonStyle(PressableStyle())

        VStack(alignment: .leading, spacing: 10) {
            Text("Первые шаги и безопасность").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            NavigationLink { GuideDetailView(guide: GuideLibrary.first30Days) } label: {
                ModuleRow(symbol: "calendar.badge.checkmark", tint: ModuleTheme.work.tint, title: "Первые 30 дней", detail: "SIM-карта, банк, жильё, страховка, транспорт")
            }
            NavigationLink { DocumentScanView(store: store) } label: {
                ModuleRow(symbol: "doc.viewfinder.fill", tint: .indigo, title: "Проверка документов по фото", detail: "Что истекает и чего не хватает", badge: premiumBadge)
            }
            NavigationLink { FraudProtectionView() } label: {
                ModuleRow(symbol: "shield.lefthalf.filled", tint: ModuleTheme.safety.tint, title: "Защита от мошенников", detail: "Проверка работодателя, схемы обмана, жалоба")
            }
            NavigationLink { ExpensePlannerView() } label: {
                ModuleRow(symbol: "banknote.fill", tint: ModuleTheme.budget.tint, title: "Калькулятор расходов", detail: "Разрешения, страховка, пошлины, переводы")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.temporaryResidence) } label: {
                ModuleRow(symbol: "person.text.rectangle.fill", tint: ModuleTheme.work.tint, title: "Разрешение на временное проживание (РВП)", detail: "Основания, документы, срок")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.permanentResidence) } label: {
                ModuleRow(symbol: "person.crop.square.filled.and.at.rectangle.fill", tint: ModuleTheme.work.tint, title: "Вид на жительство (ПМЖ)", detail: "Удостоверение, РВП на время рассмотрения")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.iin) } label: {
                ModuleRow(symbol: "number.square.fill", tint: ModuleTheme.work.tint, title: "ИИН: в ЦОН и онлайн в QazETA (пилот)", detail: "Бесплатно, 1 рабочий день")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.eta) } label: {
                ModuleRow(symbol: "airplane.arrival", tint: ModuleTheme.work.tint, title: "Электронное разрешение на въезд ETA (QazETA)", detail: "Что известно и где проверить")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.housing) } label: {
                ModuleRow(symbol: "house.fill", tint: ModuleTheme.work.tint, title: "Аренда жилья и уведомление о прибытии", detail: "Договор, проверка собственника, 3 рабочих дня")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.banking) } label: {
                ModuleRow(symbol: "creditcard.fill", tint: ModuleTheme.budget.tint, title: "Банковский счёт и переводы", detail: "Счёт нерезиденту, переводы, защита карты")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.labourPermit) } label: {
                ModuleRow(symbol: "doc.badge.clock.fill", tint: ModuleTheme.work.tint, title: "Разрешение трудовому иммигранту", detail: "Работа у физлиц · eGov.kz · предоплата ИПН")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.eaeuWork) } label: {
                ModuleRow(symbol: "person.2.fill", tint: ModuleTheme.work.tint, title: "Работа для граждан ЕАЭС", detail: "Трудовой договор, РВП, ИИН, ОСМС")
            }
            NavigationLink { GuideDetailView(guide: GuideLibrary.foreignerInsurance) } label: {
                ModuleRow(symbol: "cross.case.fill", tint: ModuleTheme.health.tint, title: "Медстрахование для иностранцев", detail: "ОСМС, ДМС и бесплатная помощь")
            }
        }.buttonStyle(.plain)

        VStack(alignment: .leading, spacing: 10) {
            Text("Инструменты").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            NavigationLink { LawUpdatesView() } label: {
                ModuleRow(symbol: "newspaper.fill", tint: .orange, title: "Изменения в законах", detail: "Новые правила со ссылкой на источник")
            }
            NavigationLink { MigrationPathsView() } label: {
                ModuleRow(symbol: "point.topleft.down.to.point.bottomright.curvepath", tint: .emerald, title: "Маршрут миграции", detail: "Инструкции для выбранного города")
            }
            NavigationLink { MapExploreView(store: store, initialCity: activeCity) } label: {
                ModuleRow(symbol: "map.fill", tint: .indigo, title: "Карта мест и услуг", detail: "Только места выбранного города")
            }
            Button { tool = .presence } label: {
                ModuleRow(symbol: "calendar.badge.clock", tint: .indigo, title: "Калькулятор пребывания", detail: "Дни в РК · скользящие 12 месяцев")
            }
            Button { tool = .calendar } label: {
                ModuleRow(symbol: "calendar.badge.clock", tint: .emerald, title: "Календарь легализации", detail: "Дедлайны и уведомления 30/14/3")
            }
            if config.features.letterDrafts {
                Button { open(.letter) } label: {
                    ModuleRow(symbol: "doc.text.image", tint: .emerald, title: "Подготовить заявление", detail: "Черновик на русском или қазақша", badge: premiumBadge)
                }
            }
            Button { open(.forms) } label: {
                ModuleRow(symbol: "doc.badge.plus", tint: .indigo, title: "Шаблоны и PDF", detail: "Оффлайн-формы без AI", badge: premiumBadge)
            }
            Button { tool = .sos } label: {
                ModuleRow(symbol: "cross.case.fill", tint: .red, title: "SOS и консульская помощь", detail: "112 · карта · официальные контакты")
            }
        }.buttonStyle(.plain)

        relocationServicesSection
    }

    private var internationalCityServices: some View {
        VStack(alignment: .leading, spacing: 14) {
            cityGuideLink.buttonStyle(PressableStyle())
            NavigationLink { MapExploreView(store: store, initialCity: activeCity) } label: {
                ModuleRow(symbol: "map.fill", tint: .indigo, title: "Карта мест и услуг", detail: "Только места выбранного города")
            }.buttonStyle(.plain)
            if let emergency = GuideLibrary.emergencyGuide(for: activeCity) {
                NavigationLink { GuideDetailView(guide: emergency) } label: {
                    ModuleRow(symbol: "phone.fill", tint: .red, title: "Экстренная помощь", detail: LocalizedStringKey(emergency.summary))
                }.buttonStyle(.plain)
            }
            if let phrasebook = IntlPhrasebookCountry.forCity(activeCity) {
                NavigationLink { IntlPhrasebookView(country: phrasebook) } label: {
                    ModuleRow(symbol: "character.bubble.fill", tint: ModuleTheme.language.tint, title: "Разговорник", detail: LocalizedStringKey(phrasebook.title))
                }.buttonStyle(.plain)
            }
            let guides = GuideLibrary.guides(for: activeCity)
            if !guides.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Пошаговые гиды").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                    ForEach(guides) { guide in
                        NavigationLink { GuideDetailView(guide: guide) } label: {
                            ModuleRow(symbol: guide.symbol, tint: guide.theme.tint, title: LocalizedStringKey(guide.title), detail: LocalizedStringKey(guide.summary))
                        }
                    }
                }.buttonStyle(.plain)
            }
            NavigationLink { LawUpdatesView() } label: {
                ModuleRow(symbol: "newspaper.fill", tint: .orange, title: "Изменения в законах", detail: "Новые правила со ссылкой на источник")
            }.buttonStyle(.plain)
            InternationalToolsSection(countryCode: destinationCountry)
            relocationServicesSection
        }
    }

    /// Every category of the relocation catalog for the active city, opened directly from the hub.
    private var relocationServicesSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text("Сервисы для переезда").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Spacer()
                NavigationLink { RelocationServicesView(city: activeCity) } label: {
                    Text("Все \(RelocationCatalog.serviceCount(for: activeCity))").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.migraBlue)
                }
            }
            LazyVGrid(columns: columns, spacing: 12) {
                ForEach(RelocationCatalog.categories(for: activeCity)) { category in
                    NavigationLink { RelocationCategoryView(city: activeCity, category: category) } label: {
                        RelocationCategoryTile(category: category)
                    }.buttonStyle(PressableStyle())
                }
            }
        }
    }

    @ViewBuilder private var cityGuideLink: some View {
        switch activeCity {
        case .newYork:
            NavigationLink { NewYorkGuideView(store: store) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "USA.gov · USCIS · I-94 · NYC MOIA · MTA")
            }
        case .paris:
            NavigationLink { ParisGuideView(store: store) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "France-Visas · ANEF · Mairie de Paris · RATP")
            }
        case .london:
            NavigationLink { LondonGuideView(store: store) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "GOV.UK · UKVI eVisa · NHS · TfL")
            }
        case .istanbul:
            NavigationLink { IstanbulGuideView(store: store) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "e-İkamet · e-Devlet · SGK · Istanbulkart")
            }
        case .dubai:
            NavigationLink { DubaiGuideView(store: store) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "ICP · GDRFA · Emirates ID · Ejari · RTA")
            }
        case .almaty:
            NavigationLink { AlmatyGuideView() } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "Где поесть, отели, Золотой квадрат, достопримечательности")
            }
        case .astana:
            NavigationLink { MapExploreView(store: store, initialCity: .astana) } label: {
                ModuleWideTile(theme: .city, title: activeCity.title, detail: "Карта услуг и мест Астаны")
            }
        }
    }

    /// Letter templates and PDF forms are Premium once Premium can be purchased.
    private func open(_ route: ToolRoute) {
        if premium.isLocked(.templates) { showPaywall = true } else { tool = route }
    }

    @ViewBuilder private func destination(_ route: ServiceRoute) -> some View {
        switch route {
        case .health: HealthModuleView(initialQuery: LaunchOptions.medicineQuery)
        case .work: WorkModuleView()
        case .salary: SalaryCalculatorView()
        case .family: FamilyModuleView()
        case .phrasebook: PhrasebookView()
        case .kandas: KandasHubView()
        case .kandasSubsidy: KandasSubsidyLoaderView()
        case .auto: AutoModuleView()
        case .map: MapExploreView(store: store)
        case .almaty: AlmatyGuideView()
        }
    }

    private enum ToolRoute: String, Identifiable {
        case presence, calendar, letter, forms, sos
        var id: String { rawValue }
    }
}

private struct ModuleTile: View {
    let theme: ModuleTheme
    let title: LocalizedStringKey
    let detail: LocalizedStringKey

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Image(systemName: theme.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                .frame(width: 42, height: 42).background(.white.opacity(0.22), in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            Spacer(minLength: 0)
            Text(title).font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(.white)
                .lineLimit(2).minimumScaleFactor(0.85)
            Text(detail).font(.system(size: 11)).foregroundStyle(.white.opacity(0.88)).lineLimit(2).multilineTextAlignment(.leading)
        }
        .padding(14)
        .frame(maxWidth: .infinity, minHeight: 150, alignment: .topLeading)
        .background(theme.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        .shadow(color: theme.tint.opacity(0.22), radius: 10, y: 5)
    }
}

private struct ModuleWideTile: View {
    let theme: ModuleTheme
    let title: LocalizedStringKey
    let detail: LocalizedStringKey

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: theme.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                .frame(width: 46, height: 46).background(.white.opacity(0.22), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(.white)
                Text(detail).font(.system(size: 12)).foregroundStyle(.white.opacity(0.88)).multilineTextAlignment(.leading)
            }
            Spacer()
            Image(systemName: "arrow.right").font(.system(size: 14, weight: .bold)).foregroundStyle(.white)
        }
        .padding(14)
        .background(theme.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        .shadow(color: theme.tint.opacity(0.22), radius: 10, y: 5)
    }
}

enum ServiceRoute: String, Hashable {
    case health, work, salary, family, phrasebook, kandas, kandasSubsidy, auto, map, almaty
}

/// Launch arguments used only by Debug builds to open a screen directly (App Store screenshots, UI checks).
/// Example: -MHTab services -MHRoute kandas,kandasSubsidy
enum LaunchOptions {
    private static func value(_ name: String) -> String? {
        #if DEBUG
        let args = ProcessInfo.processInfo.arguments
        guard let index = args.firstIndex(of: name), args.indices.contains(index + 1) else { return nil }
        return args[index + 1]
        #else
        return nil
        #endif
    }

    static var initialTab: String? { value("-MHTab") }
    static var servicePath: [ServiceRoute] {
        (value("-MHRoute") ?? "").split(separator: ",").compactMap { ServiceRoute(rawValue: String($0)) }
    }
    static var medicineQuery: String { value("-MHQuery") ?? "" }
}

/// "Изменения в законах": verified law and rule changes from the `law_updates` table, filtered by destination.
struct LawUpdatesView: View {
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.language") private var language = "ru"
    @Environment(\.openURL) private var openURL
    @State private var onlyMyCountry = true
    @State private var updates: [LawUpdate] = []
    @State private var isLoading = false
    @State private var errorMessage: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text("Проверенные изменения правил для мигрантов со ссылкой на официальный источник.")
                    .font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                Picker("Страна", selection: $onlyMyCountry) {
                    Text("Моя страна").tag(true)
                    Text("Все страны").tag(false)
                }.pickerStyle(.segmented)

                if isLoading && updates.isEmpty {
                    ProgressView().frame(maxWidth: .infinity).padding(.vertical, 30)
                } else if let errorMessage, updates.isEmpty {
                    VStack(spacing: 10) {
                        Text(LocalizedStringKey(errorMessage)).font(.system(size: 13)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                        Button("Повторить") { Task { await load() } }.font(.system(size: 13, weight: .semibold))
                    }.frame(maxWidth: .infinity).padding(.vertical, 24)
                } else if updates.isEmpty {
                    VStack(spacing: 8) {
                        Image(systemName: "newspaper").font(.system(size: 28)).foregroundStyle(Color.slate)
                        Text("Пока нет опубликованных изменений для этой страны.").font(.system(size: 13)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                    }.frame(maxWidth: .infinity).padding(.vertical, 30)
                } else {
                    ForEach(updates) { update in card(update) }
                }
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Изменения в законах").navigationBarTitleDisplayMode(.inline)
        .task(id: onlyMyCountry) { await load() }
        .refreshable { await load() }
    }

    private func card(_ update: LawUpdate) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                Text(countryLabel(update.country)).font(.system(size: 10, weight: .bold)).tracking(0.6).foregroundStyle(Color.migraBlue)
                    .padding(.horizontal, 8).padding(.vertical, 3).background(Color.migraBlue.opacity(0.1), in: Capsule())
                if let date = update.effectiveDate {
                    Text(String(format: appLocalized("Вступает в силу: %@"), premiumDateText(date)))
                        .font(.system(size: 11, weight: .medium)).foregroundStyle(Color.slate)
                }
            }
            Text(LawUpdate.text(update.title, language: language)).font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                .fixedSize(horizontal: false, vertical: true)
            Text(LawUpdate.text(update.summary, language: language)).font(.system(size: 13)).foregroundStyle(Color.slate)
                .fixedSize(horizontal: false, vertical: true)
            if let url = update.sourceURL {
                Button { openURL(url) } label: {
                    Label { Text("Официальный источник").lineLimit(1) } icon: { Image(systemName: "arrow.up.right.square") }
                        .font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.migraBlue)
                }.buttonStyle(.plain)
                Text(url.host ?? url.absoluteString).font(.system(size: 10)).foregroundStyle(.tertiary).lineLimit(1)
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func countryLabel(_ code: String) -> String {
        switch code.lowercased() {
        case "kz": return appLocalized("Казахстан")
        case "us": return appLocalized("США")
        case "gb": return appLocalized("Великобритания")
        case "fr": return appLocalized("Франция")
        case "tr": return appLocalized("Турция")
        case "ae": return appLocalized("ОАЭ")
        default: return code.uppercased()
        }
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            updates = try await SupabaseService.shared.fetchLawUpdates(country: onlyMyCountry ? destinationCountry : nil)
            errorMessage = nil
        } catch {
            errorMessage = "Не удалось загрузить новости. Проверьте интернет и попробуйте ещё раз."
        }
    }
}
