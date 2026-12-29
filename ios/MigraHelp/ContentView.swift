import SwiftUI

enum AppTab: CaseIterable {
    case dashboard, services, assistant, vault, profile

    var label: LocalizedStringKey {
        switch self {
        case .dashboard: return "Главная"
        case .services: return "Сервисы"
        case .assistant: return "MigraAI"
        case .vault: return "Документы"
        case .profile: return "Профиль"
        }
    }

    var icon: String {
        switch self {
        case .dashboard: return "house.fill"
        case .services: return "square.grid.2x2.fill"
        case .assistant: return "sparkles"
        case .vault: return "folder.fill"
        case .profile: return "person.crop.circle"
        }
    }
}

enum MigraHelpLocalPreferences {
    static var hasStoredLanguage: Bool {
        UserDefaults.standard.object(forKey: "migrahelp.language") != nil
    }

    static func adoptLegacyDestination(for userID: UUID) -> Bool {
        let defaults = UserDefaults.standard
        let ownerKey = "migrahelp.destination.owner"
        let owner = defaults.string(forKey: ownerKey) ?? ""
        if owner == userID.uuidString { return true }
        guard owner.isEmpty else { return false }

        let country = defaults.string(forKey: "migrahelp.destinationCountry") ?? "KZ"
        let city = defaults.string(forKey: "migrahelp.destinationCity") ?? "Astana"
        guard country.uppercased() != "KZ" || city.lowercased() != "astana" else { return false }
        defaults.set(userID.uuidString, forKey: ownerKey)
        return true
    }
}

struct ContentView: View {
    @StateObject private var store = MigraStore()
    @State private var selectedTab: AppTab = {
        switch LaunchOptions.initialTab {
        case "services": return .services
        case "assistant": return .assistant
        case "vault": return .vault
        case "profile": return .profile
        default: return .dashboard
        }
    }()
    @State private var showMap = false
    @State private var showNewPassword = false
    @AppStorage("migrahelp.language") private var selectedLanguage = "ru"
    @AppStorage("migrahelp.language.userSelected") private var languageWasSelectedByUser = MigraHelpLocalPreferences.hasStoredLanguage
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var destinationCity = "Astana"
    @AppStorage("migrahelp.destination.owner") private var destinationOverrideOwner = ""
    @StateObject private var backend = SupabaseService.shared
    @ObservedObject private var referralInbox = ReferralInbox.shared

