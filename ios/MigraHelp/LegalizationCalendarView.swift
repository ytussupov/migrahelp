import EventKit
import EventKitUI
import SwiftUI
import UserNotifications

// Personal dates stay on this device. No passport number or immigration status is uploaded.
struct LegalDeadline: Codable, Identifiable, Hashable {
    var id = UUID()
    var title: String
    var dueDate: Date
    var detail: String
    var sourceURL: String?
    var isCompleted = false
}

extension LegalDeadline {
    /// Titles and details are stored as Russian source strings; localize them when shown.
    static let expiryTitlePrefix = "Окончание срока: "

    var localizedTitle: String {
        if title.hasPrefix(Self.expiryTitlePrefix) {
            let documentType = String(title.dropFirst(Self.expiryTitlePrefix.count))
            return appLocalized("Окончание срока:") + " " + appLocalized(documentType)
        }
        return appLocalized(title)
    }

    var localizedDetail: String { appLocalized(detail) }
}

@MainActor
final class LegalizationCalendarStore: ObservableObject {
    static let shared = LegalizationCalendarStore()
    @Published private(set) var deadlines: [LegalDeadline] = []
    private let storageKey = "migrahelp.legalization.deadlines.v1"
    private let notificationPrefix = "migrahelp.legal-deadline."
    private let leadDays = [30, 14, 3]

    private init() {
        loadFromDisk()
        // Deadlines restored from the account on another device replace the local copy.
        NotificationCenter.default.addObserver(forName: .migraCloudSyncDidApply, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in
                self?.loadFromDisk()
                await self?.rescheduleNotifications()
            }
        }
    }

    private func loadFromDisk() {
        if let data = UserDefaults.standard.data(forKey: storageKey),
           let value = try? JSONDecoder().decode([LegalDeadline].self, from: data) { deadlines = value }
        else { deadlines = [] }
    }

    func add(_ deadline: LegalDeadline) async throws {
        deadlines.append(deadline)
        persist()
        await rescheduleNotifications()
    }

    func toggle(_ deadline: LegalDeadline) {
        guard let index = deadlines.firstIndex(where: { $0.id == deadline.id }) else { return }
        deadlines[index].isCompleted.toggle()
        persist()
        Task { await rescheduleNotifications() }
    }

    func delete(_ deadline: LegalDeadline) {
        deadlines.removeAll { $0.id == deadline.id }
        persist()
        Task { await rescheduleNotifications() }
    }

    func deadlines(on date: Date) -> [LegalDeadline] {
        deadlines.filter { Calendar.current.isDate($0.dueDate, inSameDayAs: date) }.sorted { $0.dueDate < $1.dueDate }
    }

    func rescheduleNotifications() async {
        let center = UNUserNotificationCenter.current()
        let pending = await center.pendingNotificationRequests()
        center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix(notificationPrefix) })

        let granted = await center.notificationSettings().authorizationStatus == .authorized
        guard granted else { return }
        let calendar = Calendar.current
        // iOS allows a limited number of pending local notifications. Keep the nearest 20 deadlines
        // (60 alerts), then refresh the queue whenever the user opens this tracker.
        let upcoming = deadlines.filter { !$0.isCompleted && $0.dueDate >= calendar.startOfDay(for: .now) }
            .sorted { $0.dueDate < $1.dueDate }.prefix(20)
        for deadline in upcoming {
            for days in leadDays {
                guard let fireDate = calendar.date(byAdding: .day, value: -days, to: deadline.dueDate), fireDate > .now else { continue }
                var components = calendar.dateComponents([.year, .month, .day], from: fireDate)
                components.hour = 10
                let content = UNMutableNotificationContent()
                content.title = appLocalized("Напоминание MigraHelp")
                content.body = appLocalized("Откройте календарь MigraHelp и проверьте ближайший срок.")
                content.sound = .default
                let request = UNNotificationRequest(identifier: "\(notificationPrefix)\(deadline.id.uuidString)-\(days)", content: content,
                                                    trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false))
                try? await center.add(request)
            }
        }
    }

    func requestNotifications() async -> Bool {
        let center = UNUserNotificationCenter.current()
        let granted = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        if granted { await rescheduleNotifications() }
        return granted
    }

    private func persist() {
        deadlines.sort { $0.dueDate < $1.dueDate }
        if let data = try? JSONEncoder().encode(deadlines) { UserDefaults.standard.set(data, forKey: storageKey) }
    }
}

