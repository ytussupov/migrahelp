import Foundation
import SwiftUI

struct DashboardView: View {
    @ObservedObject var store: MigraStore
    let openMap: () -> Void
    let openChat: () -> Void
    var openServices: () -> Void = {}
    @State private var route: DashboardRoute?
    @State private var showPaywall = false
    @StateObject private var backend = SupabaseService.shared
    @StateObject private var exchange = NBKExchangeRates()
    @ObservedObject private var config = AppConfig.shared
    @State private var usage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 5)
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var destinationCity = "Astana"
    @AppStorage("migrahelp.migration-path.progress") private var migrationProgressData = "{}"
    @AppStorage("migrahelp.city-guide.progress.new-york") private var newYorkProgressData = "[]"
    @AppStorage("migrahelp.city-guide.progress.paris") private var parisProgressData = "[]"
    @AppStorage("migrahelp.city-guide.progress.london") private var londonProgressData = "[]"
    @AppStorage("migrahelp.city-guide.progress.istanbul") private var istanbulProgressData = "[]"
    @AppStorage("migrahelp.city-guide.progress.dubai") private var dubaiProgressData = "[]"

    private var activeCity: MapCity { MapCity.destination(countryCode: destinationCountry, cityName: destinationCity) }
    private var activeCityTitle: String {
        switch activeCity {
        case .almaty: return "Алматы"
        case .astana: return "Астана"
        case .paris: return "Париж"
        case .london: return "Лондон"
        case .newYork: return "Нью-Йорк"
        case .istanbul: return "Стамбул"
        case .dubai: return "Дубай"
        }
    }
    private var isKazakhstan: Bool { destinationCountry.uppercased() == "KZ" }
    private var progressPrefix: String {
        switch destinationCountry.uppercased() {
        case "FR": return "fr."
        case "US": return "us."
        case "GB", "UK": return "uk."
        default: return "kz."
        }
    }
    private var progressKey: String {
        switch destinationCountry.uppercased() {
        case "FR": return "france"
        case "US": return "unitedStates"
        case "GB", "UK": return "england"
        default: return "kazakhstan"
        }
    }
    private var completedRouteSteps: Set<String> {
        if !isKazakhstan {
            let data: String
            switch activeCity {
            case .newYork: data = newYorkProgressData
            case .paris: data = parisProgressData
            case .london: data = londonProgressData
            case .istanbul: data = istanbulProgressData
            case .dubai: data = dubaiProgressData
            case .almaty, .astana: data = "[]"
            }
            guard let encoded = data.data(using: .utf8),
                  let ids = try? JSONDecoder().decode([String].self, from: encoded) else { return [] }
            return Set(ids)
        }
        guard let data = migrationProgressData.data(using: .utf8) else { return [] }
        if let routes = try? JSONDecoder().decode([String: [String]].self, from: data) {
            return Set(routes[progressKey] ?? [])
        }
        if let legacy = try? JSONDecoder().decode(Set<String>.self, from: data) {
            return Set(legacy.filter { $0.hasPrefix(progressPrefix) })
        }
        return []
    }
    // Must match the real checklists (6 steps for Kazakhstan, 10–11 per city guide); a fixed 5/4 showed "6 of 5" and 275 %.
    private var routeStepCount: Int { max(isKazakhstan ? MigrationPathsView.kazakhstanStepCount : CityGuideProgress.stepCount(for: activeCity), 1) }

    private var expiringDocuments: [VaultDocument] {
        store.documents.filter { document in
            guard let expiry = document.expiry else { return false }
            return expiry <= Calendar.current.date(byAdding: .day, value: 120, to: .now) ?? .now
        }
    }
    private func openTemplate(_ destination: DashboardRoute) {
        if PremiumAccess.shared.isLocked(.templates) { showPaywall = true } else { route = destination }
    }

    private func openMigrationRoute() {
        if isKazakhstan { route = .procedure } else { openServices() }
    }

    private var greeting: String {
        switch Calendar.current.component(.hour, from: .now) {
        case 5..<12: return "Доброе утро"
        case 12..<18: return "Добрый день"
        default: return "Добрый вечер"
        }
    }
    private var progress: Double { min(Double(completedRouteSteps.count) / Double(routeStepCount), 1) }

    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    HStack(alignment: .center) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(LocalizedStringKey(greeting)).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.slate)
                            Text(LocalizedStringKey(activeCityTitle)).font(.system(size: 30, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        }
                        Spacer()
                        Button(action: openMap) {
                            Image(systemName: "map.fill").font(.system(size: 18, weight: .semibold)).foregroundStyle(Color.migraBlue)
                                .frame(width: 46, height: 46).background(Color.card, in: Circle())
                                .shadow(color: .black.opacity(0.06), radius: 6, y: 2)
                        }.accessibilityLabel("Карта мест и услуг")
                    }

                    Button { openMigrationRoute() } label: {
                        HStack(spacing: 16) {
                            ZStack {
                                Circle().stroke(.white.opacity(0.25), lineWidth: 8)
                                Circle().trim(from: 0, to: progress).stroke(.white, style: StrokeStyle(lineWidth: 8, lineCap: .round)).rotationEffect(.degrees(-90))
                                Text("\(Int(progress * 100))%").font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(.white)
                            }
                            .frame(width: 66, height: 66)
                            .animation(.spring(response: 0.5, dampingFraction: 0.8), value: progress)
                            VStack(alignment: .leading, spacing: 5) {
                                Text("Маршрут легализации").font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(.white)
                                Text("\(min(completedRouteSteps.count, routeStepCount)) из \(routeStepCount) шагов завершено").font(.system(size: 12)).foregroundStyle(.white.opacity(0.88))
                                Text("Продолжить  →").font(.system(size: 12, weight: .bold)).foregroundStyle(.white).padding(.top, 2)
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(18)
                        .background(
                            ZStack(alignment: .bottomTrailing) {
                                LinearGradient(colors: [Color.indigo, Color(red: 0.36, green: 0.42, blue: 0.95)], startPoint: .topLeading, endPoint: .bottomTrailing)
                                Image(systemName: "globe.central.south.asia.fill").font(.system(size: 110)).foregroundStyle(.white.opacity(0.10)).offset(x: 24, y: 30)
                            }
                            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous)))
                        .shadow(color: Color.indigo.opacity(0.28), radius: 16, y: 8)
                    }.buttonStyle(PressableStyle())

                    PremiumBanner()

                    VStack(alignment: .leading, spacing: 10) {
                        SectionTitle(title: "На каждый день", action: openServices, actionTitle: "Все сервисы")
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 10) {
                                if isKazakhstan {
                                    if activeCity == .almaty { DailyChip(theme: .city, title: activeCity.title, action: openServices) }
                                    DailyChip(theme: .kandas, title: "Кандасам", action: openServices)
                                    DailyChip(theme: .health, title: "Медицина", action: openServices)
                                    DailyChip(theme: .work, title: "Работа и ИП", action: openServices)
                                    DailyChip(theme: .family, title: "Семья и учёба", action: openServices)
                                    DailyChip(theme: .language, title: "Разговорник", action: openServices)
                                    DailyChip(theme: .auto, title: "Авто", action: openServices)
                                } else {
                                    DailyChip(theme: .city, title: activeCity.title, action: openServices)
                                }
                            }.padding(.vertical, 2)
                        }
                    }

                    LazyVGrid(columns: columns, spacing: 12) {
                        DashboardWidget(title: "Документы", icon: "doc.text.fill", tint: .emerald) {
                            VStack(alignment: .leading, spacing: 9) {
                                Text("\(store.documents.count)").font(.system(size: 28, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                                Text(LocalizedStringKey(expiringDocuments.isEmpty ? "Сохранено в сейфе" : "Требуют внимания"))
                                    .font(.system(size: 11, weight: .medium)).foregroundStyle(expiringDocuments.isEmpty ? Color.slate : Color.amber)
                                Spacer(minLength: 0)
                                Text("Открыть сейф  →").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            }
                        } action: { route = .documents }

                        DashboardWidget(title: "Маршрут", icon: "checklist", tint: .indigo) {
                            VStack(alignment: .leading, spacing: 9) {
                                Text("\(Int(progress * 100))%").font(.system(size: 28, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                                ProgressView(value: progress).tint(.emerald)
                                Text("\(min(completedRouteSteps.count, routeStepCount)) / \(routeStepCount)")
                                    .font(.system(size: 11, weight: .medium)).foregroundStyle(Color.slate)
                                Text("Шагов завершено").font(.system(size: 10)).foregroundStyle(Color.slate)
                                Spacer(minLength: 0)
                                Text("Продолжить  →").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            }
                        } action: { openMigrationRoute() }

                        if isKazakhstan {
                        DashboardWidget(title: "Курс НБРК", icon: "arrow.left.arrow.right", tint: .emerald) {
                            VStack(alignment: .leading, spacing: 7) {
                                if exchange.isLoading {
                                    ProgressView().controlSize(.small)
                                } else if exchange.displayRates.isEmpty {
                                    Text("Нет соединения с НБРК").font(.system(size: 11)).foregroundStyle(Color.slate)
                                } else {
                                    ForEach(exchange.displayRates, id: \.code) { rate in
                                        HStack(alignment: .firstTextBaseline) {
                                            Text(rate.code).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.slate)
                                            Spacer(minLength: 2)
                                            Text(rate.value).font(.system(size: 13, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                                        }
                                    }
                                }
                                Spacer(minLength: 0)
                                if exchange.asOf.isEmpty {
                                    Text("к тенге · официальный курс").font(.system(size: 9)).foregroundStyle(Color.slate)
                                } else {
                                    Text("на \(exchange.asOf)").font(.system(size: 9)).foregroundStyle(Color.slate)
                                }
                            }
                        } action: { exchange.refresh() }
                        } else {
                            DashboardWidget(title: activeCityTitle, icon: "map.fill", tint: .emerald) {
                                VStack(alignment: .leading, spacing: 8) {
                                    Text("Городские службы и карта").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                                    Spacer(minLength: 0)
                                    Text("Открыть маршрут и места  →").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                                }
                            } action: { openServices() }
                        }

                        DashboardWidget(title: "MigraAI", icon: "sparkles", tint: .indigo) {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Спросите о следующем шаге").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                                    .fixedSize(horizontal: false, vertical: true)
                                Spacer(minLength: 0)
                                Text("\(max(usage.monthlyLimit - usage.requestsUsed, 0))")
                                    .font(.system(size: 10, weight: .medium)).foregroundStyle(Color.slate)
                                Text("AI-запросов осталось").font(.system(size: 10)).foregroundStyle(Color.slate)
                                Text("Начать чат  →").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            }
                        } action: { openChat() }
                    }

                    VStack(alignment: .leading, spacing: 11) {
                        Text("Быстрые действия").font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        DashboardActionRow(title: "Проверка документов по фото", detail: "Что истекает и чего не хватает", icon: "doc.viewfinder.fill", tint: .indigo) { route = .scan }
                        if isKazakhstan {
                            DashboardActionRow(title: "Калькулятор пребывания", detail: "Дни в РК · скользящие 12 месяцев", icon: "calendar.badge.clock", tint: .indigo) { route = .tax }
                        }
                        DashboardActionRow(title: "Календарь легализации", detail: "Персональные сроки · напоминания 30/14/3", icon: "calendar.badge.clock", tint: .emerald) { route = .calendar }
                        if isKazakhstan && config.features.letterDrafts {
                            DashboardActionRow(title: "Подготовить заявление", detail: "Черновик на русском или қазақша", icon: "doc.text.image", tint: .emerald) { openTemplate(.letter) }
                        }
                        if isKazakhstan {
                            DashboardActionRow(title: "Шаблоны и PDF", detail: "Оффлайн-формы без AI", icon: "doc.badge.plus", tint: .indigo) { openTemplate(.forms) }
                            DashboardActionRow(title: "SOS и консульская помощь", detail: "112 · карта · официальные контакты", icon: "cross.case.fill", tint: .red) { route = .sos }
                        } else {
                            DashboardActionRow(title: "Службы и маршруты города", detail: "Официальные инструкции и карта", icon: "map.fill", tint: .indigo) { openServices() }
                        }
                    }
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: $route) { destination in
                switch destination {
                case .documents: DocumentVaultView(store: store)
                case .procedure: MigrationPathsView()
                case .tax: PresenceCalculatorView()
                case .calendar: LegalizationCalendarView()
                case .letter: DocumentDraftView()
                case .forms: OfflineDocumentGeneratorView()
                case .sos: SOSSupportView()
                case .scan: NavigationStack { DocumentScanView(store: store) }
                }
            }
            .sheet(isPresented: $showPaywall) { PaywallView() }
            .task {
                if isKazakhstan { exchange.refresh() }
                if let value = try? await backend.fetchPlanUsage() { usage = value }
            }
            .onChange(of: backend.session?.userID) { _ in
                Task { usage = (try? await backend.fetchPlanUsage()) ?? PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 5) }
            }
            .onChange(of: destinationCountry) { country in
                if country.uppercased() == "KZ" { exchange.refresh() }
            }
        }
    }
}

