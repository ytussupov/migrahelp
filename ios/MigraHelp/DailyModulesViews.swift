import SwiftUI

// MARK: - Health

struct HealthModuleView: View {
    var initialQuery = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .health, eyebrow: "Медицинский навигатор", title: "Медицина",
                           subtitle: "Найдите действующее вещество знакомого лекарства и разберитесь с поликлиникой и страховкой.")
                MedicineSearchSection(query: initialQuery)
                NavigationLink { GuideDetailView(guide: GuideLibrary.polyclinic) } label: {
                    ModuleRow(symbol: "stethoscope", tint: ModuleTheme.health.tint, title: "Поликлиника и медицинская страховка", detail: "Чек-лист прикрепления и ДМС")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.foreignerInsurance) } label: {
                    ModuleRow(symbol: "cross.case.fill", tint: ModuleTheme.health.tint, title: "Медстрахование для иностранцев", detail: "ОСМС, ДМС и бесплатная помощь")
                }.buttonStyle(.plain)
                Link(destination: URL(string: "https://maps.apple.com/?q=%D0%B0%D0%BF%D1%82%D0%B5%D0%BA%D0%B0")!) {
                    ModuleRow(symbol: "cross.vial.fill", tint: ModuleTheme.health.tint, title: "Аптеки рядом", detail: "Открыть поиск в Картах")
                }.buttonStyle(.plain)
                PartnerOffersSection(module: "health", tint: ModuleTheme.health.tint)
                NoticeCard(text: "Информация о лекарствах справочная и не заменяет консультацию врача или фармацевта. Не меняйте препарат и дозировку без назначения врача. В экстренной ситуации звоните 103 или 112.",
                           symbol: "heart.text.square.fill", tint: ModuleTheme.health.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Медицина").navigationBarTitleDisplayMode(.inline)
    }
}

/// Matches a brand name from another country to its active ingredient (INN) and links to Kazakhstan's sources.
private struct MedicineSearchSection: View {
    @State private var query: String
    init(query: String = "") { _query = State(initialValue: query) }
    @State private var results: [Medicine] = []
    @State private var isSearching = false
    @State private var failed = false
    @FocusState private var focused: Bool

    private var trimmed: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Аналоги лекарств").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            Text("Введите название препарата из вашей страны или действующее вещество — например, Tylenol, Nurofen, омепразол.")
                .font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").foregroundStyle(Color.slate)
                TextField("Название лекарства", text: $query)
                    .textInputAutocapitalization(.never).autocorrectionDisabled().focused($focused).submitLabel(.search)
                if isSearching { ProgressView().controlSize(.small) }
                else if !query.isEmpty { Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Color.slate.opacity(0.6)) }.accessibilityLabel("Очистить") }
            }
            .padding(.horizontal, 14).frame(height: 50)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(focused ? ModuleTheme.health.tint : Color.clear, lineWidth: 1.5))

            if failed {
                Text("Не удалось выполнить поиск. Проверьте интернет.").font(.system(size: 12)).foregroundStyle(.red)
            } else if trimmed.count >= 2 && !isSearching && results.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Ничего не найдено").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                    Text("Посмотрите действующее вещество (МНН) на упаковке или в инструкции и введите его.").font(.system(size: 12)).foregroundStyle(Color.slate)
                }
                .padding(13).frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
            }
            ForEach(results) { medicine in MedicineCard(medicine: medicine) }
        }
        .task(id: trimmed) { await search() }
    }

    @MainActor private func search() async {
        guard trimmed.count >= 2 else { results = []; failed = false; return }
        try? await Task.sleep(nanoseconds: 350_000_000)   // debounce typing
        guard !Task.isCancelled else { return }
        isSearching = true
        defer { isSearching = false }
        do { results = try await SupabaseService.shared.searchMedicines(trimmed); failed = false }
        catch { if !Task.isCancelled { failed = true } }
    }
}

private struct MedicineCard: View {
    let medicine: Medicine
    @AppStorage("migrahelp.language") private var language = "ru"

