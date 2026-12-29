import SwiftUI
import AuthenticationServices
import StoreKit

struct ProfileView: View {
    @State private var showNotice = false
    @State private var noticeMessage = ""
    @State private var showAuth = false
    @State private var showSignOut = false
    @State private var showDeleteAccount = false
    @State private var showLegalInfo = false
    @State private var showSupport = false
    @State private var activePlan = "free"
    @State private var planUsage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 5)
    @State private var profile: BackendProfile?
    @State private var showProfileEditor = false
    @State private var showFamilyProfile = false
    @State private var showReferral = false
    @AppStorage("migrahelp.language") private var selectedLanguage = "ru"
    @AppStorage("migrahelp.language.userSelected") private var languageWasSelectedByUser = MigraHelpLocalPreferences.hasStoredLanguage
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var destinationCity = "Astana"
    @AppStorage("migrahelp.destination.owner") private var destinationOverrideOwner = ""
    @StateObject private var backend = SupabaseService.shared
    @StateObject private var subscriptions = SubscriptionStore.shared
    @ObservedObject private var config = AppConfig.shared
    /// Paid plans are offered only when App Store products loaded and the server can verify purchases.
    private var canSell: Bool { !subscriptions.products.isEmpty && config.features.appStorePurchases }
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    PageHeader(eyebrow: "Ваш аккаунт", title: "Профиль")
                    Button {
                        if backend.session == nil { showAuth = true }
                        else { showSignOut = true }
                    } label: {
                        HStack(spacing: 14) {
                            ZStack { Circle().fill(Color.migraBlue.opacity(0.12)); Image(systemName: "person.fill").font(.system(size: 25)).foregroundStyle(Color.migraBlue) }.frame(width: 59, height: 59)
                            VStack(alignment: .leading, spacing: 5) {
                                if let account = backend.session?.displayIdentifier { Text(account).font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink) }
                                else { Text("Добро пожаловать").font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink) }
                                Text(LocalizedStringKey(backend.session == nil ? "Войдите, чтобы синхронизировать данные" : "Аккаунт MigraHelp подключён")).font(.system(size: 11)).foregroundStyle(.secondary).multilineTextAlignment(.leading)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.right").font(.system(size: 12, weight: .semibold)).foregroundStyle(.tertiary)
                        }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 18))
                    }.buttonStyle(.plain)

                    VStack(alignment: .leading, spacing: 10) {
                        HStack { Text("ВАША СИТУАЦИЯ").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(.secondary); Spacer(); Button("Изменить") { if backend.session == nil { showAuth = true } else { showProfileEditor = true } }.font(.system(size: 12, weight: .semibold)) }.padding(.horizontal, 3)
                        ProfileInfoRow(icon: "globe", title: "Страна назначения", value: countryTitle(profile?.destinationCountry ?? destinationCountry))
                        ProfileInfoRow(icon: "location", title: "Город", value: cityTitle(profile?.city ?? destinationCity))
                        ProfileInfoRow(icon: "doc.text", title: "Статус документов", value: profile?.migrationStatus ?? localized("Не указан"))
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("Настройки приложения").font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        HStack {
                            Label("Язык интерфейса", systemImage: "globe")
                                .font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                            Spacer()
                            Picker("Язык интерфейса", selection: $selectedLanguage) {
                                Text("Русский").tag("ru")
                                Text("English").tag("en")
                                Text("Қазақша").tag("kk")
                                Text("中文").tag("zh-Hans")
                                Text("Türkçe").tag("tr")
                                Text("हिन्दी").tag("hi")
                                Text("Français").tag("fr")
                                Text("العربية").tag("ar")
                            }.labelsHidden().tint(Color.migraBlue)
                        }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                    }

                    Button {
                        if backend.session == nil { showAuth = true }
                        else { showFamilyProfile = true }
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "person.3.fill").font(.system(size: 19)).foregroundStyle(.white)
                                .frame(width: 43, height: 43).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 13))
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Переезд всей семьи").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                                Text("ВНЖ · поликлиника · школа и сад").font(.system(size: 11)).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right").font(.system(size: 11, weight: .semibold)).foregroundStyle(.tertiary)
                        }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
                    }.buttonStyle(.plain)

                    Button {
                        if backend.session == nil { showAuth = true }
                        else { showReferral = true }
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "gift.fill").font(.system(size: 19)).foregroundStyle(.white)
                                .frame(width: 43, height: 43).background(Color.emerald, in: RoundedRectangle(cornerRadius: 13))
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Пригласи друга — неделя Premium").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                                Text("+7 дней Premium вам и другу").font(.system(size: 11)).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right").font(.system(size: 11, weight: .semibold)).foregroundStyle(.tertiary)
                        }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
                    }.buttonStyle(.plain)

                    VStack(alignment: .leading, spacing: 11) {
                        HStack {
                            Text("Тарифы MigraHelp").font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        }
                        TierCard(name: "Free", detail: "Гиды, маршрут, SOS, карта и 5 вопросов MigraAI в месяц", price: "0 ₸", symbol: "leaf", color: .migraMint, selected: activePlan == "free") { }
                        if canSell || subscriptions.freePremiumUntil != nil {
                            PremiumTrialSection(onSignIn: { showAuth = true })
                        }
                        if canSell {
                        ForEach(subscriptions.products, id: \.id) { product in
                            TierCard(name: "Premium",
                                     detail: "Безлимитный ИИ, проверка документов, напоминания, шаблоны",
                                     price: "\(product.displayPrice) \(periodTitle(product))",
                                     symbol: "crown.fill",
                                     color: Color(red: 0.58, green: 0.37, blue: 0.78),
                                     selected: subscriptions.hasPaidPremium) {
                                // A free trial / referral week must not block buying the App Store subscription.
                                guard !subscriptions.hasPaidPremium else { return }
                                Task { await subscriptions.purchase(product, accountID: backend.session?.userID) }
                            }
                            .disabled(subscriptions.isPurchasing || backend.session == nil)
                        }
                        Button("Восстановить покупки") {
                            Task { await subscriptions.restore(accountID: backend.session?.userID); refreshPlan() }
                        }.font(.system(size: 12, weight: .semibold)).disabled(subscriptions.isPurchasing)
                        Button("Управлять подписками Apple") {
                            if let url = URL(string: "https://apps.apple.com/account/subscriptions") { openURL(url) }
                        }.font(.system(size: 12, weight: .semibold))
                        Text("Оплата списывается с Apple ID при подтверждении покупки. Подписка продлевается автоматически, если не отменить её минимум за 24 часа до конца периода. Управлять подпиской и отменить её можно в настройках Apple ID.")
                            .font(.system(size: 10)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                        HStack(spacing: 14) {
                            Link("Условия использования (EULA)", destination: AppLinks.termsURL)
                            if let privacyURL = AppLinks.privacyURL { Link("Конфиденциальность", destination: privacyURL) }
                            else { Button("Конфиденциальность") { showLegalInfo = true } }
                        }.font(.system(size: 11, weight: .semibold))
                        } else if subscriptions.isLoading {
                            ProgressView().frame(maxWidth: .infinity)
                        }
                        Text("AI-запросы в этом месяце: \(planUsage.requestsUsed) из \(planUsage.monthlyLimit)")
                            .font(.system(size: 11, weight: .medium)).foregroundStyle(.secondary).padding(.horizontal, 3)
                    }

                    VStack(spacing: 0) {
                        Button { showSupport = true } label: { ProfileAction(icon: "questionmark.circle", title: "Помощь и поддержка") }
                            .buttonStyle(.plain)
                        Divider().padding(.leading, 53)
                        Button { showLegalInfo = true } label: { ProfileAction(icon: "hand.raised", title: "Конфиденциальность и условия") }
                            .buttonStyle(.plain)
                    }.background(Color.card, in: RoundedRectangle(cornerRadius: 16))

                    if backend.session != nil {
                        Button("Удалить аккаунт MigraHelp", role: .destructive) { showDeleteAccount = true }
                            .font(.system(size: 13, weight: .semibold)).frame(maxWidth: .infinity, alignment: .leading)
                    }
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showAuth) { AuthView() }
            .sheet(isPresented: $showProfileEditor) {
                // The profile may still be loading (or failed to load); never present an empty sheet.
                if let profile = profile ?? backend.session.map({ session in
                    BackendProfile(id: session.userID, displayName: nil, originCountry: nil, destinationCountry: destinationCountry,
                                   city: destinationCity, migrationStatus: nil, preferredLanguage: selectedLanguage)
                }) { ProfileEditor(profile: profile) { updated in
                    self.profile = updated
                    destinationCountry = updated.destinationCountry ?? "KZ"
                    destinationCity = updated.city ?? defaultCity(for: updated.destinationCountry ?? "KZ")
                } }
            }
            .sheet(isPresented: $showFamilyProfile) { FamilyRelocationView() }
            .sheet(isPresented: $showReferral, onDismiss: { refreshPlan() }) { ReferralView() }
            .sheet(isPresented: $showLegalInfo) { PrivacyTermsView() }
            .sheet(isPresented: $showSupport) { SupportContactView() }
            .alert("Выйти из аккаунта?", isPresented: $showSignOut) {
                Button("Выйти", role: .destructive) { Task { try? await backend.signOut() } }
                Button("Отмена", role: .cancel) {}
            } message: { Text("Сессия хранится в защищённом хранилище этого устройства.") }
            .alert("MigraHelp", isPresented: $showNotice) { Button("Понятно", role: .cancel) { backend.authNotice = nil } } message: { Text(LocalizedStringKey(noticeMessage)) }
            .confirmationDialog("Удалить аккаунт и связанные данные?", isPresented: $showDeleteAccount, titleVisibility: .visible) {
                Button("Удалить аккаунт и данные", role: .destructive) {
                    Task {
                        do { try await backend.deleteAccount() }
                        catch { noticeMessage = error.localizedDescription; showNotice = true }
                    }
                }
                Button("Отмена", role: .cancel) {}
            } message: {
                Text("Профиль, документы, семейные данные и история чатов будут удалены. Активная веб-подписка MigraHelp будет отменена. Подписку Apple нужно отменить отдельно в настройках Apple ID.")
            }
            .alert("Подписка MigraHelp", isPresented: Binding(get: { subscriptions.errorMessage != nil }, set: { if !$0 { subscriptions.errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { subscriptions.errorMessage = nil }
            } message: { Text(LocalizedStringKey(subscriptions.errorMessage ?? "")) }
            .onChange(of: backend.authNotice) { message in
                if let message { noticeMessage = message; showNotice = true }
            }
            .onAppear {
                refreshPlan(); refreshProfile()
                Task { await subscriptions.loadProducts(); await subscriptions.refreshEntitlements(accountID: backend.session?.userID); refreshPlan() }
            }
            .onChange(of: backend.session?.userID) { userID in
                refreshPlan(); refreshProfile()
                Task { await subscriptions.refreshEntitlements(accountID: userID); refreshPlan() }
            }
            .onChange(of: selectedLanguage) { language in
                languageWasSelectedByUser = true
                guard var updated = profile, backend.session != nil else { return }
                updated.preferredLanguage = language
                profile = updated
                Task {
                    do { try await backend.saveProfile(updated) }
                    catch { backend.authNotice = "Настройки сохранены на устройстве, но не синхронизированы с аккаунтом. Повторите после обновления схемы Supabase." }
                }
            }
        }
    }

    private func refreshPlan() {
        guard backend.session != nil else {
            activePlan = "free"
            planUsage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 5)
            return
        }
        Task {
            activePlan = subscriptions.activePlan
            if let usage = try? await backend.fetchPlanUsage() {
                planUsage = usage
                activePlan = usage.planID
            }
        }
    }

    private func periodTitle(_ product: Product) -> String {
        guard let period = product.subscription?.subscriptionPeriod else { return "за период" }
        let unit: String
        switch period.unit {
        case .day: unit = localized(period.value == 1 ? "день" : "дн.")
        case .week: unit = localized(period.value == 1 ? "неделю" : "нед.")
        case .month: unit = localized(period.value == 1 ? "месяц" : "мес.")
        case .year: unit = localized(period.value == 1 ? "год" : "г.")
        @unknown default: unit = localized("за период")
        }
        return "/ \(period.value == 1 ? "" : "\(period.value) ")\(unit)"
    }

    private func localized(_ key: String) -> String {
        guard let path = Bundle.main.path(forResource: selectedLanguage, ofType: "lproj"),
              let languageBundle = Bundle(path: path) else { return appLocalized(key) }
        let selected = languageBundle.localizedString(forKey: key, value: key, table: "Localizable")
        if selected != key { return selected }
        guard let englishPath = Bundle.main.path(forResource: "en", ofType: "lproj"),
              let englishBundle = Bundle(path: englishPath) else { return key }
        return englishBundle.localizedString(forKey: key, value: key, table: "Localizable")
    }

    private func countryTitle(_ code: String) -> String {
        let key: String
        switch code.uppercased() {
        case "FR": key = "Франция"
        case "US": key = "США"
        case "GB", "UK": key = "Великобритания"
        case "TR": key = "Турция"
        case "AE": key = "ОАЭ"
        default: key = "Казахстан"
        }
        return localized(key)
    }

    /// Stored city values are English identifiers ("Astana"); show them in the interface language.
    private func cityTitle(_ value: String) -> String {
        switch value.lowercased() {
        case "astana": return localized("Астана")
        case "almaty": return localized("Алматы")
        case "paris": return localized("Париж")
        case "new york": return localized("Нью-Йорк")
        case "london": return localized("Лондон")
        default: return value
        }
    }

    private func refreshProfile() {
        guard let session = backend.session else { profile = nil; return }
        if MigraHelpLocalPreferences.hasStoredLanguage { languageWasSelectedByUser = true }
        Task {
            do {
                let remote = try await backend.fetchProfile()
                if let remote {
                    var displayedProfile = remote
                    let hasLocalDestination = MigraHelpLocalPreferences.adoptLegacyDestination(for: session.userID)
                    if hasLocalDestination { destinationOverrideOwner = session.userID.uuidString }
                    if hasLocalDestination {
                        displayedProfile.destinationCountry = destinationCountry
                        displayedProfile.city = destinationCity
                    } else {
                        destinationCountry = remote.destinationCountry ?? "KZ"
                        destinationCity = remote.city ?? defaultCity(for: destinationCountry)
                    }
                    if !languageWasSelectedByUser,
                       ["ru", "en", "kk", "zh-Hans", "tr", "hi", "fr", "ar"].contains(remote.preferredLanguage) {
                        selectedLanguage = remote.preferredLanguage
                    }
                    displayedProfile.preferredLanguage = selectedLanguage
                    profile = displayedProfile
                    if hasLocalDestination || languageWasSelectedByUser {
                        var merged = displayedProfile
                        if hasLocalDestination {
                            merged.destinationCountry = destinationCountry
                            merged.city = destinationCity
                        }
                        merged.preferredLanguage = selectedLanguage
                        try? await backend.saveProfile(merged)
                    }
                }
                else {
                    let hasLocalDestination = destinationOverrideOwner == session.userID.uuidString
                    let country = hasLocalDestination ? destinationCountry : "KZ"
                    let city = hasLocalDestination ? destinationCity : defaultCity(for: country)
                    let initial = BackendProfile(id: session.userID, displayName: nil, originCountry: nil,
                                                 destinationCountry: country, city: city, migrationStatus: nil,
                                                 preferredLanguage: selectedLanguage)
                    profile = initial
                    if !hasLocalDestination {
                        destinationCountry = country
                        destinationCity = city
                    }
                    try? await backend.saveProfile(initial)
                }
            } catch { backend.authNotice = "Не удалось синхронизировать профиль. Ваш выбор языка и города сохранён на устройстве." }
        }
    }

    private func defaultCity(for code: String) -> String {
        switch code.uppercased() {
        case "FR": return "Paris"
        case "US": return "New York"
        case "GB", "UK": return "London"
        case "TR": return "Istanbul"
        case "AE": return "Dubai"
        default: return "Astana"
        }
    }
}

