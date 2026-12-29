import Foundation
import StoreKit

@MainActor
final class SubscriptionStore: ObservableObject {
    static let shared = SubscriptionStore()
    static let productIDs = ["com.migrahelp.ios.premium.monthly"]

    @Published private(set) var products: [Product] = []
    /// "premium" whenever the account has Premium access: paid (App Store / web) or free (trial / referral).
    @Published private(set) var activePlan = "free"
    /// True only for a paid subscription. Free trial / referral Premium never hides the App Store purchase.
    @Published private(set) var hasPaidPremium = false
    /// End of free Premium (trial or referral) when the account has no paid subscription.
    @Published private(set) var freePremiumUntil: Date?
    /// "trial" or "referral" — which kind of free Premium is active.
    @Published private(set) var freePremiumKind: String?
    /// nil = unknown (signed out or not loaded yet).
    @Published private(set) var trialEligible: Bool?
    @Published private(set) var isStartingTrial = false
    @Published private(set) var isLoading = false
    @Published private(set) var isPurchasing = false
    @Published var errorMessage: String?

    private var updatesTask: Task<Void, Never>?

    private init() {
        updatesTask = Task { await observeTransactions() }
    }

    deinit { updatesTask?.cancel() }

    func loadProducts() async {
        guard products.isEmpty else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            products = try await Product.products(for: Self.productIDs).sorted {
                (Self.productIDs.firstIndex(of: $0.id) ?? 0) < (Self.productIDs.firstIndex(of: $1.id) ?? 0)
            }
        } catch {
            errorMessage = "Не удалось загрузить тарифы из App Store. Попробуйте позже."
        }
    }

    func refreshEntitlements(accountID: UUID?) async {
        guard let accountID else {
            activePlan = "free"; hasPaidPremium = false; freePremiumUntil = nil; freePremiumKind = nil; trialEligible = nil
            return
        }
        activePlan = "free"
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  Self.productIDs.contains(transaction.productID),
                  transaction.appAccountToken == accountID else { continue }
            do {
                activePlan = try await SupabaseService.shared.verifyApplePurchase(
                    signedTransaction: result.jwsRepresentation
                )
            } catch {
                errorMessage = "Не удалось проверить подписку. Проверьте интернет и повторите попытку."
            }
        }
        var paid = activePlan == "premium"
        // Premium bought on the web (or already verified on the server) lives in `subscriptions` only;
        // without this check paying users saw Premium as their plan in the profile but every feature stayed locked.
        if let entitlements = try? await SupabaseService.shared.fetchPremiumEntitlements() {
            if entitlements.contains(where: { !$0.isFree }) { paid = true }
            if !entitlements.isEmpty { activePlan = "premium" }
            let free = entitlements.filter(\.isFree).sorted { ($0.periodEnd ?? .distantPast) > ($1.periodEnd ?? .distantPast) }
            freePremiumUntil = paid ? nil : free.first?.periodEnd
            freePremiumKind = paid ? nil : free.first?.provider
        } else if activePlan != "premium", let serverPlan = try? await SupabaseService.shared.fetchActivePlan(), serverPlan == "premium" {
            activePlan = serverPlan
        }
        hasPaidPremium = paid
        trialEligible = (try? await SupabaseService.shared.fetchTrialStatus())?.eligible
    }

    /// Starts the one-time free 7-day trial (no card, no App Store purchase) and refreshes the plan.
    @discardableResult
    func startTrial(accountID: UUID?) async -> Bool {
        guard accountID != nil else {
            errorMessage = "Войдите в аккаунт, чтобы продолжить."
            return false
        }
        isStartingTrial = true
        defer { isStartingTrial = false }
        do {
            _ = try await SupabaseService.shared.startPremiumTrial()
            await refreshEntitlements(accountID: accountID)
            return true
        } catch {
            errorMessage = error.localizedDescription
            trialEligible = (try? await SupabaseService.shared.fetchTrialStatus())?.eligible
            return false
        }
    }

    func purchase(_ product: Product, accountID: UUID?) async {
        guard let accountID else {
            errorMessage = "Войдите в аккаунт, чтобы оформить подписку."
            return
        }
        guard Self.productIDs.contains(product.id) else {
            errorMessage = "Этот тариф сейчас недоступен."
            return
        }
        isPurchasing = true
        defer { isPurchasing = false }
        do {
            let result = try await product.purchase(options: [.appAccountToken(accountID)])
            switch result {
            case .success(let verification):
                guard case .verified(let transaction) = verification else {
                    errorMessage = "App Store не подтвердил покупку. Обратитесь в поддержку Apple."
                    return
                }
                activePlan = try await SupabaseService.shared.verifyApplePurchase(
                    signedTransaction: verification.jwsRepresentation
                )
                hasPaidPremium = true
                freePremiumUntil = nil
                freePremiumKind = nil
                await transaction.finish()
            case .pending:
                errorMessage = "Покупка ожидает подтверждения. Доступ включится после одобрения."
            case .userCancelled:
                break
            @unknown default:
                errorMessage = "Неизвестный результат покупки. Попробуйте ещё раз."
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func restore(accountID: UUID?) async {
        guard accountID != nil else {
            errorMessage = "Войдите в аккаунт MigraHelp, к которому привязана подписка."
            return
        }
        do {
            try await AppStore.sync()
            await refreshEntitlements(accountID: accountID)
            // Restore must always give feedback (App Review); before, nothing happened when there was nothing to restore.
            if !hasPaidPremium && errorMessage == nil {
                errorMessage = "Активная подписка Premium для этого аккаунта не найдена."
            }
        } catch {
            errorMessage = "Не удалось восстановить покупки. Попробуйте позже."
        }
    }

    private func observeTransactions() async {
        for await result in Transaction.updates {
            guard case .verified(let transaction) = result,
                  Self.productIDs.contains(transaction.productID) else { continue }
            do {
                activePlan = try await SupabaseService.shared.verifyApplePurchase(
                    signedTransaction: result.jwsRepresentation
                )
                hasPaidPremium = true
                await transaction.finish()
            } catch {
                errorMessage = "Подписка куплена, но сервер пока не подтвердил доступ. Откройте профиль позже."
            }
        }
    }
}