struct LegalizationCalendarView: View {
    @StateObject private var model = LegalizationCalendarStore.shared
    @State private var month = Calendar.current.dateInterval(of: .month, for: .now)?.start ?? .now
    @State private var selectedDay = Calendar.current.startOfDay(for: .now)
    @State private var showingPlanner = false
    @State private var selectedDeadline: LegalDeadline?
    @State private var errorMessage: String?
    @State private var eventStore = EKEventStore()

    @Environment(\.locale) private var locale
    private let calendar = Calendar.current
    private var monthTitle: String { month.formatted(Date.FormatStyle().month(.wide).year().locale(locale)).capitalized(with: locale) }
    /// Weekday initials in the in-app language, starting from the calendar's first weekday to match the grid.
    private var weekdaySymbols: [String] {
        var localized = Calendar.current
        localized.locale = locale
        let symbols = localized.veryShortStandaloneWeekdaySymbols
        let start = calendar.firstWeekday - 1
        return Array(symbols[start...] + symbols[..<start])
    }
    private var monthDays: [Date?] {
        guard let range = calendar.range(of: .day, in: .month, for: month),
              let first = calendar.date(from: calendar.dateComponents([.year, .month], from: month)) else { return [] }
        let weekday = calendar.component(.weekday, from: first)
        let offset = (weekday - calendar.firstWeekday + 7) % 7
        return Array(repeating: nil, count: offset) + range.map { calendar.date(byAdding: .day, value: $0 - 1, to: first) }
    }
    private var selectedDeadlines: [LegalDeadline] { model.deadlines(on: selectedDay) }
    private var upcoming: [LegalDeadline] { model.deadlines.filter { !$0.isCompleted && calendar.startOfDay(for: $0.dueDate) >= calendar.startOfDay(for: .now) }.sorted { $0.dueDate < $1.dueDate } }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 17) {
                    PageHeader(eyebrow: "Сроки и напоминания", title: "Календарь легализации")
                    Text("Добавляйте личные сроки и проверяйте применимость каждого требования. Даты и напоминания хранятся только на этом устройстве.")
                        .font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)

                    calendarCard
                    HStack(spacing: 10) {
                        Label("30 дней", systemImage: "bell")
                        Label("14 дней", systemImage: "bell")
                        Label("3 дня", systemImage: "bell")
                    }.font(.system(size: 10, weight: .medium)).foregroundStyle(Color.slate)
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: "info.circle.fill").foregroundStyle(Color.amber)
                        Text("Напоминания локальные и добровольные. MigraHelp не подаёт уведомления в госорганы и не гарантирует юридическую применимость расчётной даты.")
                            .font(.system(size: 11)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                    }.padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 14))

                    SectionTitle(title: selectedDeadlines.isEmpty ? "Ближайшие сроки" : "Сроки на выбранную дату", action: { showingPlanner = true }, actionTitle: "Добавить")
                    let items = selectedDeadlines.isEmpty ? Array(upcoming.prefix(8)) : selectedDeadlines
                    if items.isEmpty {
                        VStack(spacing: 8) {
                            Image(systemName: "calendar").font(.system(size: 25)).foregroundStyle(Color.slate)
                            Text("Сроков пока нет").font(.system(size: 15, weight: .semibold))
                            Text("Создайте персональный маршрут или добавьте дату вручную.").font(.system(size: 12)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                        }.frame(maxWidth: .infinity).padding(.vertical, 18).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
                    } else {
                        VStack(spacing: 9) {
                            ForEach(items) { deadline in DeadlineRow(deadline: deadline, toggle: { model.toggle(deadline) }, addToCalendar: { Task { await prepareCalendarEvent(for: deadline) } })
                                // swipeActions only work inside a List; in this ScrollView they never appeared,
                                // so deadlines could not be deleted at all. Long press offers deletion instead.
                                .contextMenu { Button(role: .destructive) { model.delete(deadline) } label: { Label("Удалить", systemImage: "trash") } }
                            }
                        }
                    }

                    Button { showingPlanner = true } label: {
                        Label("Построить график по датам въезда и документов", systemImage: "calendar.badge.plus")
                            .font(.system(size: 14, weight: .semibold)).frame(maxWidth: .infinity).padding(14)
                            .background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(.white)
                    }
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showingPlanner) { DeadlinePlannerSheet { dates, type, moreThanThirty, permitDate in
                Task {
                    do {
                        try await createPlan(entry: dates.entry, documentType: type, moreThanThirty: moreThanThirty, expiry: permitDate)
                    } catch { errorMessage = error.localizedDescription }
                }
            }.presentationDetents([.large]) }
            .sheet(item: $selectedDeadline) { deadline in CalendarEventEditor(deadline: deadline, eventStore: eventStore) }
            .alert("Календарь", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(verbatim: errorMessage ?? "") }
            .task { await model.rescheduleNotifications() }
        }
    }

    private var calendarCard: some View {
        VStack(spacing: 13) {
            HStack {
                Button { shiftMonth(-1) } label: { Image(systemName: "chevron.left").frame(width: 34, height: 34) }.accessibilityLabel("Предыдущий месяц")
                Spacer()
                Text(monthTitle).font(.system(size: 16, weight: .bold, design: .rounded))
                Spacer()
                Button { shiftMonth(1) } label: { Image(systemName: "chevron.right").frame(width: 34, height: 34) }.accessibilityLabel("Следующий месяц")
            }.foregroundStyle(Color.ink)
            let symbols = weekdaySymbols
            HStack(spacing: 0) { ForEach(Array(symbols.enumerated()), id: \.offset) { _, symbol in Text(symbol.uppercased()).frame(maxWidth: .infinity).font(.system(size: 9, weight: .bold)).foregroundStyle(Color.slate) } }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 7), spacing: 7) {
                ForEach(Array(monthDays.enumerated()), id: \.offset) { _, day in
                    if let day {
                        let hasDeadline = !model.deadlines(on: day).isEmpty
                        Button { selectedDay = calendar.startOfDay(for: day) } label: {
                            VStack(spacing: 3) {
                                Text(day.formatted(.dateTime.day())).font(.system(size: 13, weight: calendar.isDate(day, inSameDayAs: selectedDay) ? .bold : .regular))
                                Circle().fill(hasDeadline ? Color.migraBlue : .clear).frame(width: 4, height: 4)
                            }.frame(maxWidth: .infinity).frame(height: 36)
                                .background(calendar.isDate(day, inSameDayAs: selectedDay) ? Color.migraBlue.opacity(0.12) : .clear, in: RoundedRectangle(cornerRadius: 10))
                                .foregroundStyle(Color.ink)
                        }.buttonStyle(.plain).accessibilityLabel(day.formatted(date: .complete, time: .omitted) + (hasDeadline ? ", " + appLocalized("есть срок") : ""))
                    } else { Color.clear.frame(height: 36) }
                }
            }
        }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private func shiftMonth(_ count: Int) {
        guard let value = calendar.date(byAdding: .month, value: count, to: month) else { return }
        month = value
        if let first = calendar.date(from: calendar.dateComponents([.year, .month], from: value)) { selectedDay = first }
    }

    private func prepareCalendarEvent(for deadline: LegalDeadline) async {
        if #available(iOS 17.0, *) {
            // Let the system event editor request consent for this single event.
            selectedDeadline = deadline
            return
        }
        do {
            let status = EKEventStore.authorizationStatus(for: .event)
            if status == .notDetermined {
                guard try await eventStore.requestAccess(to: .event) else {
                    errorMessage = appLocalized("Разрешение на добавление события не выдано. Календарь MigraHelp продолжит работать.")
                    return
                }
            } else if status != .authorized {
                errorMessage = appLocalized("Разрешите добавление событий в Настройки iPhone → Конфиденциальность и безопасность → Календари.")
                return
            }
            selectedDeadline = deadline
        } catch {
            errorMessage = String(format: appLocalized("Не удалось открыть добавление события: %@"), error.localizedDescription)
        }
    }

    private func createPlan(entry: Date, documentType: String, moreThanThirty: Bool, expiry: Date?) async throws {
        let entryDay = calendar.startOfDay(for: entry)
        var deadlines: [LegalDeadline] = []
        if let noticeDate = thirdWeekday(after: entryDay) {
            deadlines.append(LegalDeadline(title: "Проверить уведомление о прибытии", dueDate: noticeDate,
                detail: "Уведомление подаёт принимающая сторона. Дата рассчитана как 3 рабочих дня, без учёта государственных праздников — проверьте актуальный срок и кто отвечает за подачу.",
                sourceURL: "https://vmp.gov.kz/ru/services/notice-service"))
        }
        if moreThanThirty, let registrationDate = calendar.date(byAdding: .day, value: 30, to: entryDay) {
            deadlines.append(LegalDeadline(title: "Проверить обязанность регистрации", dueDate: registrationDate,
                detail: "По Правилам въезда и пребывания иммигрантов (ПП РК № 148) безвизовый срок пребывания — 30 дней с даты въезда, но не более 90 дней за 180; для граждан ЕАЭС — 90 дней. Международный договор может установить иной срок. Чтобы остаться дольше, оформите РВП. Подтвердите срок для своего гражданства на vmp.gov.kz.",
                sourceURL: "https://adilet.zan.kz/rus/docs/P1200000148"))
        }
        if let expiry {
            deadlines.append(LegalDeadline(title: LegalDeadline.expiryTitlePrefix + documentType, dueDate: calendar.startOfDay(for: expiry),
                detail: "Дата внесена пользователем. Уточните условия продления и допустимый период пребывания по вашему документу."))
        }
        for deadline in deadlines { try await model.add(deadline) }
        let allowed = await model.requestNotifications()
        if !allowed { errorMessage = appLocalized("График сохранён на устройстве. Уведомления отключены — включите их в Настройки iPhone → Уведомления → MigraHelp.") }
        showingPlanner = false
    }

    private func thirdWeekday(after date: Date) -> Date? {
        var current = date
        var count = 0
        while count < 3 {
            guard let next = calendar.date(byAdding: .day, value: 1, to: current) else { return nil }
            current = next
            let weekday = calendar.component(.weekday, from: current)
            if weekday != 1 && weekday != 7 { count += 1 }
        }
        return current
    }
}

