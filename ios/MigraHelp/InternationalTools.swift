import SwiftUI

// Practical tools for destinations outside Kazakhstan: a 2026 net-salary estimate and a
// status-deadline planner that writes into the same store as the legalization calendar.
// Web mirror: web/src/data/intlTools.ts and web/src/components/intl-tools/*.

enum IntlCountry: String, CaseIterable, Identifiable {
    case us = "US", gb = "GB", fr = "FR", tr = "TR", ae = "AE"
    var id: String { rawValue }

    init?(code: String) {
        switch code.uppercased() {
        case "US": self = .us
        case "GB", "UK": self = .gb
        case "FR": self = .fr
        case "TR": self = .tr
        case "AE": self = .ae
        default: return nil
        }
    }

    var title: String {
        switch self {
        case .us: return "США"
        case .gb: return "Великобритания"
        case .fr: return "Франция"
        case .tr: return "Турция"
        case .ae: return "ОАЭ"
        }
    }

    var currency: String {
        switch self {
        case .us: return "USD"
        case .gb: return "GBP"
        case .fr: return "EUR"
        case .tr: return "TRY"
        case .ae: return "AED"
        }
    }

    /// Countries with a full gross ↔ net calculation; TR and AE show verified info cards.
    var hasCalculator: Bool { self == .us || self == .gb || self == .fr }

    var salaryDetail: String {
        switch self {
        case .us: return "Нью-Йорк · федеральный, штатный и городской налоги · 2026"
        case .gb: return "Income Tax и National Insurance · 2026/27"
        case .fr: return "Brut → net и налог PAS · 2026"
        case .tr: return "Минимальная зарплата и взносы SGK · 2026"
        case .ae: return "Подоходного налога нет · что учесть"
        }
    }
}

// MARK: - Payroll 2026

enum UKStudentLoan: String, CaseIterable, Identifiable {
    case none, plan1, plan2, plan4, plan5
    var id: String { rawValue }
    var title: String {
        switch self {
        case .none: return "Нет"
        case .plan1: return "Plan 1"
        case .plan2: return "Plan 2"
        case .plan4: return "Plan 4"
        case .plan5: return "Plan 5"
        }
    }
    /// HMRC "Rates and thresholds for employers 2026 to 2027".
    var threshold: Double? {
        switch self {
        case .none: return nil
        case .plan1: return 26_900
        case .plan2: return 29_385
        case .plan4: return 33_795
        case .plan5: return 25_000
        }
    }
}

struct IntlPayrollOptions: Equatable {
    var married = false
    var nycResident = true
    var studentLoan: UKStudentLoan = .none
    var postgraduateLoan = false
    var cadre = false
}

struct IntlPayrollLine: Identifiable {
    let label: String
    let annual: Double
    var id: String { label }
}

struct IntlPayrollResult {
    let grossAnnual: Double
    let deductions: [IntlPayrollLine]
    /// Intermediate figures (net before income tax, taxable base), shown separately.
    let milestones: [IntlPayrollLine]
    /// France: neutral withholding rate applied, 0…0.43.
    let withholdingRate: Double?
    var netAnnual: Double { grossAnnual - deductions.reduce(0) { $0 + $1.annual } }
}

enum IntlPayroll2026 {
    /// (upper bound, rate) pairs, last bound = .infinity.
    typealias Brackets = [(Double, Double)]

    static func progressive(_ income: Double, _ brackets: Brackets) -> Double {
        var tax = 0.0, lower = 0.0
        for (upper, rate) in brackets {
            guard income > lower else { break }
            tax += (min(income, upper) - lower) * rate
            lower = upper
        }
        return tax
    }

    // USA — IRS IR-2025-103 (Rev. Proc. 2025-32), IRS Publication 15 (2026), Topic 560.
    static let federalSingle: Brackets = [(12_400, 0.10), (50_400, 0.12), (105_700, 0.22), (201_775, 0.24), (256_225, 0.32), (640_600, 0.35), (.infinity, 0.37)]
    static let federalJoint: Brackets = [(24_800, 0.10), (100_800, 0.12), (211_400, 0.22), (403_550, 0.24), (512_450, 0.32), (768_700, 0.35), (.infinity, 0.37)]
    // New York Tax Law § 601 (a)(1)(vii) and (c)(1)(vii): tax years 2026.
    static let nyJoint: Brackets = [(17_150, 0.039), (23_600, 0.044), (27_900, 0.0515), (161_550, 0.054), (323_200, 0.059), (2_155_350, 0.0685), (5_000_000, 0.0965), (25_000_000, 0.103), (.infinity, 0.109)]
    static let nySingle: Brackets = [(8_500, 0.039), (11_700, 0.044), (13_900, 0.0515), (80_650, 0.054), (215_400, 0.059), (1_077_550, 0.0685), (5_000_000, 0.0965), (25_000_000, 0.103), (.infinity, 0.109)]
    // NYC: Tax Law § 1304 base rates × 1.14 (§ 1304-B additional tax).
    static let nycJoint: Brackets = [(21_600, 0.03078), (45_000, 0.03762), (90_000, 0.03819), (.infinity, 0.03876)]
    static let nycSingle: Brackets = [(12_000, 0.03078), (25_000, 0.03762), (50_000, 0.03819), (.infinity, 0.03876)]