private struct DailyChip: View {
    let theme: ModuleTheme
    let title: LocalizedStringKey
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: theme.symbol).font(.system(size: 17, weight: .semibold)).foregroundStyle(.white)
                    .frame(width: 38, height: 38).background(theme.gradient, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Text(title).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink).lineLimit(2).multilineTextAlignment(.leading)
            }
            .frame(width: 112, height: 104, alignment: .topLeading)
            .padding(12)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(PressableStyle())
    }
}

private enum DashboardRoute: String, Identifiable {
    case documents, procedure, tax, calendar, letter, forms, sos, scan
    var id: String { rawValue }
}

private struct DashboardWidget<Content: View>: View {
    let title: String
    let icon: String
    let tint: Color
    @ViewBuilder let content: Content
    let action: () -> Void

    init(title: String, icon: String, tint: Color, @ViewBuilder content: () -> Content, action: @escaping () -> Void) {
        self.title = title; self.icon = icon; self.tint = tint; self.content = content(); self.action = action
    }

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 7) {
                    Image(systemName: icon).font(.system(size: 12, weight: .bold)).foregroundStyle(tint)
                    Text(LocalizedStringKey(title)).font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.slate)
                    Spacer(minLength: 0)
                }
                content.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }.padding(14).frame(maxWidth: .infinity, minHeight: 148, alignment: .topLeading)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 18))
        }.buttonStyle(.plain).animation(.spring(response: 0.32, dampingFraction: 0.78), value: title)
    }
}