    var body: some View {
        TabView(selection: $selectedTab) {
            DashboardView(store: store, openMap: { showMap = true }, openChat: { selectedTab = .assistant }, openServices: { selectedTab = .services })
                .tabItem { Label(AppTab.dashboard.label, systemImage: AppTab.dashboard.icon) }.tag(AppTab.dashboard)
            ServicesHubView(store: store)
                .tabItem { Label(AppTab.services.label, systemImage: AppTab.services.icon) }.tag(AppTab.services)
            ChatView(openProfile: { selectedTab = .profile })
                .tabItem { Label(AppTab.assistant.label, systemImage: AppTab.assistant.icon) }.tag(AppTab.assistant)
            DocumentVaultView(store: store)
                .tabItem { Label(AppTab.vault.label, systemImage: AppTab.vault.icon) }.tag(AppTab.vault)
            ProfileView()
                .tabItem { Label(AppTab.profile.label, systemImage: AppTab.profile.icon) }.tag(AppTab.profile)
        }
        .tint(.migraBlue)
        .environment(\.locale, Locale(identifier: selectedLanguage))
        .environment(\.layoutDirection, selectedLanguage == "ar" ? .rightToLeft : .leftToRight)
        .sheet(isPresented: $showMap) {
            NavigationStack {
                MapExploreView(store: store)
                    .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { showMap = false } } }
                    .navigationBarTitleDisplayMode(.inline)
            }
            .environment(\.locale, Locale(identifier: selectedLanguage))
        }
        .sheet(isPresented: $showNewPassword, onDismiss: { backend.isPasswordRecovery = false }) { NewPasswordView() }
        .onChange(of: backend.isPasswordRecovery) { isRecovery in
            guard isRecovery else { showNewPassword = false; return }
            // A recovery code is entered in AuthView, which is itself a sheet that is still on screen (or dismissing)
            // when recovery starts; presenting a second sheet at that moment silently fails and the user never
            // gets to set a new password. Wait for the auth sheet to go away first.
            Task {
                try? await Task.sleep(nanoseconds: 800_000_000)
                showNewPassword = backend.isPasswordRecovery
            }
        }
        .task {
            CloudSync.shared.start()
            if MigraHelpLocalPreferences.hasStoredLanguage { languageWasSelectedByUser = true }
            await AppConfig.shared.refresh()
            await PremiumAccess.shared.refresh()
            await syncDestinationFromProfile()
            await referralInbox.redeemPendingIfPossible()
        }
        .onChange(of: backend.session?.userID) { _ in
            Task {
                await syncDestinationFromProfile()
                await referralInbox.redeemPendingIfPossible()
            }
        }
        .alert("Приглашение MigraHelp", isPresented: Binding(get: { referralInbox.message != nil }, set: { if !$0 { referralInbox.message = nil } })) {
            Button("Понятно", role: .cancel) { referralInbox.message = nil }
        } message: { Text(referralInbox.message ?? "") }
        .onOpenURL { url in
            if referralInbox.handle(url) { selectedTab = .profile; return }
            Task {
                do { try await SupabaseService.shared.handleAuthCallback(url) }
                catch { SupabaseService.shared.authNotice = error.localizedDescription }
            }
        }
    }

    private func syncDestinationFromProfile() async {
        guard let session = backend.session,
              var profile = try? await backend.fetchProfile() else { return }

        let hasLocalDestination = MigraHelpLocalPreferences.adoptLegacyDestination(for: session.userID)
        if hasLocalDestination { destinationOverrideOwner = session.userID.uuidString }
        if hasLocalDestination {
            profile.destinationCountry = destinationCountry
            profile.city = destinationCity
        } else {
            destinationCountry = profile.destinationCountry ?? "KZ"
            destinationCity = profile.city ?? defaultCity(for: destinationCountry)
        }

        if !languageWasSelectedByUser,
           Self.supportedLanguages.contains(profile.preferredLanguage) {
            selectedLanguage = profile.preferredLanguage
        }
        profile.preferredLanguage = selectedLanguage

        // A profile migration may not have been applied on an older Supabase project.
        // Keep local choices and retry syncing them on the next app launch.
        if hasLocalDestination || languageWasSelectedByUser {
            try? await backend.saveProfile(profile)
        }
    }

    private static let supportedLanguages = ["ru", "en", "kk", "zh-Hans", "tr", "hi", "fr", "ar"]

    private func defaultCity(for countryCode: String) -> String {
        switch countryCode.uppercased() {
        case "FR": return "Paris"
        case "US": return "New York"
        case "GB", "UK": return "London"
        case "TR": return "Istanbul"
        case "AE": return "Dubai"
        default: return "Astana"
        }
    }
}

extension Color {
    static let migraBlue = Color.indigo
    static let canvas = Color(uiColor: .systemGroupedBackground)
    static let card = Color(uiColor: .secondarySystemGroupedBackground)
    static let ink = Color(uiColor: .label)
    static let slate = Color(uiColor: .secondaryLabel)
    static let mint = Color.emerald
    static let migraMint = Color.emerald
    static let amber = Color(red: 0.91, green: 0.57, blue: 0.14)
    static let emerald = Color(red: 0.05, green: 0.60, blue: 0.42)
}

struct PageHeader: View {
    let eyebrow: LocalizedStringKey
    let title: LocalizedStringKey
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(eyebrow).textCase(.uppercase).font(.system(size: 11, weight: .bold, design: .rounded)).tracking(1.2).foregroundStyle(Color.migraBlue)
            Text(title).font(.system(size: 29, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct SectionTitle: View {
    let title: LocalizedStringKey
    var action: (() -> Void)? = nil
    var actionTitle: LocalizedStringKey = "Все"
    var body: some View {
        HStack {
            Text(title).font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            Spacer()
            if let action { Button(actionTitle, action: action).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.migraBlue) }
        }
    }
}

/// Looks up a Russian source string in the language chosen inside the app (not the device language).
func appLocalized(_ key: String) -> String {
    let language = UserDefaults.standard.string(forKey: "migrahelp.language") ?? "ru"
    if let path = Bundle.main.path(forResource: language, ofType: "lproj"),
       let bundle = Bundle(path: path) {
        let value = bundle.localizedString(forKey: key, value: key, table: "Localizable")
        if value != key { return value }
    }
    // Incomplete legacy translations should fall back to the bundled English
    // string instead of showing the Russian source text.
    if let path = Bundle.main.path(forResource: "en", ofType: "lproj"),
       let bundle = Bundle(path: path) {
        return bundle.localizedString(forKey: key, value: key, table: "Localizable")
    }
    return key
}