private struct FamilyRelocationView: View {
    @Environment(\.dismiss) private var dismiss
    @StateObject private var backend = SupabaseService.shared
    @State private var members: [FamilyMember] = []
    @State private var procedures: [FamilyProcedureItem] = []
    @State private var showAddMember = false
    @State private var memberToDelete: FamilyMember?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var showError = false

    private var completedCount: Int { procedures.filter { $0.status == "completed" }.count }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    PageHeader(eyebrow: "План переезда", title: "Семейный профиль")
                    Text("Храните семейный план отдельно от личных документов. Для родственников используются имя или псевдоним и год рождения — не вводите номера документов и медицинские сведения.")
                        .font(.system(size: 12)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)

                    HStack(spacing: 12) {
                        Image(systemName: "checklist").font(.system(size: 21)).foregroundStyle(Color.migraBlue)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Общий прогресс семьи").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                            Text("\(completedCount) / \(procedures.count)").font(.system(size: 11, weight: .semibold)).foregroundStyle(.secondary)
                            Text("Семейных шагов завершено").font(.system(size: 10)).foregroundStyle(.secondary)
                        }
                        Spacer()
                        ProgressView(value: procedures.isEmpty ? 0 : Double(completedCount) / Double(procedures.count)).tint(Color.migraMint).frame(width: 64)
                    }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 15))

                    SectionTitle(title: "Члены семьи", action: { showAddMember = true }, actionTitle: "Добавить")
                    if isLoading && members.isEmpty {
                        ProgressView().frame(maxWidth: .infinity).padding(32)
                    } else if members.isEmpty {
                        VStack(spacing: 9) {
                            Image(systemName: "person.3").font(.system(size: 28)).foregroundStyle(Color.migraBlue)
                            Text("Добавьте участника семьи").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                            Text("Для каждого появятся отдельные шаги по документам, медицине и обучению детей.")
                                .font(.system(size: 12)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        }.frame(maxWidth: .infinity).padding(22).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
                    } else {
                        ForEach(members) { member in
                            FamilyMemberCard(member: member,
                                procedures: procedures.filter { $0.memberID == member.id },
                                advance: { item in advance(item) },
                                delete: { memberToDelete = member })
                        }
                    }

                    Label("Шаги — ориентир для планирования. Актуальные требования и сроки проверяйте у государственных органов.", systemImage: "info.shield")
                        .font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .navigationTitle("Семья")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .toolbar { ToolbarItem(placement: .navigationBarLeading) { Button { showAddMember = true } label: { Image(systemName: "plus") }.accessibilityLabel("Добавить участника") } }
            .sheet(isPresented: $showAddMember) {
                AddFamilyMemberSheet(addMember: { name, relation, year in
                    try await backend.addFamilyMember(name: name, relationship: relation, birthYear: year)
                    await refresh()
                })
            }
            .confirmationDialog("Удалить участника и его шаги?", isPresented: Binding(get: { memberToDelete != nil }, set: { if !$0 { memberToDelete = nil } })) {
                Button("Удалить", role: .destructive) { if let member = memberToDelete { delete(member) } }
                Button("Отмена", role: .cancel) { memberToDelete = nil }
            } message: { Text("Это удалит только семейный трекер, не документы в сейфе.") }
            .alert("Семейный профиль", isPresented: $showError) { Button("Понятно", role: .cancel) {} } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
            .task { await refresh() }
            .onChange(of: backend.session?.userID) { _ in Task { await refresh() } }
        }
    }

    @MainActor private func refresh() async {
        guard backend.session != nil else { members = []; procedures = []; return }
        isLoading = true
        defer { isLoading = false }
        do {
            async let membersTask = backend.fetchFamilyMembers()
            async let proceduresTask = backend.fetchFamilyProcedures()
            let (loadedMembers, loadedProcedures) = try await (membersTask, proceduresTask)
            members = loadedMembers
            procedures = loadedProcedures
        } catch { errorMessage = error.localizedDescription; showError = true }
    }

    private func advance(_ item: FamilyProcedureItem) {
        let next = item.status == "not_started" ? "in_progress" : item.status == "in_progress" ? "completed" : "not_started"
        Task {
            do { try await backend.updateFamilyProcedure(id: item.id, status: next); await refresh() }
            catch { errorMessage = error.localizedDescription; showError = true }
        }
    }

    private func delete(_ member: FamilyMember) {
        Task {
            do { try await backend.deleteFamilyMember(id: member.id); memberToDelete = nil; await refresh() }
            catch { errorMessage = error.localizedDescription; showError = true }
        }
    }
}