private struct DashboardActionRow: View {
    let title: String
    let detail: String
    let icon: String
    let tint: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: icon).font(.system(size: 15, weight: .semibold)).foregroundStyle(tint)
                    .frame(width: 39, height: 39).background(tint.opacity(0.10), in: RoundedRectangle(cornerRadius: 12))
                VStack(alignment: .leading, spacing: 3) {
                    Text(LocalizedStringKey(title)).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                    Text(LocalizedStringKey(detail)).font(.system(size: 10)).foregroundStyle(Color.slate)
                }
                Spacer()
                Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.slate)
            }.padding(11).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
        }.buttonStyle(.plain).transition(.opacity.combined(with: .move(edge: .bottom)))
    }
}

@MainActor
private final class NBKExchangeRates: ObservableObject {
    struct DisplayRate { let code: String; let value: String }
    @Published private(set) var displayRates: [DisplayRate] = []
    @Published private(set) var asOf = ""
    @Published private(set) var isLoading = false

    func refresh() {
        guard !isLoading else { return }
        isLoading = true
        Task {
            defer { isLoading = false }
            var parts = URLComponents(string: "https://nationalbank.kz/rss/get_rates.cfm")!
            let dateFormatter = DateFormatter()
            dateFormatter.locale = Locale(identifier: "en_US_POSIX")
            // NBK publishes rates for the Kazakhstan calendar day; UTC showed yesterday's rate until 05:00 local time.
            dateFormatter.timeZone = TimeZone(identifier: "Asia/Almaty") ?? TimeZone(secondsFromGMT: 5 * 3600)
            dateFormatter.dateFormat = "dd.MM.yyyy"
            parts.queryItems = [URLQueryItem(name: "fdate", value: dateFormatter.string(from: .now))]
            guard let url = parts.url, let (data, response) = try? await URLSession.shared.data(from: url),
                  (response as? HTTPURLResponse)?.statusCode == 200 else { return }
            let parser = NBKRateParser()
            let xml = XMLParser(data: data)
            xml.delegate = parser
            guard xml.parse() else { return }
            await MainActor.run {
                displayRates = ["USD", "EUR", "RUB"].compactMap { code in
                    guard let value = parser.rates[code] else { return nil }
                    return DisplayRate(code: code, value: value)
                }
                asOf = parser.date
            }
        }
    }
}

