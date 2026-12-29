import Foundation
import StoreKit

@MainActor
final class SubscriptionStore: ObservableObject {
    static let shared = SubscriptionStore()
    static let productIDs = ["com.migrahelp.ios.pro.monthly", "com.migrahelp.ios.vip.monthly"]

    @Published private(set) var products: [Product] = []
    @Published private(set) var activePlan = "free"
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
        guard let accountID else { activePlan = "free"; return }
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
                await transaction.finish()
            } catch {
                errorMessage = "Подписка куплена, но сервер пока не подтвердил доступ. Откройте профиль позже."
            }
        }
    }
}