private struct FamilyMemberCard: View {
    let member: FamilyMember
    let procedures: [FamilyProcedureItem]
    let advance: (FamilyProcedureItem) -> Void
    let delete: () -> Void
    @State private var isExpanded = true

    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            HStack(spacing: 10) {
                Image(systemName: member.relationship == "child" ? "figure.and.child.holdinghands" : "person.fill")
                    .foregroundStyle(Color.migraBlue).frame(width: 38, height: 38).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 11))
                VStack(alignment: .leading, spacing: 3) {
                    Text(member.displayName).font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                    HStack(spacing: 3) {
                        Text(relationshipTitle(member.relationship))
                        if let birthYear = member.birthYear { Text("· \(birthYear)") }
                    }.font(.system(size: 11)).foregroundStyle(.secondary)
                }
                Spacer()
                Button { isExpanded.toggle() } label: { Image(systemName: isExpanded ? "chevron.up" : "chevron.down").foregroundStyle(.secondary) }
                    .accessibilityLabel(isExpanded ? "Свернуть" : "Развернуть")
                Menu { Button(role: .destructive, action: delete) { Label("Удалить", systemImage: "trash") } } label: {
                    Image(systemName: "ellipsis").foregroundStyle(.secondary).frame(width: 26, height: 34)
                }
                .accessibilityLabel("Действия с участником")
            }
            if isExpanded {
                ForEach(procedures) { item in
                    Button { advance(item) } label: {
                        HStack(alignment: .top, spacing: 9) {
                            Image(systemName: statusSymbol(item.status)).foregroundStyle(statusColor(item.status)).frame(width: 16).padding(.top, 1)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(procedureTitle(item.category)).font(.system(size: 12, weight: .medium)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                                Text(statusTitle(item.status)).font(.system(size: 10)).foregroundStyle(.secondary)
                            }
                            Spacer(minLength: 0)
                        }.padding(10).background(Color.canvas, in: RoundedRectangle(cornerRadius: 11))
                    }.buttonStyle(.plain)
                }
            }
        }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private func relationshipTitle(_ value: String) -> LocalizedStringKey {
        switch value { case "partner": return "Партнёр"; case "child": return "Ребёнок"; case "parent": return "Родитель"; default: return "Родственник" }
    }
    private func procedureTitle(_ value: String) -> LocalizedStringKey {
        switch value { case "residency": return "Документы и статус пребывания"; case "healthcare": return "Прикрепление к поликлинике"; case "education": return "Школа или детский сад"; default: return "Семейная процедура" }
    }
    private func statusTitle(_ value: String) -> LocalizedStringKey {
        switch value { case "in_progress": return "В процессе"; case "completed": return "Готово"; default: return "Не начато" }
    }
    private func statusSymbol(_ value: String) -> String {
        switch value { case "in_progress": return "clock.fill"; case "completed": return "checkmark.circle.fill"; default: return "circle" }
    }
    private func statusColor(_ value: String) -> Color {
        switch value { case "in_progress": return .migraBlue; case "completed": return .migraMint; default: return .secondary }
    }
}