    /// Russian INN for Russian/Kazakh UI (as printed on local packaging), international INN otherwise.
    private var ingredientName: String {
        language == "ru" || language == "kk"
            ? medicine.innRU.capitalized(with: Locale(identifier: "ru"))
            : medicine.inn.capitalized(with: Locale(identifier: "en"))
    }
    private var brands: String { medicine.brandNames.joined(separator: ", ") }
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Действующее вещество").font(.system(size: 10, weight: .bold)).textCase(.uppercase).foregroundStyle(Color.slate)
                    Text(ingredientName).font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                    Text(language == "ru" || language == "kk" ? medicine.inn : medicine.innRU).font(.system(size: 12)).foregroundStyle(Color.slate)
                }
                Spacer()
                Text(medicine.groupTitle).font(.system(size: 10, weight: .semibold)).foregroundStyle(ModuleTheme.health.tint)
                    .padding(.horizontal, 8).padding(.vertical, 4).background(ModuleTheme.health.tint.opacity(0.10), in: Capsule())
                    .multilineTextAlignment(.trailing)
            }
            Text("Ищите в аптеках Казахстана препараты с этим действующим веществом (МНН) — дозировку и форму сверяйте с прежним лекарством.")
                .font(.system(size: 12)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            if !medicine.brandNames.isEmpty {
                Text("Известные торговые названия: \(brands)")
                    .font(.system(size: 11)).foregroundStyle(Color.slate)
            }
            if medicine.prescriptionUsually {
                Label("Обычно отпускается по рецепту врача", systemImage: "doc.text.fill")
                    .font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.amber)
            }
            HStack(spacing: 8) {
                searchButton("Госреестр", symbol: "checkmark.seal", url: "https://www.ndda.kz")
                searchButton("Цены в аптеках", symbol: "cart", url: "https://i-teka.kz")
            }
        }
        .padding(14)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func searchButton(_ title: LocalizedStringKey, symbol: String, url: String) -> some View {
        Button {
            UIPasteboard.general.string = medicine.innRU
            if let url = URL(string: url) { openURL(url) }
        } label: {
            Label(title, systemImage: symbol).font(.system(size: 12, weight: .semibold))
                .frame(maxWidth: .infinity).padding(.vertical, 9)
                .background(ModuleTheme.health.tint.opacity(0.10), in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                .foregroundStyle(ModuleTheme.health.tint)
        }
        .buttonStyle(.plain)
        .accessibilityHint(Text("Название вещества будет скопировано для поиска"))
    }
}

// MARK: - Work & business

struct WorkModuleView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .work, eyebrow: "Работа и бизнес", title: "Работа и ИП",
                           subtitle: "Посчитайте зарплату на руки и пройдите шаги регистрации ИП.")
                NavigationLink { SalaryCalculatorView() } label: {
                    ModuleRow(symbol: "tengesign.circle.fill", tint: ModuleTheme.work.tint, title: "Калькулятор зарплаты", detail: "«Грязными» и «на руки» по ставкам 2026 года", badge: "2026")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.soleProprietor) } label: {
                    ModuleRow(symbol: "building.2.crop.circle", tint: ModuleTheme.work.tint, title: "Открытие ИП для иностранца", detail: "7 шагов: от ИИН до отчётности")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.labourPermit) } label: {
                    ModuleRow(symbol: "doc.badge.clock.fill", tint: ModuleTheme.work.tint, title: "Разрешение трудовому иммигранту", detail: "Работа у физлиц · eGov.kz · предоплата ИПН")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.eaeuWork) } label: {
                    ModuleRow(symbol: "person.2.fill", tint: ModuleTheme.work.tint, title: "Работа для граждан ЕАЭС", detail: "Трудовой договор, РВП, ИИН, ОСМС")
                }.buttonStyle(.plain)
                PartnerOffersSection(module: "work", tint: ModuleTheme.work.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Работа и ИП").navigationBarTitleDisplayMode(.inline)
    }
}

struct SalaryCalculatorView: View {
    private enum Mode: String, CaseIterable { case gross, net }
    @State private var mode: Mode = .gross
    @State private var amountText = "500000"
    @State private var contributions = true
    @State private var deduction = true
    @FocusState private var focused: Bool