    static func unitedStates(gross: Double, options: IntlPayrollOptions) -> IntlPayrollResult {
        let married = options.married
        let federalTaxable = max(0, gross - (married ? 32_200 : 16_100))
        let federal = progressive(federalTaxable, married ? federalJoint : federalSingle)
        let socialSecurity = min(gross, 184_500) * 0.062
        let medicare = gross * 0.0145 + max(0, gross - (married ? 250_000 : 200_000)) * 0.009
        let stateTaxable = max(0, gross - (married ? 16_050 : 8_000))
        let state = progressive(stateTaxable, married ? nyJoint : nySingle)
        let city = options.nycResident ? progressive(stateTaxable, married ? nycJoint : nycSingle) : 0
        let familyLeave = min(gross * 0.00432, 411.91)
        let disability = min(gross * 0.005, 0.60 * 52)
        var lines = [
            IntlPayrollLine(label: "Федеральный подоходный налог (IRS)", annual: federal),
            IntlPayrollLine(label: "Social Security — 6,2%", annual: socialSecurity),
            IntlPayrollLine(label: "Medicare — 1,45% (+0,9% сверх порога)", annual: medicare),
            IntlPayrollLine(label: "Налог штата Нью-Йорк", annual: state),
        ]
        if options.nycResident { lines.append(IntlPayrollLine(label: "Городской налог Нью-Йорка (NYC)", annual: city)) }
        lines += [
            IntlPayrollLine(label: "NY Paid Family Leave — 0,432%", annual: familyLeave),
            IntlPayrollLine(label: "NY Disability — 0,5%, не более $0,60 в неделю", annual: disability),
        ]
        return IntlPayrollResult(grossAnnual: gross, deductions: lines,
                                 milestones: [IntlPayrollLine(label: "Федеральная налоговая база", annual: federalTaxable)], withholdingRate: nil)
    }

    // UK 2026/27 — GOV.UK income tax rates; HMRC rates and thresholds for employers 2026 to 2027.
    static func unitedKingdom(gross: Double, options: IntlPayrollOptions) -> IntlPayrollResult {
        let allowance = max(0, 12_570 - max(0, gross - 100_000) / 2)
        let taxable = max(0, gross - allowance)
        let incomeTax = progressive(taxable, [(37_700, 0.20), (125_140, 0.40), (.infinity, 0.45)])
        let insurance = max(0, min(gross, 50_270) - 12_570) * 0.08 + max(0, gross - 50_270) * 0.02
        var lines = [
            IntlPayrollLine(label: "Income Tax — 20% / 40% / 45%", annual: incomeTax),
            IntlPayrollLine(label: "National Insurance (Class 1) — 8% / 2%", annual: insurance),
        ]
        if let threshold = options.studentLoan.threshold {
            lines.append(IntlPayrollLine(label: "Студенческий кредит — 9% сверх порога", annual: max(0, gross - threshold) * 0.09))
        }
        if options.postgraduateLoan {
            lines.append(IntlPayrollLine(label: "Postgraduate Loan — 6% сверх £21 000", annual: max(0, gross - 21_000) * 0.06))
        }
        return IntlPayrollResult(grossAnnual: gross, deductions: lines,
                                 milestones: [IntlPayrollLine(label: "Необлагаемый минимум (Personal Allowance)", annual: allowance)], withholdingRate: nil)
    }

    // France — employee rates: service-public.gouv.fr F2302 (PMSS 4 005 €);
    // neutral PAS grid: CGI art. 204 H, III-1-a (version in force on 03.12.2026).
    static let pmss = 4_005.0
    static let neutralGrid: [(Double, Double)] = [
        (1_635, 0), (1_698, 0.005), (1_807, 0.013), (1_928, 0.021), (2_060, 0.029), (2_170, 0.035), (2_315, 0.041),
        (2_738, 0.053), (3_135, 0.075), (3_571, 0.099), (4_019, 0.119), (4_690, 0.138), (5_624, 0.158), (7_037, 0.179),
        (8_789, 0.20), (12_200, 0.24), (16_523, 0.28), (25_937, 0.33), (55_558, 0.38), (.infinity, 0.43),
    ]

    static func neutralRate(monthlyTaxable: Double) -> Double {
        neutralGrid.first { monthlyTaxable < $0.0 }?.1 ?? 0.43
    }