private struct AddFamilyMemberSheet: View {
    @Environment(\.dismiss) private var dismiss
    let addMember: (String, String, Int?) async throws -> Void
    @State private var name = ""
    @State private var relationship = "child"
    @State private var birthYear = ""
    @State private var isSaving = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Данные участника") {
                    TextField("Имя или псевдоним", text: $name).textContentType(.name)
                    Picker("Кем приходится", selection: $relationship) {
                        Text("Ребёнок").tag("child")
                        Text("Партнёр").tag("partner")
                        Text("Родитель").tag("parent")
                        Text("Другой родственник").tag("other")
                    }
                    TextField("Год рождения (необязательно)", text: $birthYear).keyboardType(.numberPad)
                }
                Section { Text("Не вводите дату рождения целиком, номера документов или сведения о здоровье.").font(.system(size: 12)).foregroundStyle(.secondary) }
            }
            .navigationTitle("Добавить участника")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .navigationBarTrailing) { Button(isSaving ? "Сохраняем…" : "Добавить", action: save).disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isSaving) }
            }
            .alert("Не удалось сохранить", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) {}
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }.presentationDetents([.medium, .large])
    }

    private func save() {
        let year = Int(birthYear)
        guard birthYear.isEmpty || (year != nil && year! >= 1900 && year! <= Calendar.current.component(.year, from: .now)) else {
            errorMessage = "Укажите корректный год рождения или оставьте поле пустым."; return
        }
        isSaving = true
        Task {
            defer { isSaving = false }
            do { try await addMember(name, relationship, year); dismiss() }
            catch { errorMessage = error.localizedDescription }
        }
    }
}

