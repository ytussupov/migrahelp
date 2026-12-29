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
    @State private var activePlan = "free"
    @State private var planUsage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 20)
    @State private var profile: BackendProfile?
    @State private var showProfileEditor = false
    @State private var showFamilyProfile = false
    @AppStorage("migrahelp.language") private var selectedLanguage = "ru"
    @StateObject private var backend = SupabaseService.shared
    @StateObject private var subscriptions = SubscriptionStore.shared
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
                                if let email = backend.session?.email { Text(email).font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink) }
                                else { Text("Добро пожаловать").font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink) }
                                Text(LocalizedStringKey(backend.session == nil ? "Войдите, чтобы синхронизировать данные" : "Аккаунт MigraHelp подключён")).font(.system(size: 11)).foregroundStyle(.secondary).multilineTextAlignment(.leading)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.right").font(.system(size: 12, weight: .semibold)).foregroundStyle(.tertiary)
                        }.padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 18))
                    }.buttonStyle(.plain)

                    VStack(alignment: .leading, spacing: 10) {
                        HStack { Text("ВАША СИТУАЦИЯ").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(.secondary); Spacer(); Button("Изменить") { if backend.session == nil { showAuth = true } else { showProfileEditor = true } }.font(.system(size: 12, weight: .semibold)) }.padding(.horizontal, 3)
                        ProfileInfoRow(icon: "globe", title: "Страна назначения", value: profile?.destinationCountry ?? "KZ")
                        ProfileInfoRow(icon: "location", title: "Город", value: profile?.city ?? "Не выбран")
                        ProfileInfoRow(icon: "doc.text", title: "Статус документов", value: profile?.migrationStatus ?? "Не указан")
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

                    VStack(alignment: .leading, spacing: 11) {
                        HStack {
                            Text("Тарифы MigraHelp").font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        }
                        TierCard(name: "Free", detail: "Базовые инструменты и карта", price: "0 ₸", symbol: "leaf", color: .migraMint, selected: activePlan == "free") { }
                        ForEach(subscriptions.products, id: \.id) { product in
                            let plan = product.id.contains("vip") ? "vip" : "pro"
                            TierCard(name: plan == "vip" ? "VIP" : "Pro",
                                     detail: plan == "vip" ? "До 2000 AI-запросов в месяц" : "До 500 AI-запросов в месяц",
                                     price: activePlan == plan ? "Текущий · \(product.displayPrice) \(periodTitle(product))" : "\(product.displayPrice) \(periodTitle(product))",
                                     symbol: plan == "vip" ? "crown.fill" : "sparkles",
                                     color: plan == "vip" ? Color(red: 0.58, green: 0.37, blue: 0.78) : .migraBlue,
                                     selected: activePlan == plan) {
                                guard activePlan != plan else { return }
                                Task { await subscriptions.purchase(product, accountID: backend.session?.userID) }
                            }
                            .disabled(subscriptions.isPurchasing || backend.session == nil)
                        }
                        if subscriptions.products.isEmpty {
                            Text(subscriptions.isLoading ? "Загрузка тарифов App Store…" : "Тарифы появятся после настройки подписок в App Store Connect.")
                                .font(.system(size: 11)).foregroundStyle(.secondary)
                        }
                        Button("Восстановить покупки") {
                            Task { await subscriptions.restore(accountID: backend.session?.userID); refreshPlan() }
                        }.font(.system(size: 12, weight: .semibold)).disabled(subscriptions.isPurchasing)
                        Button("Управлять подписками Apple") {
                            if let url = URL(string: "https://apps.apple.com/account/subscriptions") { openURL(url) }
                        }.font(.system(size: 12, weight: .semibold))
                        Text("Оплата через Apple. Подписка автоматически продлевается, отмена доступна в настройках Apple ID.")
                            .font(.system(size: 10)).foregroundStyle(.secondary)
                        Text("AI-запросы в этом месяце: \(planUsage.requestsUsed) из \(planUsage.monthlyLimit)")
                            .font(.system(size: 11, weight: .medium)).foregroundStyle(.secondary).padding(.horizontal, 3)
                    }

                    VStack(spacing: 0) {
                        ProfileAction(icon: "clock.arrow.circlepath", title: "История консультаций")
                        Divider().padding(.leading, 53)
                        ProfileAction(icon: "bookmark", title: "Сохранённые места")
                        Divider().padding(.leading, 53)
                        ProfileAction(icon: "questionmark.circle", title: "Помощь и поддержка")
                        Divider().padding(.leading, 53)
                        Button { showLegalInfo = true } label: { ProfileAction(icon: "hand.raised", title: "Конфиденциальность и условия") }
                            .buttonStyle(.plain)
                    }.background(Color.card, in: RoundedRectangle(cornerRadius: 16))

                    if backend.session != nil {
                        Button("Удалить аккаунт MigraHelp", role: .destructive) { showDeleteAccount = true }
                            .font(.system(size: 13, weight: .semibold)).frame(maxWidth: .infinity, alignment: .leading)
                    }
                }.padding(20)
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showAuth) { AuthSheet() }
            .sheet(isPresented: $showProfileEditor) {
                if let profile { ProfileEditor(profile: profile) { updated in self.profile = updated } }
            }
            .sheet(isPresented: $showFamilyProfile) { FamilyRelocationView() }
            .sheet(isPresented: $showLegalInfo) { PrivacyTermsView() }
            .alert("Выйти из аккаунта?", isPresented: $showSignOut) {
                Button("Выйти", role: .destructive) { Task { try? await backend.signOut() } }
                Button("Отмена", role: .cancel) {}
            } message: { Text("Сессия хранится в защищённом хранилище этого устройства.") }
            .alert("MigraHelp", isPresented: $showNotice) { Button("Понятно", role: .cancel) { backend.authNotice = nil } } message: { Text(noticeMessage) }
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
                guard var updated = profile, backend.session != nil else { return }
                updated.preferredLanguage = language
                profile = updated
                Task {
                    do { try await backend.saveProfile(updated) }
                    catch { noticeMessage = error.localizedDescription; showNotice = true }
                }
            }
        }
    }

    private func refreshPlan() {
        guard backend.session != nil else {
            activePlan = "free"
            planUsage = PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 20)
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
              let languageBundle = Bundle(path: path) else { return key }
        return languageBundle.localizedString(forKey: key, value: key, table: "Localizable")
    }

    private func refreshProfile() {
        guard let session = backend.session else { profile = nil; return }
        Task {
            do {
                let remote = try await backend.fetchProfile()
                if let remote {
                    profile = remote
                    if ["ru", "en", "kk", "zh-Hans", "tr"].contains(remote.preferredLanguage) {
                        selectedLanguage = remote.preferredLanguage
                    }
                }
                else {
                    let initial = BackendProfile(id: session.userID, displayName: nil, originCountry: nil,
                                                 destinationCountry: "KZ", city: nil, migrationStatus: nil,
                                                 preferredLanguage: selectedLanguage)
                    try await backend.saveProfile(initial)
                    profile = initial
                }
            } catch { backend.authNotice = error.localizedDescription }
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
                }.padding(20)
            }
            .background(Color.canvas)
            .navigationTitle("Семья")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .toolbar { ToolbarItem(placement: .navigationBarLeading) { Button { showAddMember = true } label: { Image(systemName: "plus") } } }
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
            .alert("Семейный профиль", isPresented: $showError) { Button("Понятно", role: .cancel) {} } message: { Text(errorMessage ?? "") }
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
                Menu { Button(role: .destructive, action: delete) { Label("Удалить", systemImage: "trash") } } label: {
                    Image(systemName: "ellipsis").foregroundStyle(.secondary).frame(width: 26, height: 34)
                }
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
            } message: { Text(errorMessage ?? "") }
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

