import SwiftUI

extension ModuleTheme {
    static let safety = ModuleTheme(tint: Color(red: 0.80, green: 0.18, blue: 0.24), secondary: Color(red: 0.96, green: 0.45, blue: 0.30), symbol: "shield.lefthalf.filled")
    static let budget = ModuleTheme(tint: Color(red: 0.05, green: 0.55, blue: 0.40), secondary: Color(red: 0.35, green: 0.78, blue: 0.55), symbol: "banknote.fill")
}

// MARK: - BIN validation (Kazakhstan business identification number)

enum BINValidator {
    /// Official check-digit algorithm for 12-digit IIN/BIN numbers.
    static func isValid(_ bin: String) -> Bool {
        let digits = bin.compactMap(\.wholeNumberValue)
        guard bin.count == 12, digits.count == 12 else { return false }
        func control(_ weights: [Int]) -> Int { zip(digits.prefix(11), weights).map(*).reduce(0, +) % 11 }
        var check = control(Array(1...11))
        if check == 10 { check = control([3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]) }
        return check != 10 && check == digits[11]
    }

    /// The first four digits of a BIN are the year and month of registration.
    static func registrationMonth(_ bin: String) -> DateComponents? {
        guard isValid(bin), let yy = Int(bin.prefix(2)), let mm = Int(bin.dropFirst(2).prefix(2)), (1...12).contains(mm) else { return nil }
        let currentYY = Calendar.current.component(.year, from: .now) % 100
        return DateComponents(year: (yy > currentYY ? 1900 : 2000) + yy, month: mm)
    }
}

// MARK: - Fraud protection

struct FraudProtectionView: View {
    @ObservedObject private var premium = PremiumAccess.shared
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    @State private var bin = ""
    @State private var showReport = false