    static func france(gross: Double, options: IntlPayrollOptions) -> IntlPayrollResult {
        let monthly = gross / 12
        let tranche1 = min(monthly, pmss)
        let tranche2 = min(max(0, monthly - pmss), 7 * pmss)
        let pension = monthly * 0.004 + tranche1 * 0.069
        let complementary = tranche1 * 0.0315 + tranche2 * 0.0864
        let balance = tranche1 * 0.0086 + tranche2 * 0.0108 + (monthly > pmss ? (tranche1 + tranche2) * 0.0014 : 0)
        let apec = options.cadre ? min(monthly, 4 * pmss) * 0.00024 : 0
        let csgBase = min(monthly, 4 * pmss) * 0.9825 + max(0, monthly - 4 * pmss)
        let csgDeductible = csgBase * 0.068
        let csgNonDeductible = csgBase * 0.029
        let social = pension + complementary + balance + apec + csgDeductible + csgNonDeductible
        let netBeforeTax = monthly - social
        let taxable = netBeforeTax + csgNonDeductible
        let rate = neutralRate(monthlyTaxable: taxable)
        var lines = [
            IntlPayrollLine(label: "Пенсионное страхование — 0,4% + 6,9% до PMSS", annual: pension * 12),
            IntlPayrollLine(label: "Дополнительная пенсия Agirc-Arrco", annual: complementary * 12),
            IntlPayrollLine(label: "CEG и CET", annual: balance * 12),
        ]
        if options.cadre { lines.append(IntlPayrollLine(label: "APEC (cadre) — 0,024%", annual: apec * 12)) }
        lines += [
            IntlPayrollLine(label: "CSG вычитаемая — 6,8%", annual: csgDeductible * 12),
            IntlPayrollLine(label: "CSG невычитаемая и CRDS — 2,9%", annual: csgNonDeductible * 12),
            IntlPayrollLine(label: "Налог PAS по нейтральной ставке", annual: taxable * rate * 12),
        ]
        return IntlPayrollResult(grossAnnual: gross, deductions: lines, milestones: [
            IntlPayrollLine(label: "Net avant impôt — на руки до налога", annual: netBeforeTax * 12),
            IntlPayrollLine(label: "Net imposable — база для PAS", annual: taxable * 12),
        ], withholdingRate: rate)
    }

    static func calculate(_ country: IntlCountry, gross: Double, options: IntlPayrollOptions) -> IntlPayrollResult {
        switch country {
        case .us: return unitedStates(gross: gross, options: options)
        case .gb: return unitedKingdom(gross: gross, options: options)
        case .fr: return france(gross: gross, options: options)
        case .tr, .ae: return IntlPayrollResult(grossAnnual: gross, deductions: [], milestones: [], withholdingRate: nil)
        }
    }

    /// Net → gross by bisection (net is monotonic in gross).
    static func grossFor(net: Double, country: IntlCountry, options: IntlPayrollOptions) -> Double {
        guard net > 0 else { return 0 }
        var low = net, high = net * 4 + 50_000
        for _ in 0..<70 {
            let middle = (low + high) / 2
            if calculate(country, gross: middle, options: options).netAnnual < net { low = middle } else { high = middle }
        }
        return (low + high) / 2
    }

    static func notice(_ country: IntlCountry) -> String {
        switch country {
        case .us: return "Оценка для жителя Нью-Йорка с одной работой и без вычетов до налогов (401(k), страховка). Ставки 2026 года: стандартный вычет IRS $16 100 / $32 200, Social Security 6,2% до $184 500, Medicare 1,45% и 0,9% сверх $200 000 ($250 000 для супругов), налог штата NY по ставкам 2026 года (3,9–10,9%) со стандартным вычетом $8 000 / $16 050, налог NYC 3,078–3,876%. Не учитывает дополнительный налог штата при доходе свыше $107 650 и налоговые кредиты. Это оценка, а не налоговая консультация."
        case .gb: return "Оценка для Англии, Уэльса и Северной Ирландии в 2026/27 налоговом году: Personal Allowance £12 570 (уменьшается на £1 за каждые £2 дохода свыше £100 000), ставки 20% / 40% / 45%, National Insurance 8% от £12 570 до £50 270 и 2% сверх. В Шотландии ставки подоходного налога другие. Не учитывает пенсионные взносы, налоговый код и льготы. Это оценка, а не налоговая консультация."
        case .fr: return "Приблизительный расчёт для частного сектора: обязательные взносы работника по ставкам 2026 года (PMSS 4 005 €), без взносов на mutuelle и prévoyance, которые зависят от работодателя и обычно уменьшают сумму на руки. Налог рассчитан по нейтральной сетке PAS для материковой Франции (taux non personnalisé); ваша персональная ставка в impots.gouv.fr может отличаться. Это оценка, а не налоговая консультация."
        case .tr: return "Минимальная зарплата в 2026 году — 33 030 TL брутто и 28 075,50 TL на руки после взносов SGK 14% и страхования от безработицы 1%. По расчёту Минтруда подоходный налог и гербовый сбор с суммы минимальной зарплаты не взимаются. Верхний предел базы взносов SGK в 2026 году — 297 270 TL в месяц. Шкалу подоходного налога на 2026 год для зарплаты выше минимальной уточните на gib.gov.tr или у работодателя."
        case .ae: return "В ОАЭ нет подоходного налога на зарплату физических лиц. Пенсионные взносы GPSSA удерживаются у граждан ОАЭ; для иностранных работников вместо них предусмотрена выплата при окончании работы (end-of-service gratuity) — условия проверьте в трудовом договоре и на mohre.gov.ae. Сумма в договоре обычно и есть сумма к выплате, но уточните удержания за жильё и другие условия у работодателя."
        }
    }

