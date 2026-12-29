import Charts
import CoreLocation
import SwiftUI
import UIKit

private struct PresencePeriod: Codable, Identifiable {
    var id = UUID()
    var arrival: Date
    var departure: Date
}

private struct PresenceMonth: Identifiable {
    let date: Date
    let days: Int
    var id: Date { date }
}

struct PresenceCalculatorView: View {
    @Environment(\.dismiss) private var dismiss
    @AppStorage("migrahelp.kz.presence.periods") private var encodedPeriods = "[]"
    @State private var arrival = Calendar.current.startOfDay(for: .now)
    @State private var departure = Calendar.current.startOfDay(for: .now)
    @State private var windowEnd = Calendar.current.startOfDay(for: .now)
    @State private var errorMessage: String?

    private var calendar: Calendar {
        var value = Calendar(identifier: .gregorian)
        value.timeZone = TimeZone(identifier: "Asia/Almaty") ?? .current
        return value
    }
    /// Date pickers use the device calendar; counting uses Kazakhstan days. Convert by calendar day so a trip
    /// picked on a phone outside UTC+5 is not stored (and counted) one day off.
    private func almatyDay(_ date: Date) -> Date {
        calendar.date(from: Calendar.current.dateComponents([.year, .month, .day], from: date)) ?? calendar.startOfDay(for: date)
    }
    private func dayText(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(date: .abbreviated, time: .omitted, timeZone: calendar.timeZone))
    }
    private var periods: [PresencePeriod] {
        guard let data = encodedPeriods.data(using: .utf8) else { return [] }
        let decoder = JSONDecoder(); decoder.dateDecodingStrategy = .iso8601
        guard let decoded = try? decoder.decode([PresencePeriod].self, from: data) else { return [] }
        return decoded.sorted { $0.arrival < $1.arrival }
    }
    private var daysInWindow: Int {
        let end = almatyDay(windowEnd)
        guard let oneYearAgo = calendar.date(byAdding: .year, value: -1, to: end),
              let windowStart = calendar.date(byAdding: .day, value: 1, to: oneYearAgo) else { return 0 }
        var presentDays = Set<Date>()
        for period in periods {
            let first = max(calendar.startOfDay(for: period.arrival), windowStart)
            let last = min(calendar.startOfDay(for: period.departure), end)
            guard first <= last else { continue }
            var day = first
            while day <= last {
                presentDays.insert(day)
                guard let next = calendar.date(byAdding: .day, value: 1, to: day) else { break }
                day = next
            }
        }
        return presentDays.count
    }
    private var monthly: [PresenceMonth] {
        let today = almatyDay(windowEnd)
        guard let start = calendar.date(byAdding: .month, value: -11, to: today),
              let first = calendar.dateInterval(of: .month, for: start)?.start else { return [] }
        return (0..<12).compactMap { offset in
            guard let monthStart = calendar.date(byAdding: .month, value: offset, to: first),
                  let interval = calendar.dateInterval(of: .month, for: monthStart) else { return nil }
            let last = min(calendar.date(byAdding: .day, value: -1, to: interval.end) ?? interval.end, today)
            let days = periods.reduce(into: 0) { total, period in
                let startDay = max(calendar.startOfDay(for: period.arrival), interval.start)
                let endDay = min(calendar.startOfDay(for: period.departure), last)
                if startDay <= endDay, let count = calendar.dateComponents([.day], from: startDay, to: endDay).day { total += count + 1 }
            }
            return PresenceMonth(date: monthStart, days: days)
        }
    }

    private var yearStart: Date {
        calendar.date(from: calendar.dateComponents([.year], from: .now)) ?? .now
    }

    private var countPanel: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("\(daysInWindow)").font(.system(size: 47, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Text("/ 183 дней").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.slate)
            }
            // yearStart is in Kazakhstan time and can be later than the device's "today" (e.g. on 31 December
            // in Moscow after 22:00), which made the closed range invalid and crashed the screen.
            let today = Calendar.current.startOfDay(for: .now)
            DatePicker("Последний день периода", selection: $windowEnd, in: min(yearStart, today)...today, displayedComponents: .date)
                .font(.system(size: 12)).tint(.indigo)
            ProgressView(value: min(Double(daysInWindow) / 183, 1)).tint(daysInWindow >= 183 ? .emerald : .indigo)
                .animation(.spring(response: 0.45, dampingFraction: 0.8), value: daysInWindow)
            if daysInWindow >= 183 {
                Text("Порог дней достигнут. Проверьте остальные условия налогового резидентства.")
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
            } else {
                Text("До порога по дням: \(183 - daysInWindow)")
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
            }
        }
    }

    private var addTripPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Добавить поездку").font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink)
            DatePicker("Дата въезда", selection: $arrival, displayedComponents: .date).tint(.indigo)
            DatePicker("Дата выезда", selection: $departure, in: arrival..., displayedComponents: .date).tint(.indigo)
            Button(action: addPeriod) {
                Label("Сохранить период", systemImage: "plus.circle.fill").font(.system(size: 13, weight: .semibold))
                    .frame(maxWidth: .infinity).padding(12).background(Color.indigo, in: RoundedRectangle(cornerRadius: 13)).foregroundStyle(.white)
            }
        }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var chartPanel: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Дни по месяцам").font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink)
            Chart(monthly) { month in
                BarMark(x: .value("Месяц", month.date, unit: .month), y: .value("Дни", month.days))
                    .foregroundStyle(Color.indigo.gradient).cornerRadius(4)
            }
            .chartYScale(domain: 0...max(31, monthly.map(\.days).max() ?? 31))
            .chartXAxis { AxisMarks(values: .stride(by: .month, count: 2)) { _ in AxisValueLabel(format: Date.FormatStyle(timeZone: calendar.timeZone).month(.abbreviated)) } }
            .environment(\.calendar, calendar)
            .environment(\.timeZone, calendar.timeZone)
            .frame(height: 160)
        }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var legalPanel: some View {
        VStack(alignment: .leading, spacing: 9) {
            Label("Это счётчик дней, не заключение о резидентстве и не расчёт налога.", systemImage: "info.circle.fill")
                .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.amber)
            Text("Статья 222 Налогового кодекса РК (2026) предусматривает критерий 183 дней в последовательном 12-месячном периоде (включая дни въезда и выезда), а также отдельный критерий центра жизненных интересов. Укажите последний день любого проверяемого периода в текущем налоговом году. Международные договоры и конкретный вид дохода могут повлиять на результат. Сверьте календарь с налоговым консультантом или КГД.")
                .font(.system(size: 11)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
            Link("Статья 222 НК РК · Әділет", destination: URL(string: "https://adilet.zan.kz/rus/docs/K2500000214")!)
            Link("Пояснение КГД о резидентстве", destination: URL(string: "https://www.gov.kz/memleket/entities/kgd-sko/press/news/details/1293708?lang=ru")!)
        }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var periodsPanel: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Поездки").font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink)
            ForEach(periods) { period in
                HStack {
                    Text("\(dayText(period.arrival)) — \(dayText(period.departure))")
                        .font(.system(size: 12)).foregroundStyle(Color.ink)
                    Spacer()
                    Button(role: .destructive) { remove(period) } label: { Image(systemName: "trash") }
                        .accessibilityLabel("Удалить")
                }
            }
        }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    PageHeader(eyebrow: "183 дня · РК", title: "Калькулятор пребывания")
                    Text("Учитываются даты въезда и выезда, включая оба дня.").font(.system(size: 12)).foregroundStyle(Color.slate)
                    countPanel
                    addTripPanel
                    chartPanel
                    legalPanel
                    if !periods.isEmpty { periodsPanel }
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .navigationTitle("Пребывание и налоги")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Готово") { dismiss() } } }
            .alert("Проверьте даты", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("ОК", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
        .presentationDetents([.large])
    }

    private func addPeriod() {
        guard arrival <= departure, departure <= .now else { errorMessage = "Выберите корректный период, который уже начался и не заканчивается в будущем."; return }
        var values = periods
        values.append(PresencePeriod(arrival: almatyDay(arrival), departure: almatyDay(departure)))
        let sorted = values.sorted { $0.arrival < $1.arrival }
        for pair in zip(sorted, sorted.dropFirst()) where pair.0.departure >= pair.1.arrival {
            errorMessage = "Периоды пересекаются. Объедините соседние поездки, чтобы дни не задваивались."
            return
        }
        save(sorted)
    }

    private func remove(_ period: PresencePeriod) { save(periods.filter { $0.id != period.id }) }
    private func save(_ values: [PresencePeriod]) {
        let encoder = JSONEncoder(); encoder.dateEncodingStrategy = .iso8601
        guard let data = try? encoder.encode(values), let result = String(data: data, encoding: .utf8) else { return }
        withAnimation(.spring(response: 0.4, dampingFraction: 0.82)) { encodedPeriods = result }
    }
}