    private let schemes: [(String, String)] = [
        ("Оплата за «гарантированную» работу", "Просят заплатить за трудоустройство, визу или «место в списке» заранее. Легальные агентства, как правило, не берут плату с соискателя за трудоустройство — уточните условия в договоре."),
        ("Просят оставить паспорт", "Никогда не отдавайте оригинал паспорта работодателю, арендодателю или посреднику. Для оформления достаточно копии."),
        ("Работа без договора", "«Оформим потом» часто значит, что вам не заплатят и вы останетесь без защиты. Требуйте письменный трудовой договор до начала работы."),
        ("Залог за жильё до просмотра", "Не переводите деньги за квартиру, которую не видели. Проверьте собственника и подпишите договор аренды."),
        ("Документы «в обход» ЦОН", "Предлагают справку, регистрацию или статус за деньги без очереди. Поддельные документы — уголовная ответственность. Госуслуги оформляются только через ЦОН и eGov."),
        ("Звонки «из банка» или «госоргана»", "Просят продиктовать код из SMS, данные карты или установить приложение. Положите трубку и перезвоните по официальному номеру."),
        ("Обмен валюты с рук", "Меняйте деньги только в банках и лицензированных обменных пунктах."),
        ("Платные «помощники» с ИИН и ETA", "ИИН в ЦОН оформляют бесплатно, а разрешение трудовому иммигранту на eGov.kz — без посредников. ETA и уведомления подавайте только через vmp.gov.kz, eGov.kz или официальное приложение. Не платите за «ускорение» и не отправляйте фото паспорта незнакомым сайтам."),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .safety, eyebrow: "Безопасность", title: "Защита от мошенников",
                           subtitle: "Проверьте работодателя, узнайте типичные схемы обмана и сообщите о подозрительных предложениях.")
                employerCheck
                VStack(alignment: .leading, spacing: 10) {
                    Text("Типичные схемы обмана").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                    ForEach(schemes, id: \.0) { scheme in
                        VStack(alignment: .leading, spacing: 5) {
                            Label(LocalizedStringKey(scheme.0), systemImage: "exclamationmark.triangle.fill")
                                .font(.system(size: 14, weight: .semibold)).foregroundStyle(ModuleTheme.safety.tint)
                            Text(LocalizedStringKey(scheme.1)).font(.system(size: 13)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                }
                Button { showReport = true } label: {
                    Label("Пожаловаться на мошенника", systemImage: "megaphone.fill").font(.system(size: 16, weight: .bold))
                        .frame(maxWidth: .infinity).frame(height: 52).foregroundStyle(.white)
                        .background(ModuleTheme.safety.tint, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                }
                NoticeCard(text: "Если вас обманули или угрожают — звоните 102 (полиция) или 112. Жалоба в MigraHelp не заменяет заявление в полицию.",
                           symbol: "phone.fill", tint: ModuleTheme.safety.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Защита от мошенников").navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showReport) { FraudReportSheet(prefilledBIN: bin) }
    }

    @ViewBuilder private var employerCheck: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Проверка работодателя").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Spacer()
                if premium.canPurchase { Label("Premium", systemImage: "crown.fill").font(.system(size: 11, weight: .bold)).foregroundStyle(.orange) }
            }
            if premium.isLocked(.employerCheck) {
                PremiumLockedCard(feature: .employerCheck)
            } else {
                TextField("БИН компании (12 цифр)", text: $bin)
                    .keyboardType(.numberPad).font(.system(size: 18, weight: .semibold, design: .monospaced))
                    .padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .onChange(of: bin) { value in
                        let digits = String(value.filter(\.isNumber).prefix(12))
                        if digits != value { bin = digits }
                    }
                if bin.count == 12 { binResult }
                VStack(alignment: .leading, spacing: 8) {
                    Text("Проверьте компанию в официальных реестрах:").font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.slate)
                    officialLink("Налоговая: сведения о налогоплательщике (КГД)", "https://portal.kgd.gov.kz/ru/pages/info-services/find-information-for-ip-ul")
                    officialLink("Бюро статистики: поиск по БИН", "https://stat.gov.kz/ru/juridical/by/bin/")
                }
                .padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
        }
    }

    private var binResult: some View {
        let valid = BINValidator.isValid(bin)
        return VStack(alignment: .leading, spacing: 6) {
            Label(valid ? "Номер БИН корректный" : "Такого БИН не существует — проверьте цифры",
                  systemImage: valid ? "checkmark.seal.fill" : "xmark.octagon.fill")
                .font(.system(size: 14, weight: .semibold)).foregroundStyle(valid ? Color.emerald : Color.red)
            if let month = BINValidator.registrationMonth(bin), let date = Calendar.current.date(from: month) {
                Text("Зарегистрирован: \(date.formatted(.dateTime.month(.wide).year()))").font(.system(size: 13)).foregroundStyle(Color.ink)
                if let years = Calendar.current.dateComponents([.year], from: date, to: .now).year, years < 1 {
                    Text("Компания зарегистрирована меньше года назад — будьте особенно внимательны.").font(.system(size: 12)).foregroundStyle(Color.amber)
                }
            }
            if valid {
                Text("Корректный номер ещё не значит, что компания действует. Проверьте статус и руководителя в официальных реестрах ниже.")
                    .font(.system(size: 11)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func officialLink(_ title: LocalizedStringKey, _ url: String) -> some View {
        Button {
            if !bin.isEmpty { UIPasteboard.general.string = bin }
            if let link = URL(string: url) { UIApplication.shared.open(link) }
        } label: {
            HStack {
                Image(systemName: "checkmark.seal.fill").foregroundStyle(ModuleTheme.safety.tint)
                Text(title).font(.system(size: 13, weight: .semibold)).multilineTextAlignment(.leading)
                Spacer()
                Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold))
            }
            .foregroundStyle(Color.ink)
        }
        .buttonStyle(.plain)
        .accessibilityHint(Text("БИН будет скопирован для вставки на сайте"))
    }
}

struct FraudReportSheet: View {
    let prefilledBIN: String
    @Environment(\.dismiss) private var dismiss
    @State private var category = "employer"
    @State private var company = ""
    @State private var bin = ""
    @State private var details = ""
    @State private var contact = ""
    @State private var isSending = false
    @State private var sent = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Что случилось") {
                    Picker("Тип", selection: $category) {
                        Text("Работодатель").tag("employer")
                        Text("Агентство или посредник").tag("agency")
                        Text("Жильё").tag("housing")
                        Text("Документы").tag("documents")
                        Text("Деньги и банки").tag("money")
                        Text("Другое").tag("other")
                    }
                    TextField("Название компании или имя (если знаете)", text: $company)
                    TextField("БИН (если знаете)", text: $bin).keyboardType(.numberPad)
                    TextField("Опишите ситуацию", text: $details, axis: .vertical).lineLimit(4...8)
                }
                Section {
                    TextField("Как с вами связаться (необязательно)", text: $contact)
                } footer: {
                    Text("Не указывайте номера паспорта и банковских карт. Жалоба не заменяет заявление в полицию (102).")
                }
            }
            .navigationTitle("Пожаловаться").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(isSending ? "Отправляем…" : "Отправить", action: send)
                        .disabled(details.trimmingCharacters(in: .whitespacesAndNewlines).count < 10 || isSending)
                }
            }
            .onAppear { if bin.isEmpty { bin = prefilledBIN } }
            .alert("Спасибо!", isPresented: $sent) { Button("Готово") { dismiss() } } message: {
                Text("Мы проверим жалобу. Если сведения подтвердятся, предупредим других пользователей.")
            }
            .alert("Не удалось отправить", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) {}
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
    }

    private func send() {
        isSending = true
        var body: [String: Any] = ["category": category, "description": String(details.prefix(2000))]
        let cleanBIN = bin.filter(\.isNumber)
        if cleanBIN.count == 12 { body["bin"] = cleanBIN }
        if !company.isEmpty { body["company_name"] = String(company.prefix(200)) }
        if !contact.isEmpty { body["contact"] = String(contact.prefix(200)) }
        Task { @MainActor in
            defer { isSending = false }
            do { _ = try await SupabaseService.shared.publicPost(path: "rest/v1/fraud_reports", body: body, prefer: "return=minimal"); sent = true }
            catch { errorMessage = error.localizedDescription }
        }
    }
}

