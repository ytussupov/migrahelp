import MapKit
import SwiftUI

// MARK: - Data

struct KandasRegion: Decodable, Identifiable, Hashable {
    let id: UUID
    let code: String
    let nameRU: String
    let adminCenterRU: String
    let latitude: Double
    let longitude: Double
    let quotaYear: Int
    let quotaKandas: Int
    let relocationPaymentMRP: Double
    let rentMonths: Int
    let rentCityMRP: [String: Double]
    let rentRuralMRP: [String: Double]
    let mobilityCertificateMRP: Double
    let rentRatesVerifiedYear: Int?

    enum CodingKeys: String, CodingKey {
        case id, code, latitude, longitude
        case nameRU = "name_ru", adminCenterRU = "admin_center_ru", quotaYear = "quota_year", quotaKandas = "quota_kandas"
        case relocationPaymentMRP = "relocation_payment_mrp", rentMonths = "rent_months"
        case rentCityMRP = "rent_city_mrp", rentRuralMRP = "rent_rural_mrp"
        case mobilityCertificateMRP = "mobility_certificate_mrp", rentRatesVerifiedYear = "rent_rates_verified_year"
    }

    var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: latitude, longitude: longitude) }
    static func == (lhs: Self, rhs: Self) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

struct RoadmapStepRecord: Decodable, Identifiable {
    let stage: String
    let position: Int
    let stepKey: String
    let title: String
    let detail: String
    let documents: [String]
    var id: String { stepKey }

    enum CodingKeys: String, CodingKey {
        case stage, position, title, detail, documents, stepKey = "step_key"
    }
}

private struct RoadmapRecord: Decodable {
    let title: String
    let summary: String?
    let steps: [RoadmapStepRecord]
    enum CodingKeys: String, CodingKey { case title, summary, steps = "roadmap_steps" }
}

extension SupabaseService {
    func fetchKandasRegions() async throws -> [KandasRegion] {
        let data = try await publicRequest(path: "rest/v1/kandas_regions?select=*&order=quota_kandas.desc")
        return try JSONDecoder().decode([KandasRegion].self, from: data)
    }

    /// The kandas_flow roadmap converted into a guide; texts are localized via Localizable.strings.
    func fetchKandasRoadmap() async throws -> Guide {
        let data = try await publicRequest(path: "rest/v1/roadmaps?slug=eq.kandas_flow&select=title,summary,roadmap_steps(stage,position,step_key,title,detail,documents)")
        guard let record = try JSONDecoder().decode([RoadmapRecord].self, from: data).first else { throw BackendError.invalidResponse }
        let order = ["status", "residence", "citizenship", "documents"]
        let steps = record.steps.sorted {
            (order.firstIndex(of: $0.stage) ?? 9, $0.position) < (order.firstIndex(of: $1.stage) ?? 9, $1.position)
        }
        return Guide(id: "kandas.flow", theme: .kandas, symbol: "person.badge.shield.checkmark.fill",
                     title: record.title, summary: record.summary ?? "",
                     steps: steps.map { GuideStep(id: $0.stepKey, title: $0.title, detail: $0.detail, checklist: $0.documents) },
                     links: [GuideLink(title: "Присвоение или продление статуса кандаса · eGov.kz", url: URL(string: "https://egov.kz/ru/services/presale/P663")!),
                             GuideLink(title: "Включение в региональную квоту · eGov.kz", url: URL(string: "https://egov.kz/ru/services/presale/P666")!),
                             GuideLink(title: "Вопросы и ответы для кандасов · erulik.kz", url: URL(string: "https://erulik.kz/faq")!),
                             GuideLink(title: "Справочник для кандасов (PDF)", url: URL(string: "https://oq.gov.kz/uploads/guidelines_for_qandastar_ru.pdf")!)])
    }
}

extension ModuleTheme {
    static let kandas = ModuleTheme(tint: Color(red: 0.0, green: 0.62, blue: 0.80), secondary: Color(red: 0.98, green: 0.78, blue: 0.18), symbol: "sun.max.fill")
}

// MARK: - Subsidy calculator

/// State support for kandas resettling to a quota region (amounts in MRP; 2026 MRP = 4 325 ₸; rates per erulik.kz FAQ, order No. 515).
/// Relocation: one-time per family member. Rent & utilities: monthly per family for `rentMonths`.
/// Mobility certificate: one per family, for buying housing or a mortgage down payment.
struct KandasSubsidyCalculator {
    enum Settlement { case city, rural }

