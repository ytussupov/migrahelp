import SwiftUI

enum AppTab: CaseIterable {
    case dashboard, map, vault, assistant, profile

    var label: LocalizedStringKey {
        switch self {
        case .dashboard: return "Главная"
        case .map: return "Карта"
        case .vault: return "Документы"
        case .assistant: return "MigraAI"
        case .profile: return "Профиль"
        }
    }

    var icon: String {
        switch self {
        case .dashboard: return "square.grid.2x2.fill"
        case .map: return "map.fill"
        case .vault: return "folder.fill"
        case .assistant: return "sparkles"
        case .profile: return "person.crop.circle"
        }
    }
}

struct ContentView: View {
    @StateObject private var store = MigraStore()
    @State private var selectedTab: AppTab = .dashboard
    @AppStorage("migrahelp.language") private var selectedLanguage = "ru"

    var body: some View {
        TabView(selection: $selectedTab) {
            DashboardView(store: store, openMap: { selectedTab = .map }, openChat: { selectedTab = .assistant })
                .tabItem { Label(AppTab.dashboard.label, systemImage: AppTab.dashboard.icon) }.tag(AppTab.dashboard)
            MapExploreView(store: store).tabItem { Label(AppTab.map.label, systemImage: AppTab.map.icon) }.tag(AppTab.map)
            DocumentVaultView(store: store).tabItem { Label(AppTab.vault.label, systemImage: AppTab.vault.icon) }.tag(AppTab.vault)
            ChatView(openProfile: { selectedTab = .profile }).tabItem { Label(AppTab.assistant.label, systemImage: AppTab.assistant.icon) }.tag(AppTab.assistant)
            ProfileView().tabItem { Label(AppTab.profile.label, systemImage: AppTab.profile.icon) }.tag(AppTab.profile)
        }
        .tint(.migraBlue)
        .environment(\.locale, Locale(identifier: selectedLanguage))
        .onOpenURL { url in
            Task {
                do { try await SupabaseService.shared.handleAuthCallback(url) }
                catch { SupabaseService.shared.authNotice = error.localizedDescription }
            }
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
