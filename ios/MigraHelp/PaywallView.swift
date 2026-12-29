import StoreKit
import SwiftUI

/// Premium subscription screen with the disclosures App Review expects (Guideline 3.1.2).
struct PaywallView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    @ObservedObject private var backend = SupabaseService.shared
    @State private var showAuth = false
    @State private var showPrivacy = false

    private var product: Product? { subscriptions.products.first }
    private let accent = Color(red: 0.96, green: 0.68, blue: 0.18)

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header
                    benefits
                    freeTier
                    PremiumTrialSection(onSignIn: { showAuth = true })
                    purchaseSection
                    disclosures
                }
                .padding(20).readableContent()
            }
            .background(Color.canvas.ignoresSafeArea())
            .navigationTitle("Premium").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .sheet(isPresented: $showAuth) { AuthView(initialMode: .signUp) }
            .sheet(isPresented: $showPrivacy) { PrivacyTermsView() }
            .task {
                await subscriptions.loadProducts()
                await subscriptions.refreshEntitlements(accountID: backend.session?.userID)
            }
            .onChange(of: backend.session?.userID) { userID in
                Task { await subscriptions.refreshEntitlements(accountID: userID) }
            }
            // Purchase, pending and restore results were only shown on the Profile tab, so the paywall looked unresponsive.
            .alert("Подписка MigraHelp", isPresented: Binding(get: { subscriptions.errorMessage != nil }, set: { if !$0 { subscriptions.errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { subscriptions.errorMessage = nil }
            } message: { Text(LocalizedStringKey(subscriptions.errorMessage ?? "")) }
            // Close only after a paid purchase: a free trial / referral week keeps the App Store subscription on offer.
            .onChange(of: subscriptions.hasPaidPremium) { paid in if paid { dismiss() } }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image(systemName: "crown.fill").font(.system(size: 28, weight: .bold)).foregroundStyle(.white)
                .frame(width: 58, height: 58).background(.white.opacity(0.2), in: RoundedRectangle(cornerRadius: 17, style: .continuous))
            Text("MigraHelp Premium").font(.system(size: 28, weight: .bold, design: .rounded)).foregroundStyle(.white)
            Text("Сроки под контролем, документы проверены, ИИ-помощник без лимита.")
                .font(.system(size: 14)).foregroundStyle(.white.opacity(0.92)).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(22)
        .background(LinearGradient(colors: [Color(red: 0.36, green: 0.27, blue: 0.86), Color(red: 0.93, green: 0.55, blue: 0.20)],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 26, style: .continuous))
    }

    private var benefits: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(PremiumFeature.allCases) { feature in
                HStack(alignment: .top, spacing: 12) {
                    Image(systemName: feature.symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(accent)
                        .frame(width: 36, height: 36).background(accent.opacity(0.14), in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(feature.title).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                        Text(feature.detail).font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private var freeTier: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label("Бесплатно навсегда", systemImage: "heart.fill").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.emerald)
            Text("Инструкции и гиды, личный маршрут, SOS-режим, карта, калькуляторы, разговорник и 5 вопросов MigraAI в месяц. Экстренная помощь никогда не будет платной.")
                .font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.emerald.opacity(0.08), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    @ViewBuilder private var purchaseSection: some View {
        VStack(spacing: 10) {
            if let product {
                Button { buy(product) } label: {
                    VStack(spacing: 2) {
                        if subscriptions.isPurchasing { ProgressView().tint(.white) }
                        else {
                            Text("Оформить Premium").font(.system(size: 17, weight: .bold))
                            Text("\(product.displayPrice) в месяц").font(.system(size: 13, weight: .medium)).opacity(0.9)
                        }
                    }
                    .foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 58)
                    .background(Color.indigo, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .disabled(subscriptions.isPurchasing)
                if backend.session == nil {
                    Text("Чтобы подписка была привязана к вашим данным, сначала войдите или создайте аккаунт.")
                        .font(.system(size: 11)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                }
            } else if subscriptions.isLoading {
                ProgressView().frame(maxWidth: .infinity).padding()
            } else {
                Text("Premium сейчас недоступен. Попробуйте позже.").font(.system(size: 13)).foregroundStyle(Color.slate)
            }
            HStack(spacing: 18) {
                Button("Восстановить покупки") { Task { await subscriptions.restore(accountID: backend.session?.userID) } }
                Button("Управлять подпиской") { if let url = URL(string: "https://apps.apple.com/account/subscriptions") { openURL(url) } }
            }
            .font(.system(size: 12, weight: .semibold))
        }
    }

    private var disclosures: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Подписка продлевается автоматически каждый месяц, если не отменить её минимум за 24 часа до конца периода. Оплата списывается с Apple ID при подтверждении покупки. Управлять подпиской и отменить её можно в настройках Apple ID.")
                .font(.system(size: 10)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 14) {
                Link("Условия использования (EULA)", destination: AppLinks.termsURL)
                if let privacyURL = AppLinks.privacyURL { Link("Конфиденциальность", destination: privacyURL) }
                else { Button("Конфиденциальность") { showPrivacy = true } }
            }
            .font(.system(size: 11, weight: .semibold))
        }
    }

    private func buy(_ product: Product) {
        guard let accountID = backend.session?.userID else { showAuth = true; return }
        Task { await subscriptions.purchase(product, accountID: accountID) }
    }
}
