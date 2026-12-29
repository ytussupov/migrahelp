import Foundation

/// Server-reported configuration: which AI provider receives chat data and which features are available.
/// Features that are not configured on the server are hidden so the app never shows something that cannot work.
@MainActor
final class AppConfig: ObservableObject {
    static let shared = AppConfig()

    struct AIProvider: Codable, Equatable {
        let id: String
        let name: String
        let company: String
    }

    struct Features: Codable, Equatable {
        var chat = false
        var letterDrafts = false
        var documentOCR = false
        var contractAnalysis = false
        var telegramLogin = false
        var appStorePurchases = false
        var places2GIS = false
        /// Phone sign-in with a one-time code (SMS / Telegram). Off unless the server enables it.
        var phoneLogin = false

        enum CodingKeys: String, CodingKey {
            case chat, letterDrafts = "letter_drafts", documentOCR = "document_ocr"
            case contractAnalysis = "contract_analysis", telegramLogin = "telegram_login"
            case appStorePurchases = "app_store_purchases", places2GIS = "places_2gis"
            case phoneLogin = "phone_login"
        }

        init() {}
        init(from decoder: Decoder) throws {
            let values = try decoder.container(keyedBy: CodingKeys.self)
            chat = try values.decodeIfPresent(Bool.self, forKey: .chat) ?? false
            letterDrafts = try values.decodeIfPresent(Bool.self, forKey: .letterDrafts) ?? false
            documentOCR = try values.decodeIfPresent(Bool.self, forKey: .documentOCR) ?? false
            contractAnalysis = try values.decodeIfPresent(Bool.self, forKey: .contractAnalysis) ?? false
            telegramLogin = try values.decodeIfPresent(Bool.self, forKey: .telegramLogin) ?? false
            appStorePurchases = try values.decodeIfPresent(Bool.self, forKey: .appStorePurchases) ?? false
            places2GIS = try values.decodeIfPresent(Bool.self, forKey: .places2GIS) ?? false
            phoneLogin = try values.decodeIfPresent(Bool.self, forKey: .phoneLogin) ?? false
        }
    }

    private struct Payload: Codable {
        let ai: AIProvider?
        let features: Features
    }

    private struct AuthSettings: Decodable {
        struct External: Decodable { let google: Bool? }
        let external: External
    }

    @Published private(set) var aiProvider: AIProvider?
    @Published private(set) var features = Features()
    @Published private(set) var googleLoginEnabled = false
    @Published private(set) var isLoaded = false

    private let cacheKey = "migrahelp.app-config.v1"

    private init() {
        if let data = UserDefaults.standard.data(forKey: cacheKey),
           let cached = try? JSONDecoder().decode(Payload.self, from: data) {
            aiProvider = cached.ai
            features = cached.features
        }
    }

    /// Text naming the company that receives chat data, e.g. "Groq (Groq, Inc.)".
    var aiProviderLabel: String {
        guard let aiProvider else { return appLocalized("AI-провайдер") } // interpolated into Text, so not looked up there
        return aiProvider.name == aiProvider.company ? aiProvider.name : "\(aiProvider.name) (\(aiProvider.company))"
    }

    func refresh() async {
        let backend = SupabaseService.shared
        guard backend.isConfigured else { return }
        if let data = try? await backend.publicRequest(path: "functions/v1/app-config"),
           let payload = try? JSONDecoder().decode(Payload.self, from: data) {
            aiProvider = payload.ai
            features = payload.features
            UserDefaults.standard.set(data, forKey: cacheKey)
        }
        if let data = try? await backend.publicRequest(path: "auth/v1/settings"),
           let settings = try? JSONDecoder().decode(AuthSettings.self, from: data) {
            googleLoginEnabled = settings.external.google ?? false
        }
        isLoaded = true
    }
}