    private var amount: Double { Double(amountText.filter(\.isNumber)) ?? 0 }
    private var result: KZPayroll2026.Result {
        let gross = mode == .gross ? amount : KZPayroll2026.grossFor(net: amount, contributions: contributions, deduction: deduction)
        return KZPayroll2026.calculate(gross: gross, contributions: contributions, deduction: deduction)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Picker("Режим", selection: $mode) {
                    Text("Из «грязной» в «на руки»").tag(Mode.gross)
                    Text("Из «на руки» в «грязную»").tag(Mode.net)
                }.pickerStyle(.segmented)

                VStack(alignment: .leading, spacing: 8) {
                    Text(mode == .gross ? "Начисленная зарплата в месяц" : "Желаемая сумма на руки в месяц")
                        .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.slate)
                    HStack {
                        TextField("0", text: $amountText).keyboardType(.numberPad).focused($focused)
                            .font(.system(size: 30, weight: .bold, design: .rounded))
                        Text("₸").font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(Color.slate)
                    }
                }
                .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))

                VStack(spacing: 0) {
                    Toggle(isOn: $contributions) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Пенсионные и медицинские взносы").font(.system(size: 14, weight: .semibold))
                            Text("Для граждан РК, владельцев вида на жительство и работников из стран ЕАЭС").font(.system(size: 11)).foregroundStyle(Color.slate)
                        }
                    }.padding(14)
                    Divider().padding(.leading, 14)
                    Toggle(isOn: $deduction) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Базовый налоговый вычет 30 МРП").font(.system(size: 14, weight: .semibold))
                            Text("Применяется по заявлению у одного работодателя").font(.system(size: 11)).foregroundStyle(Color.slate)
                        }
                    }.padding(14)
                }
                .tint(ModuleTheme.work.tint)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))

                VStack(alignment: .leading, spacing: 4) {
                    Text("На руки").font(.system(size: 12, weight: .semibold)).foregroundStyle(.white.opacity(0.85))
                    Text(money(result.net)).font(.system(size: 34, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    Text("Начислено: \(money(result.gross))").font(.system(size: 13)).foregroundStyle(.white.opacity(0.9))
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(18)
                .background(ModuleTheme.work.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))

                breakdown("Удержания с работника", rows: [
                    ("ОПВ — пенсионные взносы 10%", result.pension),
                    ("ВОСМС — медстрахование 2%", result.medical),
                    ("ИПН — подоходный налог", result.incomeTax),
                ])
                breakdown("Платит работодатель сверху", rows: [
                    ("ОПВР — 3,5%", result.employerPension),
                    ("Социальные отчисления — 5%", result.socialContribution),
                    ("ООСМС — 3%", result.employerMedical),
                    ("Социальный налог — 6%", result.socialTax),
                ], total: ("Итого расходы работодателя", result.employerCost))

                NoticeCard(text: "Упрощённый расчёт по ставкам 2026 года: МРП 4 325 ₸, МЗП 85 000 ₸, ИПН 10% (15% с годового дохода свыше 8 500 МРП), базовый вычет 30 МРП в месяц, социальный налог 6% с дохода за вычетом ОПВ и ВОСМС. Не учитывает другие вычеты, льготы, налоговые договоры и особенности нерезидентов. С 2027 года МРП — 4 693 ₸, МЗП — 110 000 ₸. Для точного расчёта обратитесь к бухгалтеру или в КГД.")
                Link("Налоговый кодекс РК · Әділет", destination: URL(string: "https://adilet.zan.kz/rus/docs/K2500000214")!)
                    .font(.system(size: 13, weight: .semibold))
            }
            .padding(20).readableContent()
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Калькулятор зарплаты").navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Готово") { focused = false } } }
    }

    private func breakdown(_ title: LocalizedStringKey, rows: [(String, Double)], total: (String, Double)? = nil) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            ForEach(rows, id: \.0) { row in
                HStack {
                    Text(LocalizedStringKey(row.0)).font(.system(size: 13)).foregroundStyle(Color.slate)
                    Spacer()
                    Text(money(row.1)).font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(Color.ink)
                }
            }
            if let total {
                Divider()
                HStack {
                    Text(LocalizedStringKey(total.0)).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                    Spacer()
                    Text(money(total.1)).font(.system(size: 14, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                }
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func money(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0)).locale(Locale(identifier: "ru_RU"))) + " ₸"
    }
}