struct DocumentDraftView: View {
    @StateObject private var backend = SupabaseService.shared
    @State private var purpose = "Запросить разъяснение по оформлению документов"
    @State private var authority = ""
    @State private var language = "Қазақша"
    @State private var draft = ""
    @State private var isGenerating = false
    @State private var errorMessage: String?
    @State private var showCopied = false
    private let languages = ["Қазақша", "Русский"]

    var body: some View {
        NavigationStack {
            Form {
                Section("Сведения для черновика") {
                    TextField("Кому (госорган или организация)", text: $authority)
                    TextField("Что хотите попросить или уточнить", text: $purpose, axis: .vertical).lineLimit(2...5)
                    Picker("Язык", selection: $language) { ForEach(languages, id: \.self) { Text($0) } }
                }
                Section {
                    Button {
                        Task { await generate() }
                    } label: {
                        HStack { Spacer(); if isGenerating { ProgressView() }; Text(LocalizedStringKey(isGenerating ? "Готовлю текст…" : "Создать черновик")).fontWeight(.semibold); Spacer() }
                    }.disabled(isGenerating || purpose.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                } footer: {
                    Text("Отправляя запрос, вы передаёте цель обращения и выбранные поля профиля серверу MigraHelp и провайдеру AI. Не вводите номера документов и лишние персональные данные.")
                }
                if !draft.isEmpty {
                    Section("Черновик · проверьте перед отправкой") {
                        Text(draft).font(.system(size: 13)).textSelection(.enabled)
                        ShareLink(item: draft) { Label("Поделиться / сохранить текст", systemImage: "square.and.arrow.up") }
                        Button { UIPasteboard.general.string = draft; showCopied = true } label: { Label("Скопировать", systemImage: "doc.on.doc") }
                    }
                }
                Section {
                    Text("AI создаёт только проект текста. Он не является официальной формой, не отправляет заявление и не заменяет проверку требований адресатом. Подпись и подачу выполните через указанный государственный сервис.")
                        .font(.system(size: 11)).foregroundStyle(Color.slate)
                }
            }
            .navigationTitle("Генератор заявления")
            .navigationBarTitleDisplayMode(.inline)
            .alert("Не удалось подготовить черновик", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
            .alert("Скопировано", isPresented: $showCopied) { Button("Готово", role: .cancel) {} }
        }
        .presentationDetents([.large])
    }

    @MainActor private func generate() async {
        guard backend.session != nil else { errorMessage = "Войдите в аккаунт, чтобы использовать генератор."; return }
        isGenerating = true
        defer { isGenerating = false }
        do { draft = try await backend.generateDocumentDraft(purpose: purpose, authority: authority, language: language) }
        catch { errorMessage = error.localizedDescription }
    }
}

/// Generates a local, editable-by-hand form without making an AI or network request.
struct OfflineDocumentGeneratorView: View {
    private enum FormKind: String, CaseIterable, Identifiable {
        case inquiry = "Заявление / запрос в госорган"
        case accommodation = "Подтверждение проживания"
        var id: String { rawValue }
    }

    @State private var kind: FormKind = .inquiry
    @State private var fullName = ""
    @State private var passport = ""
    @State private var address = ""
    @State private var recipient = ""
    @State private var purpose = ""
    @State private var pdfURL: URL?
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Выберите шаблон") {
                    Picker("Тип документа", selection: $kind) {
                        ForEach(FormKind.allCases) { item in Text(LocalizedStringKey(item.rawValue)).tag(item) }
                    }
                }
                Section("Ваши данные") {
                    TextField("ФИО полностью", text: $fullName)
                    TextField("Паспорт (при необходимости)", text: $passport)
                    TextField("Адрес проживания", text: $address, axis: .vertical).lineLimit(1...3)
                }
                Section(kind == .inquiry ? "Кому и по какому вопросу" : "Данные принимающей стороны") {
                    TextField(kind == .inquiry ? "Государственный орган" : "ФИО принимающей стороны", text: $recipient)
                    TextField(kind == .inquiry ? "Суть обращения" : "Период проживания / примечание", text: $purpose, axis: .vertical).lineLimit(2...4)
                }
                Section {
                    Button { createPDF() } label: {
                        Label("Сформировать PDF на устройстве", systemImage: "doc.badge.plus")
                    }.disabled(fullName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    if let pdfURL {
                        ShareLink(item: pdfURL) { Label("Сохранить или отправить PDF", systemImage: "square.and.arrow.up") }
                    }
                }
                Section {
                    Text("Это автоматически заполненный черновик, а не утверждённый государством бланк или юридическая консультация. Проверьте требования адресата, заполните недостающие данные и подпишите документ только после проверки.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Шаблоны документов")
            .navigationBarTitleDisplayMode(.inline)
            .alert("Не удалось создать PDF", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
        .presentationDetents([.large])
    }

    private func createPDF() {
        let name = fullName.trimmingCharacters(in: .whitespacesAndNewlines)
        let today = Date.now.formatted(date: .long, time: .omitted)
        let title = kind == .inquiry ? "ЗАЯВЛЕНИЕ / ЗАПРОС" : "ПОДТВЕРЖДЕНИЕ ПРОЖИВАНИЯ"
        let bodyText: String
        if kind == .inquiry {
            bodyText = "Прошу рассмотреть обращение по следующему вопросу:\n\n\(purpose.isEmpty ? "[Укажите вопрос]" : purpose)\n\nПриложения: [перечислите документы при наличии].\n\nПрошу направить ответ по указанным контактным данным."
        } else {
            bodyText = "Настоящим подтверждаю, что предоставляю место проживания по адресу:\n\n\(address.isEmpty ? "[Укажите полный адрес]" : address)\n\nСведения о периоде и условиях проживания:\n\(purpose.isEmpty ? "[Укажите период и дополнительные сведения]" : purpose)\n\nДокумент не заменяет обязательные уведомления или регистрацию, если они требуются применимыми правилами."
        }
        let content = "\(kind == .inquiry ? "Адресат: \(recipient.isEmpty ? "[государственный орган]" : recipient)\n\n" : "Принимающая сторона: \(recipient.isEmpty ? "[ФИО]" : recipient)\n\n")Заявитель: \(name)\nПаспорт: \(passport.isEmpty ? "[при необходимости]" : passport)\nАдрес: \(address.isEmpty ? "[укажите адрес]" : address)\n\n\(bodyText)\n\nДата: \(today)\n\nПодпись: __________________________"

        let page = CGRect(x: 0, y: 0, width: 595, height: 842)
        let renderer = UIGraphicsPDFRenderer(bounds: page)
        let data = renderer.pdfData { context in
            context.beginPage()
            let margin: CGFloat = 48
            let titleAttributes: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 18), .foregroundColor: UIColor.label]
            let bodyAttributes: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 12), .foregroundColor: UIColor.label]
            ("MIGRAHELP\n\n\(title)" as NSString).draw(in: CGRect(x: margin, y: margin, width: page.width - 2 * margin, height: 72), withAttributes: titleAttributes)
            let text = content as NSString
            let textRect = CGRect(x: margin, y: margin + 100, width: page.width - 2 * margin, height: page.height - 2 * margin - 100)
            let measured = text.boundingRect(with: CGSize(width: textRect.width, height: .greatestFiniteMagnitude), options: [.usesLineFragmentOrigin], attributes: bodyAttributes, context: nil)
            if measured.height <= textRect.height {
                text.draw(in: textRect, withAttributes: bodyAttributes)
            } else {
                let lineHeight = UIFont.systemFont(ofSize: 12).lineHeight
                let charsPerPage = max(300, Int(textRect.height / lineHeight) * 62)
                var start = 0
                while start < text.length {
                    if start > 0 { context.beginPage() }
                    let length = min(charsPerPage, text.length - start)
                    text.substring(with: NSRange(location: start, length: length)).draw(in: textRect, withAttributes: bodyAttributes)
                    start += length
                }
            }
        }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("MigraHelp-\(UUID().uuidString).pdf")
        do {
            try data.write(to: url, options: .atomic)
            pdfURL = url
        } catch { errorMessage = error.localizedDescription }
    }
}