private struct ProfileEditor: View {
    let onSaved: (BackendProfile) -> Void
    @Environment(\.dismiss) private var dismiss
    @StateObject private var backend = SupabaseService.shared
    @State private var profile: BackendProfile
    @State private var originCountry: String
    @State private var destinationCountry: String
    @State private var city: String
    @State private var status: String
    @State private var errorMessage: String?
    @AppStorage("migrahelp.destinationCountry") private var storedDestinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var storedDestinationCity = "Astana"
    @AppStorage("migrahelp.destination.owner") private var destinationOverrideOwner = ""
    @AppStorage("migrahelp.language") private var storedLanguage = "ru"

    init(profile: BackendProfile, onSaved: @escaping (BackendProfile) -> Void) {
        self.onSaved = onSaved
        _profile = State(initialValue: profile)
        _originCountry = State(initialValue: profile.originCountry ?? "")
        let localOwner = UserDefaults.standard.string(forKey: "migrahelp.destination.owner") ?? ""
        let shouldUseLocalDestination = localOwner == profile.id.uuidString
        let savedCountry = shouldUseLocalDestination ? (UserDefaults.standard.string(forKey: "migrahelp.destinationCountry") ?? "KZ") : (profile.destinationCountry ?? "KZ")
        let destination = savedCountry.uppercased()
        let defaultCity = ["KZ": "Astana", "FR": "Paris", "US": "New York", "GB": "London", "TR": "Istanbul", "AE": "Dubai"][destination] ?? ""
        let savedCityValue = shouldUseLocalDestination ? (UserDefaults.standard.string(forKey: "migrahelp.destinationCity") ?? profile.city ?? "") : (profile.city ?? "")
        let savedCity = savedCityValue.lowercased()
        let selectedCity = destination == "KZ" && (savedCity.contains("almaty") || savedCity.contains("алматы")) ? "Almaty" : defaultCity
        _destinationCountry = State(initialValue: destination)
        _city = State(initialValue: selectedCity)
        _status = State(initialValue: profile.migrationStatus ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Маршрут") {
                    TextField("Страна исхода (код ISO, например KG)", text: $originCountry).textInputAutocapitalization(.characters).autocorrectionDisabled()
                    Picker("Страна назначения", selection: $destinationCountry) {
                        Text("Казахстан").tag("KZ")
                        Text("Франция").tag("FR")
                        Text("США").tag("US")
                        Text("Великобритания").tag("GB")
                        Text("Турция").tag("TR")
                        Text("ОАЭ").tag("AE")
                    }
                    .onChange(of: destinationCountry) { code in
                        let defaults = ["KZ": "Astana", "FR": "Paris", "US": "New York", "GB": "London", "TR": "Istanbul", "AE": "Dubai"]
                        city = defaults[code] ?? "Astana"
                    }
                    Picker("Город", selection: $city) {
                        if destinationCountry == "KZ" {
                            Text("Астана").tag("Astana")
                            Text("Алматы").tag("Almaty")
                        } else if destinationCountry == "FR" {
                            Text("Париж").tag("Paris")
                        } else if destinationCountry == "US" {
                            Text("Нью-Йорк").tag("New York")
                        } else if destinationCountry == "TR" {
                            Text("Стамбул").tag("Istanbul")
                        } else if destinationCountry == "AE" {
                            Text("Дубай").tag("Dubai")
                        } else {
                            Text("Лондон").tag("London")
                        }
                    }
                    TextField("Текущий статус / тип документов", text: $status)
                }
                Section { Text("Эти сведения MigraAI использует как контекст. Не добавляйте номера паспортов или другие чувствительные данные.").font(.system(size: 12)).foregroundStyle(.secondary) }
            }
            .navigationTitle("Ваш профиль переезда")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .navigationBarTrailing) { Button("Сохранить") { save() } }
            }
            .alert("Не удалось сохранить", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
        .presentationDetents([.medium, .large])
    }

    private func save() {
        guard let userID = backend.session?.userID else { errorMessage = "Войдите, чтобы синхронизировать профиль."; return }
        let updated = BackendProfile(id: userID, displayName: profile.displayName,
            originCountry: originCountry.isEmpty ? nil : String(originCountry.prefix(2)).uppercased(),
            destinationCountry: destinationCountry,
            city: city.isEmpty ? nil : city, migrationStatus: status.isEmpty ? nil : status,
            preferredLanguage: storedLanguage)
        // Apply destination locally first so navigation never jumps back when an
        // older Supabase schema rejects the profile upsert.
        storedDestinationCountry = destinationCountry
        storedDestinationCity = city
        destinationOverrideOwner = userID.uuidString
        onSaved(updated)
        dismiss()
        Task {
            do { try await backend.saveProfile(updated) }
            catch { backend.authNotice = "Настройки сохранены на устройстве, но не синхронизированы с аккаунтом. Повторите после обновления схемы Supabase." }
        }
    }
}