// MARK: - Expense planner

struct ExpensePlannerView: View {
    private struct Item: Identifiable {
        let id: String
        let title: String
        let monthly: Bool
        let source: String
    }

    private let items = [
        Item(id: "permit", title: "Разрешение трудовому иммигранту: предоплата ИПН (с 40 МРП в месяц)", monthly: true, source: "https://egov.kz/ru/services/presale/P4044"),
        Item(id: "insurance", title: "Медицинская страховка", monthly: false, source: "https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/"),
        Item(id: "fees", title: "Госпошлины и сборы", monthly: false, source: "https://egov.kz"),
        Item(id: "translation", title: "Перевод документов", monthly: false, source: "https://egov.kz"),
        Item(id: "notary", title: "Нотариальное заверение и апостиль", monthly: false, source: "https://egov.kz"),
        Item(id: "photos", title: "Фото, копии, справки", monthly: false, source: "https://egov.kz"),
        Item(id: "housing", title: "Жильё (аренда)", monthly: true, source: "https://egov.kz"),
    ]

    @AppStorage("migrahelp.expenses.v1") private var stored = "{}"
    @State private var months = 12
    @State private var people = 1

    private var amounts: [String: Double] {
        (try? JSONDecoder().decode([String: Double].self, from: Data(stored.utf8))) ?? [:]
    }
    private var oneTime: Double { items.filter { !$0.monthly }.reduce(0) { $0 + (amounts[$1.id] ?? 0) } * Double(people) }
    private var perMonth: Double { items.filter(\.monthly).reduce(0) { $0 + (amounts[$1.id] ?? 0) } }
    private var total: Double { oneTime + perMonth * Double(months) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ModuleHero(theme: .budget, eyebrow: "Планирование", title: "Калькулятор расходов",
                           subtitle: "Впишите суммы для вашего случая — посчитаем бюджет на переезд.")
                VStack(alignment: .leading, spacing: 4) {
                    Text("Итого за \(months) мес.").font(.system(size: 12, weight: .semibold)).foregroundStyle(.white.opacity(0.9))
                    Text(money(total)).font(.system(size: 32, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    Text("Разово: \(money(oneTime)) · Ежемесячно: \(money(perMonth))").font(.system(size: 12)).foregroundStyle(.white.opacity(0.9))
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(18)
                .background(ModuleTheme.budget.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))

                VStack(spacing: 0) {
                    Stepper(value: $months, in: 1...36) { Text("Период: \(months) мес.").font(.system(size: 14, weight: .semibold)) }.padding(14)
                    Divider()
                    Stepper(value: $people, in: 1...10) { Text("Человек (для разовых расходов): \(people)").font(.system(size: 14, weight: .semibold)) }.padding(14)
                }
                .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))

                ForEach(items) { item in
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(alignment: .top) {
                            Text(LocalizedStringKey(item.title)).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                            Spacer()
                            Text(item.monthly ? "в месяц" : "разово").font(.system(size: 10, weight: .bold)).foregroundStyle(ModuleTheme.budget.tint)
                                .padding(.horizontal, 7).padding(.vertical, 3).background(ModuleTheme.budget.tint.opacity(0.12), in: Capsule())
                        }
                        HStack {
                            TextField("0", text: binding(item.id)).keyboardType(.numberPad).font(.system(size: 18, weight: .semibold, design: .rounded))
                            Text("₸").foregroundStyle(Color.slate)
                            Spacer()
                            if let url = URL(string: item.source) {
                                Link(destination: url) { Label("Уточнить", systemImage: "arrow.up.right").font(.system(size: 11, weight: .semibold)) }
                            }
                        }
                    }
                    .padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                NoticeCard(text: "Суммы зависят от гражданства, статуса, региона и выбранных услуг, поэтому приложение не подставляет их само. Актуальные пошлины смотрите на eGov.kz, цены на перевод и нотариуса — у исполнителей.")
            }
            .padding(20).readableContent()
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Калькулятор расходов").navigationBarTitleDisplayMode(.inline)
    }

    private func binding(_ id: String) -> Binding<String> {
        Binding(get: {
            guard let value = amounts[id], value > 0 else { return "" }
            return String(Int(value))
        }, set: { text in
            var values = amounts
            values[id] = Double(text.filter(\.isNumber).prefix(10)) ?? 0
            if let data = try? JSONEncoder().encode(values), let json = String(data: data, encoding: .utf8) { stored = json }
        })
    }

    private func money(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0)).locale(Locale(identifier: "ru_RU"))) + " ₸"
    }
}