private struct AuthSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @StateObject private var backend = SupabaseService.shared
    @State private var email = ""
    @State private var password = ""
    @State private var isCreatingAccount = false
    @State private var isBusy = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Email", text: $email).textInputAutocapitalization(.never).keyboardType(.emailAddress).autocorrectionDisabled()
                    SecureField("Пароль", text: $password)
                    Button(isBusy ? "Подождите…" : (isCreatingAccount ? "Создать аккаунт" : "Войти")) { emailAuth() }
                        .disabled(isBusy || email.isEmpty || password.count < 8)
                        .frame(maxWidth: .infinity, alignment: .center)
                } header: { Text("Email") }
                Section {
                    Button { launchGoogle() } label: { Label("Продолжить с Google", systemImage: "globe") }
                    Button { launchTelegram() } label: { Label("Продолжить с Telegram", systemImage: "paperplane.fill") }
                    SignInWithAppleButton(.signIn, onRequest: { request in
                        request.requestedScopes = [.email, .fullName]
                        request.nonce = backend.prepareAppleNonce()
                    }, onCompletion: { result in
                        switch result {
                        case .success(let authorization):
                            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                                  let tokenData = credential.identityToken,
                                  let identityToken = String(data: tokenData, encoding: .utf8) else {
                                errorMessage = "Apple не вернул токен авторизации. Повторите попытку."
                                return
                            }
                            let authorizationCode = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
                            Task {
                                do { try await backend.signInWithApple(identityToken: identityToken, authorizationCode: authorizationCode); dismiss() }
                                catch { errorMessage = error.localizedDescription }
                            }
                        case .failure(let error):
                            errorMessage = error.localizedDescription
                        }
                    })
                    .signInWithAppleButtonStyle(.black)
                    .frame(height: 44)
                } header: { Text("Или через") }
                Section {
                    Button(isCreatingAccount ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться") { isCreatingAccount.toggle() }
                        .frame(maxWidth: .infinity, alignment: .center)
                    Text("После настройки Supabase включите провайдер Google. Для Telegram зарегистрируйте бота и домен через BotFather.")
                        .font(.system(size: 11)).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Аккаунт MigraHelp")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .onChange(of: backend.session?.userID) { userID in if userID != nil { dismiss() } }
            .alert("Не удалось войти", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(errorMessage ?? "") }
        }
        .presentationDetents([.medium, .large])
    }

    private func emailAuth() {
        isBusy = true
        Task {
            defer { isBusy = false }
            do {
                if isCreatingAccount {
                    let hasSession = try await backend.signUp(email: email.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
                    if hasSession { dismiss() }
                    else { errorMessage = "Проверьте почту и подтвердите регистрацию, затем войдите." }
                } else {
                    try await backend.signIn(email: email.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
                    dismiss()
                }
            } catch { errorMessage = error.localizedDescription }
        }
    }

    private func launchGoogle() {
        do { openURL(try backend.googleOAuthURL()) }
        catch { errorMessage = error.localizedDescription }
    }

    private func launchTelegram() {
        do { openURL(try backend.telegramOAuthURL()) }
        catch { errorMessage = error.localizedDescription }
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

    init(profile: BackendProfile, onSaved: @escaping (BackendProfile) -> Void) {
        self.onSaved = onSaved
        _profile = State(initialValue: profile)
        _originCountry = State(initialValue: profile.originCountry ?? "")
        _destinationCountry = State(initialValue: profile.destinationCountry ?? "KZ")
        _city = State(initialValue: profile.city ?? "")
        _status = State(initialValue: profile.migrationStatus ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Маршрут") {
                    TextField("Страна исхода (код ISO, например KG)", text: $originCountry).textInputAutocapitalization(.characters).autocorrectionDisabled()
                    TextField("Страна назначения (код ISO, например KZ)", text: $destinationCountry).textInputAutocapitalization(.characters).autocorrectionDisabled()
                    TextField("Город", text: $city)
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
            } message: { Text(errorMessage ?? "") }
        }
        .presentationDetents([.medium, .large])
    }

    private func save() {
        guard let userID = backend.session?.userID else { errorMessage = "Войдите, чтобы синхронизировать профиль."; return }
        let updated = BackendProfile(id: userID, displayName: profile.displayName,
            originCountry: originCountry.isEmpty ? nil : String(originCountry.prefix(2)).uppercased(),
            destinationCountry: destinationCountry.isEmpty ? nil : String(destinationCountry.prefix(2)).uppercased(),
            city: city.isEmpty ? nil : city, migrationStatus: status.isEmpty ? nil : status,
            preferredLanguage: profile.preferredLanguage)
        Task {
            do { try await backend.saveProfile(updated); onSaved(updated); dismiss() }
            catch { errorMessage = error.localizedDescription }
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