// MARK: - Family & education

struct FamilyModuleView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .family, eyebrow: "Семейный навигатор", title: "Семья и учёба",
                           subtitle: "Детский сад, школа, признание дипломов и вузы Казахстана.")
                NavigationLink { GuideDetailView(guide: GuideLibrary.schooling) } label: {
                    ModuleRow(symbol: "graduationcap.fill", tint: ModuleTheme.family.tint, title: "Детский сад и школа", detail: "Очередь, зачисление, документы")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.nostrification) } label: {
                    ModuleRow(symbol: "checkmark.seal.fill", tint: ModuleTheme.family.tint, title: "Признание дипломов и аттестатов", detail: "Нострификация: апостиль, перевод, заявление")
                }.buttonStyle(.plain)
                NavigationLink { UniversitiesView() } label: {
                    ModuleRow(symbol: "building.columns.fill", tint: ModuleTheme.family.tint, title: "Университеты", detail: "Официальные сайты вузов")
                }.buttonStyle(.plain)
                PartnerOffersSection(module: "family", tint: ModuleTheme.family.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Семья и учёба").navigationBarTitleDisplayMode(.inline)
    }
}

private struct UniversitiesView: View {
    @State private var institutions: [EducationInstitution] = []
    @State private var isLoading = true
    @State private var error: String?
    @AppStorage("migrahelp.language") private var language = "ru"

    private var cities: [String] { Array(Set(institutions.map(\.city))).sorted() }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                LoadStateView(isLoading: isLoading && institutions.isEmpty, error: error) { Task { await load() } }
                ForEach(cities, id: \.self) { city in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(LocalizedStringKey(city)).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        ForEach(institutions.filter { $0.city == city }) { item in
                            if let url = URL(string: item.website) {
                                Link(destination: url) {
                                    HStack(spacing: 12) {
                                        Image(systemName: "building.columns").foregroundStyle(ModuleTheme.family.tint)
                                            .frame(width: 36, height: 36).background(ModuleTheme.family.tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 11))
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(language == "ru" || language == "kk" ? item.nameRU : item.nameEN)
                                                .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                                            Text(url.host ?? item.website).font(.system(size: 11)).foregroundStyle(Color.slate)
                                        }
                                        Spacer()
                                        Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.slate)
                                    }
                                    .padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                                }
                            }
                        }
                    }
                }
                if !institutions.isEmpty {
                    NoticeCard(text: "Условия поступления для иностранцев, стоимость и сроки уточняйте на сайте университета.", symbol: "info.circle.fill", tint: ModuleTheme.family.tint)
                }
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Университеты").navigationBarTitleDisplayMode(.inline)
        .task { if institutions.isEmpty { await load() } }
    }

    @MainActor private func load() async {
        isLoading = true; error = nil
        defer { isLoading = false }
        do { institutions = try await SupabaseService.shared.fetchInstitutions(kind: "university") }
        catch { self.error = error.localizedDescription }
    }
}

// MARK: - Auto

struct AutoModuleView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .auto, eyebrow: "Авто-навигатор", title: "Авто",
                           subtitle: "Водительские права и автомобиль на иностранных номерах.")
                NavigationLink { GuideDetailView(guide: GuideLibrary.driverLicense) } label: {
                    ModuleRow(symbol: "person.text.rectangle.fill", tint: ModuleTheme.auto.tint, title: "Водительское удостоверение", detail: "Езда по иностранным правам и обмен")
                }.buttonStyle(.plain)
                NavigationLink { GuideDetailView(guide: GuideLibrary.carImport) } label: {
                    ModuleRow(symbol: "car.side.fill", tint: ModuleTheme.auto.tint, title: "Ввоз и регистрация автомобиля", detail: "Временный ввоз, ОГПО, постановка на учёт")
                }.buttonStyle(.plain)
                PartnerOffersSection(module: "auto", tint: ModuleTheme.auto.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Авто").navigationBarTitleDisplayMode(.inline)
    }
}