    let familySize: Int
    let settlement: Settlement
    let includeCertificate: Bool
    let region: KandasRegion?
    var mrp: Double = KZPayroll2026.mrp

    private var sizeKey: String { familySize <= 1 ? "1" : familySize <= 4 ? "2-4" : "5+" }

    var relocationMRP: Double { (region?.relocationPaymentMRP ?? 70) * Double(max(familySize, 1)) }
    var monthlyRentMRP: Double {
        let table = settlement == .city
            ? region?.rentCityMRP ?? ["1": 20, "2-4": 25, "5+": 30]
            : region?.rentRuralMRP ?? ["1": 15, "2-4": 18, "5+": 21]
        return table[sizeKey] ?? 0
    }
    var rentMonths: Int { region?.rentMonths ?? 12 }
    var rentTotalMRP: Double { monthlyRentMRP * Double(rentMonths) }
    var certificateMRP: Double { includeCertificate ? (region?.mobilityCertificateMRP ?? 1625) : 0 }
    var totalMRP: Double { relocationMRP + rentTotalMRP + certificateMRP }

    func tenge(_ mrpAmount: Double) -> Double { mrpAmount * mrp }
}

// MARK: - Hub

struct KandasHubView: View {
    @State private var regions: [KandasRegion] = []
    @State private var roadmap: Guide?
    @State private var isLoading = true
    @State private var loadError: String?
    @State private var selectedRegion: KandasRegion?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .kandas, eyebrow: "Qandas · Кандас", title: "Кандасам",
                           subtitle: "Статус, вид на жительство, гражданство, регионы расселения и господдержка.")
                LoadStateView(isLoading: isLoading && regions.isEmpty, error: loadError) { Task { await load() } }

                if let roadmap {
                    NavigationLink { GuideDetailView(guide: roadmap) } label: {
                        ModuleRow(symbol: "point.topleft.down.curvedto.point.bottomright.up.fill", tint: ModuleTheme.kandas.tint,
                                  title: "Путь кандаса", detail: "Статус → ВНЖ → гражданство · документы и переводы", badge: "\(roadmap.steps.count)")
                    }.buttonStyle(.plain)
                }
                if !regions.isEmpty {
                    NavigationLink { KandasSubsidyView(regions: regions) } label: {
                        ModuleRow(symbol: "banknote.fill", tint: ModuleTheme.kandas.tint, title: "Калькулятор субсидий", detail: "Переезд, аренда и сертификат на жильё")
                    }.buttonStyle(.plain)
                    regionsMap
                }
                NavigationLink { GuideDetailView(guide: GuideLibrary.kandasLanguage) } label: {
                    ModuleRow(symbol: "character.book.closed.fill", tint: ModuleTheme.kandas.tint, title: "Язык и алфавит", detail: "Кириллица, латиница и написание ФИО")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.nostrification) } label: {
                    ModuleRow(symbol: "checkmark.seal.fill", tint: ModuleTheme.kandas.tint, title: "Признание дипломов", detail: "Нострификация документов об образовании")
                }.buttonStyle(.plain)
                Link(destination: URL(string: "https://egov.kz/ru/services/presale/P663")!) {
                    ModuleRow(symbol: "person.badge.shield.checkmark.fill", tint: ModuleTheme.kandas.tint, title: "Статус кандаса · eGov.kz", detail: "Бесплатно · присвоение до 30 рабочих дней, продление до 3")
                }.buttonStyle(.plain)
                Link(destination: URL(string: "https://egov.kz/ru/services/presale/P666")!) {
                    ModuleRow(symbol: "mappin.and.ellipse", tint: ModuleTheme.kandas.tint, title: "Включение в региональную квоту · eGov.kz", detail: "Бесплатно · до 14 рабочих дней")
                }.buttonStyle(.plain)
                Link(destination: URL(string: "https://erulik.kz/faq")!) {
                    ModuleRow(symbol: "phone.bubble.fill", tint: ModuleTheme.kandas.tint, title: "Контакты центров адаптации", detail: "Фонд «Отандастар» · erulik.kz · горячая линия 1404")
                }.buttonStyle(.plain)
                NoticeCard(text: "Квоты и размеры выплат устанавливаются ежегодно. По данным фонда «Отандастар», в 2026 году статус кандаса присваивают при переселении в Абайскую, Акмолинскую, Восточно-Казахстанскую, Костанайскую, Павлодарскую, Северо-Казахстанскую или Улытаускую область. Перед подачей заявления уточните условия в центре занятости, ЦОН или на eGov.kz.")
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Кандасам").navigationBarTitleDisplayMode(.inline)
        .sheet(item: $selectedRegion) { region in KandasRegionSheet(region: region) }
        .task { if regions.isEmpty { await load() } }
    }

    private var regionsMap: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Регионы расселения").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Spacer()
                if let year = regions.first?.quotaYear {
                    Text("Квота \(String(year)): \(regions.map(\.quotaKandas).reduce(0, +))").font(.system(size: 11, weight: .bold)).foregroundStyle(ModuleTheme.kandas.tint)
                        .padding(.horizontal, 8).padding(.vertical, 4).background(ModuleTheme.kandas.tint.opacity(0.12), in: Capsule())
                }
            }
            Map(coordinateRegion: .constant(MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 50.9, longitude: 67.5),
                                                               span: MKCoordinateSpan(latitudeDelta: 16, longitudeDelta: 40))),
                annotationItems: regions) { region in
                MapAnnotation(coordinate: region.coordinate) {
                    Button { selectedRegion = region } label: {
                        VStack(spacing: 2) {
                            Text("\(region.quotaKandas)").font(.system(size: 11, weight: .bold, design: .rounded)).foregroundStyle(.white)
                                .padding(.horizontal, 7).padding(.vertical, 5).background(ModuleTheme.kandas.tint, in: Capsule())
                                .overlay(Capsule().stroke(.white, lineWidth: 1.5))
                            Text(LocalizedStringKey(region.adminCenterRU)).font(.system(size: 9, weight: .semibold)).foregroundStyle(Color.ink)
                                .padding(.horizontal, 4).background(.ultraThinMaterial, in: Capsule())
                        }
                    }.buttonStyle(.plain)
                    .accessibilityLabel(Text(LocalizedStringKey(region.nameRU)))
                }
            }
            .frame(height: 240)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            ForEach(regions) { region in
                Button { selectedRegion = region } label: {
                    HStack {
                        Image(systemName: "mappin.circle.fill").foregroundStyle(ModuleTheme.kandas.tint)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(LocalizedStringKey(region.nameRU)).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                            Text(LocalizedStringKey(region.adminCenterRU)).font(.system(size: 11)).foregroundStyle(Color.slate)
                        }
                        Spacer()
                        Text("\(region.quotaKandas)").font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.slate)
                    }
                    .padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                }.buttonStyle(.plain)
            }
        }
    }

    @MainActor private func load() async {
        isLoading = true
        loadError = nil
        defer { isLoading = false }
        do {
            async let regionsTask = SupabaseService.shared.fetchKandasRegions()
            async let roadmapTask = SupabaseService.shared.fetchKandasRoadmap()
            let (loadedRegions, loadedRoadmap) = try await (regionsTask, roadmapTask)
            regions = loadedRegions
            roadmap = loadedRoadmap
        } catch { loadError = error.localizedDescription }
    }
}