private struct PlannerDates { let entry: Date }

private struct DeadlinePlannerSheet: View {
    let onCreate: (PlannerDates, String, Bool, Date?) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var documentType = "Виза"
    @State private var entryDate = Calendar.current.startOfDay(for: .now)
    @State private var moreThanThirtyDays = false
    @State private var hasExpiry = false
    @State private var expiryDate = Calendar.current.date(byAdding: .month, value: 6, to: .now) ?? .now
    @State private var didSubmit = false
    private let documentTypes = ["Виза", "ВНЖ / РВП", "Безвизовое пребывание", "Иное"]

    var body: some View {
        NavigationStack {
            Form {
                Section("Основные данные") {
                    Picker("Тип документа / статуса", selection: $documentType) { ForEach(documentTypes, id: \.self) { Text(LocalizedStringKey($0)) } }
                    DatePicker("Дата въезда", selection: $entryDate, displayedComponents: .date)
                    Toggle("Планирую пребывание более 30 дней", isOn: $moreThanThirtyDays)
                    if moreThanThirtyDays {
                        Text("Регистрация может требоваться, но возможны исключения по гражданству, договору и основанию въезда. Подтвердите обязанность и срок в официальном источнике.")
                            .font(.footnote).foregroundStyle(Color.amber)
                    }
                }
                Section("Дата окончания документа") {
                    Toggle("Добавить срок действия", isOn: $hasExpiry)
                    if hasExpiry { DatePicker("Действителен до", selection: $expiryDate, in: entryDate..., displayedComponents: .date) }
                }
                Section("Предварительные напоминания") {
                    Label("Проверить уведомление принимающей стороны · 3 рабочих дня после въезда", systemImage: "person.badge.clock")
                    if moreThanThirtyDays { Label("Проверить регистрацию · ориентир 30-й день", systemImage: "checkmark.shield") }
                    if hasExpiry { Label("Срок документа · \(expiryDate.formatted(date: .abbreviated, time: .omitted))", systemImage: "doc.badge.clock") }
                }
                Section {
                    Button {
                        // The sheet stays open while the notification prompt is shown; a second tap duplicated every deadline.
                        guard !didSubmit else { return }
                        didSubmit = true
                        onCreate(PlannerDates(entry: entryDate), documentType, moreThanThirtyDays, hasExpiry ? expiryDate : nil)
                    } label: {
                        HStack { Spacer(); Text("Создать график").fontWeight(.semibold); Spacer() }
                    }
                    .disabled(didSubmit)
                } footer: {
                    Text("Даты являются напоминаниями для проверки. Расчёт рабочих дней не исключает государственные праздники. MigraHelp не подаёт заявления за пользователя.")
                }
            }
            .navigationTitle("Новый график")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
    }
}

private struct DeadlineRow: View {
    let deadline: LegalDeadline
    let toggle: () -> Void
    let addToCalendar: () -> Void
    @Environment(\.locale) private var locale
    private var dayCount: Int { Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: .now), to: deadline.dueDate).day ?? 0 }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .top, spacing: 10) {
                Button(action: toggle) {
                    Image(systemName: deadline.isCompleted ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 20)).foregroundStyle(deadline.isCompleted ? Color.emerald : Color.migraBlue)
                }.buttonStyle(.plain).accessibilityLabel(deadline.isCompleted ? "Отметить незавершённым" : "Отметить выполненным")
                VStack(alignment: .leading, spacing: 4) {
                    Text(verbatim: deadline.localizedTitle).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                    Text(deadline.dueDate.formatted(date: .complete, time: .omitted)).font(.system(size: 11)).foregroundStyle(Color.slate)
                    Text(verbatim: deadline.localizedDetail).font(.system(size: 11)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                    if let url = deadline.sourceURL, let source = URL(string: url) { Link("Официальный источник", destination: source).font(.system(size: 11, weight: .medium)) }
                }
                Spacer(minLength: 2)
                if !deadline.isCompleted {
                    Text(dayCount < 0 ? "Просрочено" : dayCount == 0 ? "Сегодня" : "через \(dayCount) дн.")
                        .font(.system(size: 9, weight: .bold)).foregroundStyle(dayCount <= 3 ? Color.red : Color.migraBlue)
                        .padding(.horizontal, 7).padding(.vertical, 5).background(Color.migraBlue.opacity(0.08), in: Capsule())
                }
            }
            Button(action: addToCalendar) { Label("Добавить в календарь телефона", systemImage: "calendar.badge.plus").font(.system(size: 11, weight: .semibold)) }
                .padding(.leading, 29)
        }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 15)).opacity(deadline.isCompleted ? 0.68 : 1)
    }
}

private struct CalendarEventEditor: UIViewControllerRepresentable {
    let deadline: LegalDeadline
    let eventStore: EKEventStore
    @Environment(\.dismiss) private var dismiss
    func makeCoordinator() -> Coordinator { Coordinator(dismiss: dismiss) }

    func makeUIViewController(context: Context) -> EKEventEditViewController {
        let controller = EKEventEditViewController()
        controller.eventStore = eventStore
        let event = EKEvent(eventStore: eventStore)
        event.title = deadline.localizedTitle
        event.startDate = Calendar.current.startOfDay(for: deadline.dueDate)
        event.endDate = Calendar.current.date(byAdding: .day, value: 1, to: event.startDate)
        event.isAllDay = true
        event.notes = deadline.localizedDetail + (deadline.sourceURL.map { "\n\n\($0)" } ?? "")
        controller.event = event
        controller.editViewDelegate = context.coordinator
        return controller
    }

    func updateUIViewController(_ controller: EKEventEditViewController, context: Context) {}

    final class Coordinator: NSObject, EKEventEditViewDelegate {
        let dismiss: DismissAction
        init(dismiss: DismissAction) { self.dismiss = dismiss }
        func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
            dismiss()
        }
    }
}
