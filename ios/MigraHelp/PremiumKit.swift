import StoreKit
import SwiftUI

/// Free: guides, personal roadmap, SOS, map, calculators, 5 MigraAI questions a month.
/// Premium: deadline reminders, photo document check, unlimited MigraAI, employer check, letter templates.
enum PremiumFeature: String, CaseIterable, Identifiable {
    case reminders, photoCheck, unlimitedAI, employerCheck, templates
    var id: String { rawValue }

    var title: LocalizedStringKey {
        switch self {
        case .reminders: return "Напоминания о сроках документов"
        case .photoCheck: return "Проверка документов по фото"
        case .unlimitedAI: return "Безлимитный ИИ-помощник"
        case .employerCheck: return "Проверка работодателя по БИН"
        case .templates: return "Шаблоны заявлений"
        }
    }

    var detail: LocalizedStringKey {
        switch self {
        case .reminders: return "Уведомим заранее, когда истекает паспорт, виза или регистрация"
        case .photoCheck: return "Сфотографируйте паспорт — приложение найдёт сроки прямо на устройстве"
        case .unlimitedAI: return "Вопросы MigraAI без месячного лимита при обычном использовании"
        case .employerCheck: return "Проверка БИН и официальные реестры перед подписанием договора"
        case .templates: return "Черновики заявлений и PDF-формы за минуту"
        }
    }

    var symbol: String {
        switch self {
        case .reminders: return "bell.badge.fill"
        case .photoCheck: return "doc.viewfinder.fill"
        case .unlimitedAI: return "sparkles"
        case .employerCheck: return "checkmark.shield.fill"
        case .templates: return "doc.text.fill"
        }
    }
}

/// Premium gating is active only when Premium can actually be bought (App Store product loaded and
/// server verification configured). Until then every feature stays open, so there is never a paywall
/// that cannot be completed.
@MainActor
final class PremiumAccess: ObservableObject {
    static let shared = PremiumAccess()

    /// Premium access: paid subscription or free trial / referral week. Use it to unlock features.
    var isPremium: Bool { SubscriptionStore.shared.activePlan == "premium" }
    /// Paid subscription only. Use it to decide whether to still offer the App Store purchase.
    var isPaidPremium: Bool { SubscriptionStore.shared.hasPaidPremium }
    var canPurchase: Bool { !SubscriptionStore.shared.products.isEmpty && AppConfig.shared.features.appStorePurchases }
    var product: Product? { SubscriptionStore.shared.products.first }

    func isLocked(_ feature: PremiumFeature) -> Bool { canPurchase && !isPremium }

    func refresh() async {
        await SubscriptionStore.shared.loadProducts()
        await SubscriptionStore.shared.refreshEntitlements(accountID: SupabaseService.shared.session?.userID)
        objectWillChange.send()
    }
}

/// Shown in place of a Premium feature for free users.
struct PremiumLockedCard: View {
    let feature: PremiumFeature
    @State private var showPaywall = false

    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: feature.symbol).font(.system(size: 26, weight: .semibold)).foregroundStyle(Color.indigo)
                .frame(width: 58, height: 58).background(Color.indigo.opacity(0.12), in: RoundedRectangle(cornerRadius: 17, style: .continuous))
            Text(feature.title).font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(Color.ink).multilineTextAlignment(.center)
            Text(feature.detail).font(.system(size: 13)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
            Button { showPaywall = true } label: {
                Label("Открыть в Premium", systemImage: "crown.fill").font(.system(size: 15, weight: .bold))
                    .frame(maxWidth: .infinity).frame(height: 50).foregroundStyle(.white)
                    .background(Color.indigo, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
        .padding(20).frame(maxWidth: .infinity)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        .sheet(isPresented: $showPaywall) { PaywallView() }
    }
}

/// Home-screen offer to upgrade. Shown only when Premium can be bought and the user does not have it.
struct PremiumBanner: View {
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    @ObservedObject private var config = AppConfig.shared
    @State private var showPaywall = false

    var body: some View {
        if PremiumAccess.shared.canPurchase && !PremiumAccess.shared.isPremium {
            Button { showPaywall = true } label: {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        Label("MigraHelp Premium", systemImage: "crown.fill").font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(.white)
                        Spacer()
                        if let price = PremiumAccess.shared.product?.displayPrice {
                            Text(price).font(.system(size: 12, weight: .bold)).foregroundStyle(.white)
                                .padding(.horizontal, 9).padding(.vertical, 4).background(.white.opacity(0.22), in: Capsule())
                        }
                    }
                    ForEach([PremiumFeature.unlimitedAI, .photoCheck, .reminders, .employerCheck]) { feature in
                        Label { Text(feature.title).font(.system(size: 13, weight: .medium)).foregroundStyle(.white) }
                            icon: { Image(systemName: "checkmark.circle.fill").foregroundStyle(.white.opacity(0.9)) }
                    }
                    Text("Подробнее  →")
                        .font(.system(size: 13, weight: .bold)).foregroundStyle(.white)
                }
                .padding(18).frame(maxWidth: .infinity, alignment: .leading)
                .background(LinearGradient(colors: [Color(red: 0.36, green: 0.27, blue: 0.86), Color(red: 0.93, green: 0.55, blue: 0.20)],
                                           startPoint: .topLeading, endPoint: .bottomTrailing),
                            in: RoundedRectangle(cornerRadius: 24, style: .continuous))
            }
            .buttonStyle(PressableStyle())
            .sheet(isPresented: $showPaywall) { PaywallView() }
        }
    }
}