private struct KandasRegionSheet: View {
    let region: KandasRegion
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(LocalizedStringKey(region.nameRU)).font(.system(size: 22, weight: .bold, design: .rounded))
                        Text("Административный центр: \(appLocalized(region.adminCenterRU))").font(.system(size: 13)).foregroundStyle(Color.slate)
                    }
                    HStack(spacing: 10) {
                        stat("Квота \(String(region.quotaYear))", "\(region.quotaKandas)")
                        // "%@ МРП" is the translated key; "70 МРП" built as a String was never found and stayed Russian.
                        stat("На переезд", "\(String(Int(region.relocationPaymentMRP))) МРП")
                        stat("Сертификат", "\(String(Int(region.mobilityCertificateMRP))) МРП")
                    }
                    Button { openCenters() } label: {
                        Label("Центры адаптации рядом", systemImage: "map.fill").font(.system(size: 15, weight: .bold))
                            .frame(maxWidth: .infinity).frame(height: 50).foregroundStyle(.white)
                            .background(ModuleTheme.kandas.tint, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    Text("Поиск в Картах Apple. Адреса и часы приёма уточняйте по телефону или на eGov.kz.")
                        .font(.system(size: 11)).foregroundStyle(Color.slate)
                }
                .padding(20).readableContent()
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private func stat(_ title: LocalizedStringKey, _ value: LocalizedStringKey) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.system(size: 10, weight: .semibold)).foregroundStyle(Color.slate)
            Text(value).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(11)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
    }

    private func openCenters() {
        var components = URLComponents(string: "https://maps.apple.com/")!
        components.queryItems = [URLQueryItem(name: "q", value: "центр адаптации кандасов"),
                                 URLQueryItem(name: "ll", value: "\(region.latitude),\(region.longitude)")]
        if let url = components.url { openURL(url) }
    }
}