    static func sources(_ country: IntlCountry) -> [(String, String)] {
        switch country {
        case .us: return [
            ("IRS · налоговые параметры 2026", "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill"),
            ("IRS · Publication 15 (2026)", "https://www.irs.gov/publications/p15"),
            ("NY Tax Law § 601 · ставки штата", "https://www.nysenate.gov/legislation/laws/TAX/601"),
            ("NY Paid Family Leave 2026", "https://paidfamilyleave.ny.gov/2026"),
        ]
        case .gb: return [
            ("GOV.UK · Income Tax rates", "https://www.gov.uk/income-tax-rates"),
            ("GOV.UK · ставки для работодателей 2026/27", "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"),
        ]
        case .fr: return [
            ("Service-Public · взносы с зарплаты", "https://www.service-public.gouv.fr/particuliers/vosdroits/F2302"),
            ("Légifrance · CGI art. 204 H (сетка PAS)", "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000054373568"),
            ("URSSAF · симулятор brut → net", "https://mon-entreprise.urssaf.fr/simulateurs/salaire-brut-net"),
        ]
        case .tr: return [
            ("ÇSGB · минимальная зарплата 2026", "https://www.csgb.gov.tr/poco-pages/asgari-ucret/"),
            ("SGK · база взносов 2026", "https://www.sgk.gov.tr/Content/Post/2e0c9e1a-2cfe-4456-af10-49d3de0c58ba/Prime-Esas-Kazanc-Miktarlari-2026-01-14-10-35-39"),
            ("GİB · Gelir İdaresi", "https://www.gib.gov.tr"),
        ]
        case .ae: return [
            ("u.ae · официальный портал ОАЭ", "https://u.ae/en/information-and-services"),
            ("GPSSA · пенсионное обеспечение", "https://gpssa.gov.ae"),
            ("MOHRE · трудовые отношения", "https://www.mohre.gov.ae"),
        ]
        }
    }
}

func intlMoney(_ value: Double, currency: String) -> String {
    value.formatted(.currency(code: currency).precision(.fractionLength(0)).locale(Locale(identifier: "ru_RU")))
}

// MARK: - Salary calculator view

struct IntlSalaryCalculatorView: View {
    private enum Mode: String { case gross, net }
    private enum Period: String { case month, year }
    @State var country: IntlCountry
    @State private var mode: Mode = .gross
    @State private var period: Period = .month
    @State private var amountText = "5000"
    @State private var options = IntlPayrollOptions()
    @FocusState private var focused: Bool

    init(initialCountry: IntlCountry) { _country = State(initialValue: initialCountry) }