private final class NBKRateParser: NSObject, XMLParserDelegate {
    private var field = ""
    private var currency = ""
    private var descriptionValue = ""
    private var quantity = ""
    private var dateValue = ""
    private var isInItem = false
    var rates: [String: String] = [:]
    var date: String { dateValue }

    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?, qualifiedName qName: String?, attributes attributeDict: [String: String] = [:]) {
        field = elementName
        if elementName == "item" { isInItem = true; currency = ""; descriptionValue = ""; quantity = "" }
    }
    func parser(_ parser: XMLParser, foundCharacters string: String) {
        guard isInItem else { return }
        switch field {
        case "title": currency += string.trimmingCharacters(in: .whitespacesAndNewlines)
        case "description": descriptionValue += string.trimmingCharacters(in: .whitespacesAndNewlines)
        case "quant": quantity += string.trimmingCharacters(in: .whitespacesAndNewlines)
        case "pubDate": dateValue += string.trimmingCharacters(in: .whitespacesAndNewlines)
        default: break
        }
    }
    func parser(_ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?, qualifiedName qName: String?) {
        if elementName == "item" {
            let raw = descriptionValue.replacingOccurrences(of: ",", with: ".")
            let amount = Double(raw) ?? 0
            let count = Double(quantity) ?? 1
            if ["USD", "EUR", "RUB"].contains(currency), amount > 0, count > 0 {
                rates[currency] = String(format: "%.2f ₸", amount / count)
            }
            isInItem = false
        }
    }
}