/// Loads regions, then shows the calculator (used for direct navigation).
struct KandasSubsidyLoaderView: View {
    @State private var regions: [KandasRegion] = []
    @State private var error: String?

    var body: some View {
        Group {
            if regions.isEmpty {
                LoadStateView(isLoading: error == nil, error: error) { Task { await load() } }.padding(20).readableContent()
            } else {
                KandasSubsidyView(regions: regions)
            }
        }
        .task { await load() }
    }

    @MainActor private func load() async {
        error = nil
        do { regions = try await SupabaseService.shared.fetchKandasRegions() }
        catch { self.error = error.localizedDescription }
    }
}

struct KandasSubsidyView: View {
    let regions: [KandasRegion]
    @State private var regionID: UUID?
    @State private var familySize = 3
    @State private var settlement: KandasSubsidyCalculator.Settlement = .city
    @State private var includeCertificate = true

    private var region: KandasRegion? { regions.first { $0.id == regionID } ?? regions.first }
    private var calc: KandasSubsidyCalculator {
        KandasSubsidyCalculator(familySize: familySize, settlement: settlement, includeCertificate: includeCertificate, region: region)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(spacing: 0) {
                    Picker("Регион", selection: Binding(get: { region?.id }, set: { regionID = $0 })) {
                        ForEach(regions) { Text(LocalizedStringKey($0.nameRU)).tag(Optional($0.id)) }
                    }
                    .pickerStyle(.menu).padding(10)
                    Divider()
                    Stepper(value: $familySize, in: 1...15) {
                        Text("Членов семьи: \(familySize)").font(.system(size: 14, weight: .semibold))
                    }.padding(14)
                    Divider()
                    Picker("Место жительства", selection: $settlement) {
                        Text("Город").tag(KandasSubsidyCalculator.Settlement.city)
                        Text("Село").tag(KandasSubsidyCalculator.Settlement.rural)
                    }.pickerStyle(.segmented).padding(14)
                    Divider()
                    Toggle(isOn: $includeCertificate) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Сертификат экономической мобильности").font(.system(size: 14, weight: .semibold))
                            Text("На покупку жилья или первоначальный взнос по ипотеке").font(.system(size: 11)).foregroundStyle(Color.slate)
                        }
                    }.tint(ModuleTheme.kandas.tint).padding(14)
                }
                .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))

                VStack(alignment: .leading, spacing: 4) {
                    Text("Всего господдержки").font(.system(size: 12, weight: .semibold)).foregroundStyle(.white.opacity(0.9))
                    Text(money(calc.tenge(calc.totalMRP))).font(.system(size: 34, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    Text("≈ \(Int(calc.totalMRP)) МРП").font(.system(size: 13)).foregroundStyle(.white.opacity(0.9))
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(18)
                .background(ModuleTheme.kandas.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))

                VStack(alignment: .leading, spacing: 10) {
                    row("На переезд — единовременно", calc.relocationMRP)
                    row("Аренда и коммунальные услуги — \(calc.rentMonths) мес.", calc.rentTotalMRP)
                    Text("\(Int(calc.monthlyRentMRP)) МРП в месяц").font(.system(size: 11)).foregroundStyle(Color.slate)
                    if includeCertificate { row("Сертификат на жильё", calc.certificateMRP) }
                }
                .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))

                NoticeCard(text: "Расчёт ориентировочный: МРП 2026 года — 4 325 ₸. По данным фонда «Отандастар», выплата на переезд — 70 МРП на каждого члена семьи, компенсация аренды и коммунальных услуг — ежемесячно, не дольше 12 месяцев. Размер сертификата экономической мобильности уточните в центре занятости. Выплаты положены только при включении в региональную квоту; окончательную сумму определяет центр занятости.")
                Link("Меры поддержки кандасов · erulik.kz", destination: URL(string: "https://erulik.kz/faq")!)
                    .font(.system(size: 13, weight: .semibold))
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Калькулятор субсидий").navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ title: LocalizedStringKey, _ mrpAmount: Double) -> some View {
        HStack {
            Text(title).font(.system(size: 13)).foregroundStyle(Color.slate)
            Spacer()
            Text(money(calc.tenge(mrpAmount))).font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(Color.ink)
        }
    }

    private func money(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0)).locale(Locale(identifier: "ru_RU"))) + " ₸"
    }
}
