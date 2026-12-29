import Foundation
import SwiftUI

struct DashboardView: View {
    @ObservedObject var store: MigraStore
    let openMap: () -> Void
    let openChat: () -> Void
    @State private var route: DashboardRoute?
    @StateObject private var backend = SupabaseService.shared
    @StateObject private var exchange = NBKExchangeRates()
    @State private var usage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 20)

    private var expiringDocuments: [VaultDocument] {
        store.documents.filter { document in
            guard let expiry = document.expiry else { return false }
            return expiry <= Calendar.current.date(byAdding: .day, value: 120, to: .now) ?? .now
        }
    }
    private var progress: Double { store.steps.isEmpty ? 0 : Double(store.completedSteps) / Double(store.steps.count) }

    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("MIGRAHELP").font(.system(size: 10, weight: .bold)).tracking(1.6).foregroundStyle(Color.migraBlue)
                            Text("Ваш переезд").font(.system(size: 29, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                            Text("План, документы и помощь — в одном месте").font(.system(size: 12)).foregroundStyle(Color.slate)
                        }
                        Spacer()
                        Image(systemName: "globe.central.south.asia.fill")
                            .font(.system(size: 23, weight: .medium)).foregroundStyle(Color.migraBlue)
                            .frame(width: 48, height: 48).background(Color.migraBlue.opacity(0.10), in: Circle())
                    }

                    Button(action: openMap) {
                        HStack(spacing: 14) {
                            Image(systemName: "mappin.and.ellipse").font(.system(size: 19, weight: .semibold)).foregroundStyle(.white)
                                .frame(width: 44, height: 44).background(.white.opacity(0.18), in: RoundedRectangle(cornerRadius: 13))
                            VStack(alignment: .leading, spacing: 3) {
                                Text("Алматы · Казахстан").font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                                Text("Открыть карту мест и услуг").font(.system(size: 11)).foregroundStyle(.white.opacity(0.82))
                            }
                            Spacer()
                            Image(systemName: "arrow.up.right").font(.system(size: 13, weight: .bold)).foregroundStyle(.white)
                        }.padding(15).background(LinearGradient(colors: [Color.indigo, Color(red: 0.34, green: 0.38, blue: 0.88)], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 20))
                    }.buttonStyle(.plain)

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
                                Text("\(store.completedSteps) / \(store.steps.count)")
                                    .font(.system(size: 11, weight: .medium)).foregroundStyle(Color.slate)
                                Text("Шагов завершено").font(.system(size: 10)).foregroundStyle(Color.slate)
                                Spacer(minLength: 0)
                                Text("Продолжить  →").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            }
                        } action: { route = .procedure }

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
                        Text("Полезные инструменты").font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        DashboardActionRow(title: "Калькулятор пребывания", detail: "Дни в РК · скользящие 12 месяцев", icon: "calendar.badge.clock", tint: .indigo) { route = .tax }
                        DashboardActionRow(title: "Подготовить заявление", detail: "Черновик на русском или қазақша", icon: "doc.text.image", tint: .emerald) { route = .letter }
                        DashboardActionRow(title: "Шаблоны и PDF", detail: "Оффлайн-формы без AI", icon: "doc.badge.plus", tint: .indigo) { route = .forms }
                        DashboardActionRow(title: "SOS и консульская помощь", detail: "112 · карта · официальные контакты", icon: "cross.case.fill", tint: .red) { route = .sos }
                    }
                }.padding(20)
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: $route) { destination in
                switch destination {
                case .documents: DocumentVaultView(store: store)
                case .procedure: ChecklistView(store: store)
                case .tax: PresenceCalculatorView()
                case .letter: DocumentDraftView()
                case .forms: OfflineDocumentGeneratorView()
                case .sos: SOSSupportView()
                }
            }
            .task {
                exchange.refresh()
                if let value = try? await backend.fetchPlanUsage() { usage = value }
            }
            .onChange(of: backend.session?.userID) { _ in
                Task { usage = (try? await backend.fetchPlanUsage()) ?? PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 20) }
            }
        }
    }
}

private enum DashboardRoute: String, Identifiable {
    case documents, procedure, tax, letter, forms, sos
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
            dateFormatter.timeZone = TimeZone(secondsFromGMT: 0)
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