    private var divisor: Double { period == .month ? 12 : 1 }
    private var amount: Double { Double(amountText.filter(\.isNumber)) ?? 0 }
    private var result: IntlPayrollResult {
        let annual = amount * (period == .month ? 12 : 1)
        let gross = mode == .gross ? annual : IntlPayroll2026.grossFor(net: annual, country: country, options: options)
        return IntlPayroll2026.calculate(country, gross: gross, options: options)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Picker("Страна", selection: $country) {
                    ForEach(IntlCountry.allCases) { Text(LocalizedStringKey($0.title)).tag($0) }
                }.pickerStyle(.menu).tint(ModuleTheme.work.tint)

                if country.hasCalculator { calculator } else { infoCard }

                NoticeCard(text: LocalizedStringKey(IntlPayroll2026.notice(country)))
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(IntlPayroll2026.sources(country), id: \.1) { source in
                        if let url = URL(string: source.1) {
                            Link(destination: url) { Label(LocalizedStringKey(source.0), systemImage: "arrow.up.right.square") }
                                .font(.system(size: 13, weight: .semibold))
                        }
                    }
                }
            }
            .padding(20).readableContent()
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Зарплата на руки").navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Готово") { focused = false } } }
    }

    @ViewBuilder private var calculator: some View {
        Picker("Режим", selection: $mode) {
            Text("Из «грязной» в «на руки»").tag(Mode.gross)
            Text("Из «на руки» в «грязную»").tag(Mode.net)
        }.pickerStyle(.segmented)
        Picker("Период", selection: $period) {
            Text("В месяц").tag(Period.month)
            Text("В год").tag(Period.year)
        }.pickerStyle(.segmented)

        VStack(alignment: .leading, spacing: 8) {
            Text(mode == .gross ? "Зарплата до вычетов" : "Желаемая сумма на руки")
                .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.slate)
            HStack {
                TextField("0", text: $amountText).keyboardType(.numberPad).focused($focused)
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                Text(verbatim: country.currency).font(.system(size: 20, weight: .bold, design: .rounded)).foregroundStyle(Color.slate)
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))

        optionsCard

        let result = result
        VStack(alignment: .leading, spacing: 4) {
            Text(period == .month ? "На руки в месяц" : "На руки в год").font(.system(size: 12, weight: .semibold)).foregroundStyle(.white.opacity(0.85))
            Text(intlMoney(result.netAnnual / divisor, currency: country.currency)).font(.system(size: 34, weight: .bold, design: .rounded)).foregroundStyle(.white)
            Text("Начислено: \(intlMoney(result.grossAnnual / divisor, currency: country.currency))").font(.system(size: 13)).foregroundStyle(.white.opacity(0.9))
            if let rate = result.withholdingRate {
                Text(String(format: appLocalized("Нейтральная ставка PAS: %@"), (rate * 100).formatted(.number.precision(.fractionLength(0...1)).locale(Locale(identifier: "ru_RU"))) + "%"))
                    .font(.system(size: 12)).foregroundStyle(.white.opacity(0.9))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(18)
        .background(ModuleTheme.work.gradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))

        breakdown("Удержания с работника", rows: result.deductions,
                  total: ("Итого удержания", result.grossAnnual - result.netAnnual))
        if !result.milestones.isEmpty { breakdown("Промежуточные суммы", rows: result.milestones) }
    }

    @ViewBuilder private var optionsCard: some View {
        VStack(spacing: 0) {
            switch country {
            case .us:
                Toggle(isOn: $options.married) { optionLabel("Супруги, совместная декларация", "Married filing jointly: весь доход у одного из супругов") }.padding(14)
                Divider().padding(.leading, 14)
                Toggle(isOn: $options.nycResident) { optionLabel("Живу в Нью-Йорке (NYC)", "Городской налог платят жители пяти районов города") }.padding(14)
            case .gb:
                Picker(selection: $options.studentLoan) {
                    ForEach(UKStudentLoan.allCases) { Text(LocalizedStringKey($0.title)).tag($0) }
                } label: { optionLabel("Студенческий кредит", "Удерживается 9% сверх порога вашего плана") }.padding(14)
                Divider().padding(.leading, 14)
                Toggle(isOn: $options.postgraduateLoan) { optionLabel("Postgraduate Loan", "6% сверх £21 000 в год") }.padding(14)
            case .fr:
                Toggle(isOn: $options.cadre) { optionLabel("Статус cadre", "Добавляет взнос APEC; взносы prévoyance не учитываются") }.padding(14)
            case .tr, .ae:
                EmptyView()
            }
        }
        .tint(ModuleTheme.work.tint)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var infoCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label(LocalizedStringKey(country == .tr ? "Зарплата в Турции" : "Зарплата в ОАЭ"), systemImage: "info.circle.fill")
                .font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(ModuleTheme.work.tint)
            if country == .tr {
                infoRow("Минимальная зарплата брутто", intlMoney(33_030, currency: "TRY"))
                infoRow("SGK — 14% и страхование от безработицы — 1%", intlMoney(4_954.50, currency: "TRY"))
                infoRow("Минимальная зарплата на руки", intlMoney(28_075.50, currency: "TRY"))
            } else {
                Text("Подоходного налога на зарплату нет. Взносы GPSSA — только для граждан ОАЭ.")
                    .font(.system(size: 13)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func infoRow(_ label: String, _ value: String) -> some View {
        HStack {
            Text(LocalizedStringKey(label)).font(.system(size: 13)).foregroundStyle(Color.slate)
            Spacer()
            Text(verbatim: value).font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(Color.ink)
        }
    }

    private func optionLabel(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(LocalizedStringKey(title)).font(.system(size: 14, weight: .semibold))
            Text(LocalizedStringKey(detail)).font(.system(size: 11)).foregroundStyle(Color.slate)
        }
    }

    private func breakdown(_ title: LocalizedStringKey, rows: [IntlPayrollLine], total: (String, Double)? = nil) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            ForEach(rows) { row in
                HStack(alignment: .firstTextBaseline) {
                    Text(LocalizedStringKey(row.label)).font(.system(size: 13)).foregroundStyle(Color.slate)
                    Spacer()
                    Text(verbatim: intlMoney(row.annual / divisor, currency: country.currency)).font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(Color.ink)
                }
            }
            if let total {
                Divider()
                HStack {
                    Text(LocalizedStringKey(total.0)).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                    Spacer()
                    Text(verbatim: intlMoney(total.1 / divisor, currency: country.currency)).font(.system(size: 14, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                }
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

// MARK: - Status deadline rules

struct StatusStep: Hashable {
    enum Offset: Hashable { case months(Int), days(Int), expiry, grace }
    let offset: Offset
    /// Russian source string; `nil` = "Окончание срока: <document>".
    let title: String?
    let detail: String
}

struct StatusDocument: Identifiable, Hashable {
    let id: String
    let title: String
    let steps: [StatusStep]
    let sourceURL: String?
    /// UAE residence visa: the grace period after expiry depends on the residence category.
    var usesGracePeriod = false
}

struct UAEGraceCategory: Identifiable, Hashable {
    let days: Int
    let title: String
    var id: Int { days }
    /// ICP "Renew residence permits" service card.
    static let all = [
        UAEGraceCategory(days: 30, title: "Большинство категорий — 30 дней"),
        UAEGraceCategory(days: 60, title: "Резидентство через спонсора или принимающую сторону — 60 дней"),
        UAEGraceCategory(days: 90, title: "Специалисты 1–3 уровня и владельцы недвижимости — 90 дней"),
        UAEGraceCategory(days: 180, title: "Golden, Green, Blue и другие особые категории — 180 дней"),
    ]
}

enum StatusDeadlineRules {
    private static let passportDetail = "Для поездок, виз и продления статуса часто требуется запас срока действия паспорта. Узнайте сроки замены в консульстве своей страны."
    private static let passportExpiry = "Окончание срока паспорта. После замены обновите данные паспорта в миграционных сервисах страны пребывания."

    private static func passport(_ extraDetail: String? = nil, source: String? = nil) -> StatusDocument {
        StatusDocument(id: "passport", title: "Паспорт", steps: [
            StatusStep(offset: .months(-6), title: "Проверьте срок паспорта", detail: extraDetail ?? passportDetail),
            StatusStep(offset: .expiry, title: nil, detail: passportExpiry),
        ], sourceURL: source)
    }

    private static let licence = StatusDocument(id: "licence", title: "Водительское удостоверение", steps: [
        StatusStep(offset: .days(-30), title: "Проверьте замену водительского удостоверения", detail: "Уточните, можно ли ездить с вашими правами в стране пребывания и как их заменить или продлить."),
        StatusStep(offset: .expiry, title: nil, detail: "Окончание срока водительского удостоверения."),
    ], sourceURL: nil)

    static func documents(for country: IntlCountry) -> [StatusDocument] {
        switch country {
        case .us: return [
            StatusDocument(id: "us.i94", title: "I-94 (разрешённый срок пребывания)", steps: [
                StatusStep(offset: .days(-45), title: "Подать I-539 на продление пребывания", detail: "USCIS рекомендует подавать заявление на продление или смену статуса минимум за 45 дней до окончания срока в I-94. Подать его нужно до окончания разрешённого пребывания. Для рабочих категорий продление обычно подаёт работодатель."),
                StatusStep(offset: .expiry, title: nil, detail: "Последний день разрешённого пребывания по I-94. Пребывание сверх срока без поданного вовремя заявления может привести к запрету на въезд — проверьте дату в I-94 на сайте CBP."),
            ], sourceURL: "https://www.uscis.gov/i-539"),
            StatusDocument(id: "us.greencard", title: "Green Card", steps: [
                StatusStep(offset: .months(-6), title: "Можно подать I-90 на замену Green Card", detail: "USCIS: карту нужно заменить, если её срок истёк или истекает в течение 6 месяцев. Форма I-90 подаётся онлайн или по почте."),
                StatusStep(offset: .expiry, title: nil, detail: "Срок Green Card истекает. Уведомление о приёме I-90 вместе с истёкшей картой подтверждает статус в течение 36 месяцев с даты окончания карты."),
            ], sourceURL: "https://www.uscis.gov/green-card/after-we-grant-your-green-card/replace-your-green-card"),
            StatusDocument(id: "us.ead", title: "EAD (разрешение на работу)", steps: [
                StatusStep(offset: .days(-180), title: "Подать I-765 на продление EAD", detail: "USCIS рекомендует подавать на продление разрешения на работу не раньше чем за 180 дней до окончания текущего EAD."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание EAD. Проверьте статус заявления I-765 на uscis.gov и заранее обсудите с работодателем подтверждение права на работу."),
            ], sourceURL: "https://www.uscis.gov/i-765"),
            passport(), licence,
        ]
        case .gb: return [
            StatusDocument(id: "gb.evisa", title: "eVisa / разрешение на пребывание", steps: [
                StatusStep(offset: .months(-3), title: "Начните готовить продление визы", detail: "Ориентир MigraHelp: за 3 месяца проверьте требования своего маршрута, документы и сборы. Для ряда виз выезд из Великобритании до решения приводит к отзыву заявления."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание разрешения на пребывание. Заявление на продление или смену визы нужно подать до этой даты — срок указан в вашем eVisa."),
            ], sourceURL: "https://www.gov.uk/evisa"),
            passport("Если получите новый паспорт, обновите данные в UKVI account — иначе возможны задержки при поездках и рассмотрении заявлений. Пока ждёте решения по визе, паспорт в аккаунте изменить нельзя.",
                     source: "https://www.gov.uk/update-uk-visas-immigration-account-details"),
            licence,
        ]
        case .fr: return [
            StatusDocument(id: "fr.titre", title: "Titre de séjour / VLS-TS", steps: [
                StatusStep(offset: .months(-4), title: "Открывается окно подачи на продление в ANEF", detail: "Заявление на продление визы VLS-TS или карты пребывания подаётся онлайн в ANEF не раньше чем за 4 месяца и не позже чем за 2 месяца до окончания документа."),
                StatusStep(offset: .months(-2), title: "Последний срок подачи на продление в ANEF", detail: "Подайте заявление не позже этой даты. При опоздании без уважительной причины, кроме стоимости карты, взимается сбор за урегулирование (droit de visa de régularisation) 180 €."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание визы или карты пребывания. Если досье подано вовремя, проверьте в ANEF подтверждение продления рассмотрения (attestation de prolongation d'instruction)."),
            ], sourceURL: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2209"),
            passport(), licence,
        ]
        case .tr: return [
            StatusDocument(id: "tr.ikamet", title: "İkamet (вид на жительство)", steps: [
                StatusStep(offset: .days(-60), title: "Проверьте продление ikamet", detail: "Ориентир MigraHelp: за 60 дней подготовьте документы и медицинскую страховку. Заявление на продление подаётся онлайн на e-ikamet.goc.gov.tr до окончания текущего ikamet; точное окно подачи уточните на goc.gov.tr."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание ikamet. Если заявление на продление не подано, уточните последствия и порядок выезда на goc.gov.tr."),
            ], sourceURL: "https://www.goc.gov.tr/ikamet-izinleri"),
            passport(), licence,
        ]
        case .ae: return [
            StatusDocument(id: "ae.residence", title: "Резидентская виза ОАЭ", steps: [
                StatusStep(offset: .days(-30), title: "Начните продление резидентской визы", detail: "Ориентир MigraHelp: продление оформляется через спонсора (работодателя) или сервисы ICP и GDRFA Dubai. Паспорт для продления должен быть действителен не менее 6 месяцев."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание резидентской визы. После неё действует льготный период, длина которого зависит от категории резидентства."),
                StatusStep(offset: .grace, title: "Окончание льготного периода резидентской визы", detail: "За каждый день пребывания после окончания льготного периода начисляется штраф 50 AED. Продлите визу или выезжайте до этой даты."),
            ], sourceURL: "https://icp.gov.ae/services-details?serviceid=64afe3c1035448005bd52e66", usesGracePeriod: true),
            StatusDocument(id: "ae.emiratesid", title: "Emirates ID", steps: [
                StatusStep(offset: .months(-6), title: "Можно продлить Emirates ID", detail: "Emirates ID можно продлить начиная за 6 месяцев до окончания срока."),
                StatusStep(offset: .expiry, title: nil, detail: "Окончание Emirates ID."),
                StatusStep(offset: .months(1), title: "Последний день продления Emirates ID без штрафа", detail: "Если продлить Emirates ID позже чем через месяц после окончания, начисляется штраф 20 AED в день, максимум 1 000 AED."),
            ], sourceURL: "https://u.ae/en/information-and-services/visa-and-emirates-id/emirates-id"),
            passport(), licence,
        ]
        }
    }

    /// Reminders for an expiry date; past dates are skipped.
    static func deadlines(for document: StatusDocument, expiry: Date, graceDays: Int, calendar: Calendar = .current) -> [LegalDeadline] {
        let expiryDay = calendar.startOfDay(for: expiry)
        let today = calendar.startOfDay(for: .now)
        return document.steps.compactMap { step in
            let date: Date?
            switch step.offset {
            case .months(let value): date = calendar.date(byAdding: .month, value: value, to: expiryDay)
            case .days(let value): date = calendar.date(byAdding: .day, value: value, to: expiryDay)
            case .expiry: date = expiryDay
            case .grace: date = calendar.date(byAdding: .day, value: graceDays, to: expiryDay)
            }
            guard let date, date >= today else { return nil }
            return LegalDeadline(title: step.title ?? LegalDeadline.expiryTitlePrefix + document.title, dueDate: date,
                                 detail: step.detail, sourceURL: document.sourceURL)
        }
    }
}

// MARK: - Status deadline planner view

struct StatusDeadlinePlannerView: View {
    @State private var country: IntlCountry
    @State private var documentID: String
    @State private var expiry = Calendar.current.date(byAdding: .month, value: 6, to: .now) ?? .now
    @State private var graceDays = 30
    @State private var savedCount: Int?
    @State private var notificationsOff = false
    @State private var showingCalendar = false

    init(initialCountry: IntlCountry) {
        _country = State(initialValue: initialCountry)
        _documentID = State(initialValue: StatusDeadlineRules.documents(for: initialCountry).first?.id ?? "passport")
    }

    private var documents: [StatusDocument] { StatusDeadlineRules.documents(for: country) }
    private var document: StatusDocument { documents.first { $0.id == documentID } ?? documents[0] }
    private var preview: [LegalDeadline] { StatusDeadlineRules.deadlines(for: document, expiry: expiry, graceDays: graceDays) }

    var body: some View {
        Form {
            Section {
                Picker("Страна", selection: $country) {
                    ForEach(IntlCountry.allCases) { Text(LocalizedStringKey($0.title)).tag($0) }
                }
                Picker("Документ", selection: $documentID) {
                    ForEach(documents) { Text(LocalizedStringKey($0.title)).tag($0.id) }
                }
                DatePicker("Действителен до", selection: $expiry, displayedComponents: .date)
                if document.usesGracePeriod {
                    Picker("Категория резидентства", selection: $graceDays) {
                        ForEach(UAEGraceCategory.all) { Text(LocalizedStringKey($0.title)).tag($0.days) }
                    }
                }
            } header: { Text("Документ и срок") } footer: {
                Text("Даты хранятся только на этом устройстве и появятся в календаре легализации.")
            }

            Section("Напоминания") {
                if preview.isEmpty {
                    Text("Все расчётные даты уже прошли. Проверьте срок документа в официальном источнике.").foregroundStyle(Color.amber)
                }
                ForEach(preview) { deadline in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(verbatim: deadline.localizedTitle).font(.system(size: 14, weight: .semibold))
                        Text(deadline.dueDate.formatted(date: .long, time: .omitted)).font(.system(size: 12)).foregroundStyle(Color.migraBlue)
                        Text(verbatim: deadline.localizedDetail).font(.system(size: 12)).foregroundStyle(Color.slate)
                    }.padding(.vertical, 2)
                }
                if let source = document.sourceURL, let url = URL(string: source) {
                    Link("Официальный источник", destination: url)
                }
            }

            Section {
                Button {
                    Task { await save() }
                } label: { HStack { Spacer(); Text("Сохранить в календарь").fontWeight(.semibold); Spacer() } }
                .disabled(preview.isEmpty)
                if let savedCount {
                    Label(String(format: appLocalized("Добавлено напоминаний: %lld"), savedCount), systemImage: "checkmark.circle.fill").foregroundStyle(Color.emerald)
                    if notificationsOff {
                        Text("Уведомления отключены — включите их в Настройки iPhone → Уведомления → MigraHelp.").font(.footnote).foregroundStyle(Color.amber)
                    }
                    Button("Открыть календарь легализации") { showingCalendar = true }
                }
            } footer: {
                Text("Даты являются ориентирами для проверки. Правила меняются — сверяйте сроки с официальным источником. MigraHelp не подаёт заявления за пользователя.")
            }
        }
        .navigationTitle("Сроки статуса").navigationBarTitleDisplayMode(.inline)
        .onChange(of: country) { newValue in
            documentID = StatusDeadlineRules.documents(for: newValue).first?.id ?? "passport"
            savedCount = nil
        }
        .onChange(of: documentID) { _ in savedCount = nil }
        .sheet(isPresented: $showingCalendar) { LegalizationCalendarView() }
    }

    private func save() async {
        let items = preview
        let store = LegalizationCalendarStore.shared
        for item in items { try? await store.add(item) }
        notificationsOff = !(await store.requestNotifications())
        savedCount = items.count
    }
}

// MARK: - Hub section

/// "Инструменты" block for the international destinations in the services hub.
struct InternationalToolsSection: View {
    let countryCode: String

    var body: some View {
        if let country = IntlCountry(code: countryCode) {
            VStack(alignment: .leading, spacing: 10) {
                Text("Инструменты").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                NavigationLink { IntlSalaryCalculatorView(initialCountry: country) } label: {
                    ModuleRow(symbol: "banknote.fill", tint: ModuleTheme.work.tint, title: "Зарплата на руки", detail: LocalizedStringKey(country.salaryDetail), badge: country.hasCalculator ? "2026" : nil)
                }
                NavigationLink { StatusDeadlinePlannerView(initialCountry: country) } label: {
                    ModuleRow(symbol: "calendar.badge.clock", tint: .emerald, title: "Сроки статуса", detail: "Напоминания о продлении визы, ВНЖ и документов")
                }
            }.buttonStyle(.plain)
        }
    }
}