struct SOSSupportView: View {
    @StateObject private var location = LocationProvider()
    @State private var originCountry = ""
    @State private var showingLocationAlert = false
    @State private var waitingForLocation = false
    @Environment(\.openURL) private var openURL

    private let emergencies: [(String, String, String)] = [
        ("112", "Единый экстренный номер", "phone.fill"),
        ("101", "Пожарные и спасатели", "flame.fill"),
        ("102", "Полиция", "shield.lefthalf.filled"),
        ("103", "Скорая помощь", "cross.case.fill"),
        ("104", "Аварийная газовая служба", "wind")
    ]

    @ViewBuilder private var originSummary: some View {
        if originCountry.isEmpty {
            Text("Выберите страну гражданства в профиле, затем найдите её посольство или консульство на карте.")
                .font(.system(size: 12)).foregroundStyle(Color.slate)
        } else {
            Text("Ищем представительство для страны: \(originCountry)")
                .font(.system(size: 12)).foregroundStyle(Color.slate)
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 17) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("ЭКСТРЕННО И КОНСУЛЬСКИ").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(.red)
                        Text("Помощь рядом").font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        Text("Звонок выполняется только после нажатия и подтверждения на iPhone.").font(.system(size: 12)).foregroundStyle(Color.slate)
                    }
                    VStack(spacing: 9) {
                        ForEach(emergencies, id: \.0) { item in
                            if let url = URL(string: "tel:\(item.0)") {
                                Link(destination: url) {
                                    HStack(spacing: 12) {
                                        Image(systemName: item.2).font(.system(size: 15, weight: .semibold)).foregroundStyle(.red).frame(width: 38, height: 38).background(Color.red.opacity(0.09), in: RoundedRectangle(cornerRadius: 12))
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(LocalizedStringKey(item.1)).font(.system(size: 12, weight: .medium)).foregroundStyle(Color.slate)
                                            Text(item.0).font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                                        }
                                        Spacer()
                                        Image(systemName: "phone.arrow.up.right.fill").foregroundStyle(.red)
                                    }.padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
                                }
                            }
                        }
                    }
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Консульская помощь").font(.system(size: 17, weight: .bold)).foregroundStyle(Color.ink)
                        originSummary
                        Button {
                            if let point = location.location { openEmbassySearch(near: point) }
                            else { waitingForLocation = true; location.requestLocation() }
                        } label: {
                            Label("Найти консульство в Картах", systemImage: "map.fill").font(.system(size: 13, weight: .semibold))
                                .frame(maxWidth: .infinity).padding(12).background(Color.indigo.opacity(0.10), in: RoundedRectangle(cornerRadius: 12)).foregroundStyle(Color.indigo)
                        }
                        Button("Искать без геопозиции") { openEmbassySearch(near: nil) }
                            .font(.system(size: 11, weight: .medium))
                        Link("Официальный сайт МИД РК", destination: URL(string: "https://www.gov.kz/memleket/entities/mfa?lang=ru")!)
                        Text("Результаты поиска в Картах не являются проверенным каталогом. Сверьте адрес и часы приёма с сайтом самого представительства или МИД.")
                            .font(.system(size: 11)).foregroundStyle(Color.slate)
                    }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 17))
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Правовая консультация").font(.system(size: 17, weight: .bold)).foregroundStyle(Color.ink)
                        Text("Для первичной справочной информации используйте официальные каналы Министерства юстиции. Доступность бесплатной помощи зависит от вопроса и предусмотренных законом условий.")
                            .font(.system(size: 12)).foregroundStyle(Color.slate)
                        Link("Правовая информационная служба · gov.kz", destination: URL(string: "https://www.gov.kz/memleket/entities/adilet/press/news/details/540538?lang=ru")!)
                        Link("Позвонить в единый контакт-центр 1414", destination: URL(string: "tel:1414")!)
                        Link("Номер 119 · бесплатный звонок со стационарного", destination: URL(string: "tel:119")!)
                        Link("Гарантированная государством юридическая помощь", destination: URL(string: "https://www.gov.kz/memleket/entities/adilet-mng/activities/22327?lang=ru")!)
                    }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 17))
                    Link("Полезные телефоны · gov.kz, раздел «О Казахстане»", destination: URL(string: "https://www.gov.kz/article/19305?lang=ru")!)
                    Text("Номера экстренных служб проверены по gov.kz. Звоните только при реальной необходимости.")
                        .font(.system(size: 10)).foregroundStyle(Color.slate)
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .navigationTitle("SOS и помощь")
            .navigationBarTitleDisplayMode(.inline)
            .task { await loadProfile() }
            .onChange(of: location.location) { point in
                guard waitingForLocation, let point else { return }
                waitingForLocation = false
                openEmbassySearch(near: point)
            }
            .onChange(of: location.message) { value in showingLocationAlert = value != nil }
            // Clear the message so the same error is shown again on the next tap (onChange ignores equal values).
            .alert("Геопозиция", isPresented: $showingLocationAlert) { Button("Понятно", role: .cancel) { location.message = nil; waitingForLocation = false } } message: { Text(LocalizedStringKey(location.message ?? "")) }
        }
        .presentationDetents([.large])
    }

    @MainActor private func loadProfile() async {
        if let profile = try? await SupabaseService.shared.fetchProfile() { originCountry = profile.originCountry ?? "" }
    }

    private func openEmbassySearch(near point: DeviceLocation?) {
        let query = originCountry.isEmpty ? "embassy consulate" : "\(originCountry) embassy consulate"
        var components = URLComponents(string: "https://maps.apple.com/")!
        components.queryItems = [URLQueryItem(name: "q", value: query)]
        if let point { components.queryItems?.append(URLQueryItem(name: "ll", value: "\(point.latitude),\(point.longitude)")) }
        if let url = components.url { openURL(url) }
    }
}