private struct ProfileInfoRow: View {
    let icon: String
    let title: LocalizedStringKey
    let value: String
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon).foregroundStyle(Color.migraBlue).frame(width: 35, height: 35).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 11))
            VStack(alignment: .leading, spacing: 3) { Text(title).font(.system(size: 11)).foregroundStyle(.secondary); Text(value).font(.system(size: 13, weight: .medium)).foregroundStyle(Color.ink) }
            Spacer(); Image(systemName: "chevron.right").font(.system(size: 10, weight: .semibold)).foregroundStyle(.tertiary)
        }.padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
    }
}

private struct TierCard: View {
    let name: String
    let detail: String
    let price: String
    let symbol: String
    let color: Color
    let selected: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 11) {
                Image(systemName: symbol).font(.system(size: 15, weight: .semibold)).foregroundStyle(color).frame(width: 39, height: 39).background(color.opacity(0.09), in: RoundedRectangle(cornerRadius: 12))
                VStack(alignment: .leading, spacing: 4) { Text(LocalizedStringKey(name)).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.ink); Text(LocalizedStringKey(detail)).font(.system(size: 10)).foregroundStyle(.secondary) }
                Spacer(minLength: 4)
                VStack(alignment: .trailing, spacing: 4) {
                    Text(price).font(.system(size: 12, weight: .bold)).foregroundStyle(Color.ink)
                    if selected { Text("ТЕКУЩИЙ").font(.system(size: 8, weight: .bold)).tracking(0.5).foregroundStyle(color) }
                }
            }.padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 15)).overlay(RoundedRectangle(cornerRadius: 15).stroke(selected ? color.opacity(0.38) : .clear, lineWidth: 1))
        }.buttonStyle(.plain)
    }
}