/// Date in the app's interface language ("14 дек. 2026 г.").
func premiumDateText(_ date: Date) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: UserDefaults.standard.string(forKey: "migrahelp.language") ?? "ru")
    formatter.dateStyle = .medium
    formatter.timeStyle = .none
    return formatter.string(from: date)
}

/// Free 7-day trial offer (or the active free Premium period). Never replaces the App Store purchase:
/// the paywall keeps offering the subscription below it.
struct PremiumTrialSection: View {
    /// The free 7-day trial is switched off (the server refuses it too).
    static let trialOfferEnabled = false
    var onSignIn: () -> Void
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    @ObservedObject private var backend = SupabaseService.shared

    var body: some View {
        if !subscriptions.hasPaidPremium {
            if let until = subscriptions.freePremiumUntil {
                Label {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(String(format: appLocalized(subscriptions.freePremiumKind == "referral" ? "Premium по приглашению до %@" : "Пробный период до %@"), premiumDateText(until)))
                            .font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                        Text("Все функции Premium открыты. Чтобы сохранить доступ после этой даты, оформите подписку.")
                            .font(.system(size: 11)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                    }
                } icon: { Image(systemName: "gift.fill").foregroundStyle(Color.emerald) }
                .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.emerald.opacity(0.1), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            } else if Self.trialOfferEnabled && (backend.session == nil || subscriptions.trialEligible == true) {
                Button {
                    if backend.session == nil { onSignIn() }
                    else { Task { await subscriptions.startTrial(accountID: backend.session?.userID); await PremiumAccess.shared.refresh() } }
                } label: {
                    VStack(spacing: 2) {
                        if subscriptions.isStartingTrial { ProgressView() }
                        else {
                            Label("Попробовать 7 дней бесплатно", systemImage: "gift.fill").font(.system(size: 16, weight: .bold))
                            Text(LocalizedStringKey(backend.session == nil ? "Войдите или создайте аккаунт — без карты и автопродления" : "Без карты и автопродления"))
                                .font(.system(size: 11, weight: .medium)).opacity(0.85)
                        }
                    }
                    .foregroundStyle(Color.emerald).frame(maxWidth: .infinity).frame(minHeight: 54).padding(.vertical, 4)
                    .background(Color.emerald.opacity(0.12), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.emerald.opacity(0.4), lineWidth: 1))
                }
                .buttonStyle(.plain)
                .disabled(subscriptions.isStartingTrial)
            }
        }
    }
}

/// Invite links (`https://www.migrahelp.org/r/CODE`, `migrahelp://r/CODE`): the code is kept until the user is
/// signed in and then redeemed once.
@MainActor
final class ReferralInbox: ObservableObject {
    static let shared = ReferralInbox()
    static let linkBase = "https://www.migrahelp.org/r/"
    private let storageKey = "migrahelp.referral.pendingCode"
    @Published var message: String?

    var pendingCode: String? {
        get { UserDefaults.standard.string(forKey: storageKey) }
        set { UserDefaults.standard.set(newValue, forKey: storageKey) }
    }

    static func normalized(_ raw: String) -> String? {
        let code = raw.uppercased().filter { $0.isLetter || $0.isNumber }
        guard (4...16).contains(code.count), code.allSatisfy({ $0.isASCII }) else { return nil }
        return code
    }

    static func code(from url: URL) -> String? {
        let parts = url.pathComponents.filter { $0 != "/" }
        if url.scheme == "migrahelp" {
            guard url.host == "r", let first = parts.first else { return nil }
            return normalized(first)
        }
        guard let host = url.host?.lowercased(), host == "migrahelp.org" || host.hasSuffix(".migrahelp.org"),
              let index = parts.firstIndex(of: "r"), parts.indices.contains(index + 1) else { return nil }
        return normalized(parts[index + 1])
    }

    /// Returns true when the URL was an invite link.
    func handle(_ url: URL) -> Bool {
        guard let code = Self.code(from: url) else { return false }
        pendingCode = code
        if SupabaseService.shared.session != nil {
            Task { await redeemPendingIfPossible() }
        } else {
            message = String(format: appLocalized("Код приглашения %@ сохранён. Войдите или создайте аккаунт — неделя Premium начислится автоматически."), code)
        }
        return true
    }

    func redeemPendingIfPossible() async {
        guard let code = pendingCode, SupabaseService.shared.session != nil else { return }
        do {
            let until = try await SupabaseService.shared.redeemReferral(code: code)
            pendingCode = nil
            message = until.map { String(format: appLocalized("Код приглашения применён: Premium до %@"), premiumDateText($0)) }
                ?? appLocalized("Код приглашения применён.")
            await PremiumAccess.shared.refresh()
        } catch BackendError.server(let reason) {
            // A definitive answer from the server (used code, old account…): do not retry on every launch.
            pendingCode = nil
            message = appLocalized(reason)
        } catch {
            // Network problem: keep the code and try again on the next sign-in / launch.
        }
    }
}