private struct ProfileAction: View {
    let icon: String
    let title: String
    var body: some View {
        HStack(spacing: 12) { Image(systemName: icon).font(.system(size: 15)).foregroundStyle(Color.migraBlue).frame(width: 27); Text(LocalizedStringKey(title)).font(.system(size: 13, weight: .medium)).foregroundStyle(Color.ink); Spacer(); Image(systemName: "chevron.right").font(.system(size: 10, weight: .semibold)).foregroundStyle(.tertiary) }.padding(14)
    }
}

/// "Пригласи друга — неделя Premium": the user's code and link, stats, and a field to redeem a friend's code.
private struct ReferralView: View {
    @Environment(\.dismiss) private var dismiss
    @ObservedObject private var inbox = ReferralInbox.shared
    @State private var code: String?
    @State private var stats: ReferralStats?
    @State private var isLoading = false
    @State private var loadError: String?
    @State private var copied = false
    @State private var friendCode = ""
    @State private var isRedeeming = false
    @State private var redeemMessage: String?
    @State private var redeemSucceeded = false

    private var link: URL? { code.flatMap { URL(string: ReferralInbox.linkBase + $0) } }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 8) {
                        Image(systemName: "gift.fill").font(.system(size: 26, weight: .bold)).foregroundStyle(.white)
                            .frame(width: 54, height: 54).background(.white.opacity(0.2), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        Text("Пригласи друга — неделя Premium").font(.system(size: 24, weight: .bold, design: .rounded)).foregroundStyle(.white)
                        Text("Поделитесь своим кодом. Когда друг введёт его в течение 3 дней после регистрации, вы оба получите 7 дней Premium.")
                            .font(.system(size: 13)).foregroundStyle(.white.opacity(0.92)).fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(20)
                    .background(LinearGradient(colors: [Color.emerald, Color(red: 0.36, green: 0.27, blue: 0.86)], startPoint: .topLeading, endPoint: .bottomTrailing),
                                in: RoundedRectangle(cornerRadius: 24, style: .continuous))

                    codeCard
                    if let stats { statsCard(stats) }
                    redeemCard
                }
                .padding(20).readableContent()
            }
            .background(Color.canvas.ignoresSafeArea())
            .navigationTitle("Приглашения").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .task { await load() }
            .onAppear { if friendCode.isEmpty, let pending = inbox.pendingCode { friendCode = pending } }
        }
    }

    @ViewBuilder private var codeCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("ВАШ КОД").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(.secondary)
            if let code, let link {
                Text(code).font(.system(size: 30, weight: .heavy, design: .monospaced)).foregroundStyle(Color.ink).textSelection(.enabled)
                Text(link.absoluteString).font(.system(size: 12)).foregroundStyle(Color.migraBlue).textSelection(.enabled)
                HStack(spacing: 10) {
                    Button {
                        UIPasteboard.general.string = link.absoluteString
                        copied = true
                        Task { try? await Task.sleep(nanoseconds: 2_000_000_000); copied = false }
                    } label: {
                        Label(LocalizedStringKey(copied ? "Скопировано" : "Скопировать"), systemImage: copied ? "checkmark" : "doc.on.doc")
                            .font(.system(size: 14, weight: .semibold)).frame(maxWidth: .infinity).frame(height: 46)
                            .foregroundStyle(Color.migraBlue).background(Color.migraBlue.opacity(0.1), in: RoundedRectangle(cornerRadius: 13))
                    }
                    ShareLink(item: link, message: Text(String(format: appLocalized("Присоединяйся к MigraHelp — помощнику для переезда. По моему коду %@ мы оба получим неделю Premium:"), code))) {
                        Label("Поделиться", systemImage: "square.and.arrow.up")
                            .font(.system(size: 14, weight: .semibold)).frame(maxWidth: .infinity).frame(height: 46)
                            .foregroundStyle(.white).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 13))
                    }
                }
            } else if isLoading {
                ProgressView().frame(maxWidth: .infinity).padding()
            } else if let loadError {
                Text(LocalizedStringKey(loadError)).font(.system(size: 13)).foregroundStyle(Color.slate)
                Button("Повторить") { Task { await load() } }.font(.system(size: 13, weight: .semibold))
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func statsCard(_ stats: ReferralStats) -> some View {
        HStack(spacing: 12) {
            statTile(value: "\(stats.invited)", title: "Приглашено друзей")
            statTile(value: "\(stats.daysEarned)", title: "Дней Premium получено")
        }
    }

    private func statTile(value: String, title: LocalizedStringKey) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(value).font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            Text(title).font(.system(size: 11)).foregroundStyle(.secondary)
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private var redeemCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("У меня есть код приглашения").font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink)
            Text("Код можно ввести в течение 3 дней после регистрации, один раз.")
                .font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 10) {
                TextField("Код приглашения", text: $friendCode)
                    .textInputAutocapitalization(.characters).autocorrectionDisabled()
                    .font(.system(size: 15, weight: .semibold, design: .monospaced))
                    .padding(.horizontal, 12).frame(height: 46)
                    .background(Color.canvas, in: RoundedRectangle(cornerRadius: 12))
                Button { Task { await redeem() } } label: {
                    Group { if isRedeeming { ProgressView().tint(.white) } else { Text("Применить") } }
                        .font(.system(size: 14, weight: .bold)).foregroundStyle(.white)
                        .padding(.horizontal, 16).frame(height: 46).background(Color.emerald, in: RoundedRectangle(cornerRadius: 12))
                }
                .disabled(isRedeeming || ReferralInbox.normalized(friendCode) == nil)
            }
            if let redeemMessage {
                Label(redeemMessage, systemImage: redeemSucceeded ? "checkmark.circle.fill" : "exclamationmark.circle.fill")
                    .font(.system(size: 12, weight: .medium)).foregroundStyle(redeemSucceeded ? Color.emerald : Color.red)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func load() async {
        isLoading = true
        loadError = nil
        defer { isLoading = false }
        do {
            async let codeValue = SupabaseService.shared.fetchReferralCode()
            async let statsValue = SupabaseService.shared.fetchReferralStats()
            code = try await codeValue
            stats = try? await statsValue
        } catch {
            loadError = error.localizedDescription
        }
    }

    private func redeem() async {
        guard let normalized = ReferralInbox.normalized(friendCode) else { return }
        isRedeeming = true
        defer { isRedeeming = false }
        do {
            let until = try await SupabaseService.shared.redeemReferral(code: normalized)
            inbox.pendingCode = nil
            redeemSucceeded = true
            redeemMessage = until.map { String(format: appLocalized("Код приглашения применён: Premium до %@"), premiumDateText($0)) }
                ?? appLocalized("Код приглашения применён.")
            friendCode = ""
            await PremiumAccess.shared.refresh()
        } catch {
            if case BackendError.server = error { inbox.pendingCode = nil }
            redeemSucceeded = false
            redeemMessage = error.localizedDescription
        }
    }
}
