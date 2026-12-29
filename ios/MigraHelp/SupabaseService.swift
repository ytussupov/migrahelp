import Foundation
import Security
import SwiftUI
import CryptoKit

struct BackendProfile: Codable {
    var id: UUID
    var displayName: String?
    var originCountry: String?
    var destinationCountry: String?
    var city: String?
    var migrationStatus: String?
    var preferredLanguage: String

    enum CodingKeys: String, CodingKey {
        case id
        case displayName = "display_name"
        case originCountry = "origin_country"
        case destinationCountry = "destination_country"
        case city
        case migrationStatus = "migration_status"
        case preferredLanguage = "preferred_language"
    }

    init(id: UUID, displayName: String?, originCountry: String?, destinationCountry: String?, city: String?, migrationStatus: String?, preferredLanguage: String) {
        self.id = id
        self.displayName = displayName
        self.originCountry = originCountry
        self.destinationCountry = destinationCountry
        self.city = city
        self.migrationStatus = migrationStatus
        self.preferredLanguage = preferredLanguage
    }

    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        id = try values.decode(UUID.self, forKey: .id)
        displayName = try values.decodeIfPresent(String.self, forKey: .displayName)
        originCountry = try values.decodeIfPresent(String.self, forKey: .originCountry)
        destinationCountry = try values.decodeIfPresent(String.self, forKey: .destinationCountry)
        city = try values.decodeIfPresent(String.self, forKey: .city)
        migrationStatus = try values.decodeIfPresent(String.self, forKey: .migrationStatus)
        // Older Supabase projects may not have received the language migration yet.
        preferredLanguage = try values.decodeIfPresent(String.self, forKey: .preferredLanguage) ?? "ru"
    }
}

struct PlaceRecord: Decodable {
    let id: UUID
    let category: String
    let name: String
    let description: String?
    let address: String?
    let city: String
    let rating: Double?
    let latitude: Double
    let longitude: Double
    let registrationAvailable: Bool?

    enum CodingKeys: String, CodingKey {
        case id, category, name, description, address, city, rating, latitude, longitude
        case registrationAvailable = "registration_available"
    }

    var model: MigraPlace {
        let placeCategory: PlaceCategory
        switch category {
        case "housing", "hotel": placeCategory = .housing
        case "bank": placeCategory = .bank
        case "healthcare": placeCategory = .health
        case "connectivity": placeCategory = .connection
        case "embassy": placeCategory = .embassy
        default: placeCategory = .service
        }
        let icon: String
        switch placeCategory {
        case .housing: icon = "bed.double.fill"
        case .bank: icon = "building.columns.fill"
        case .health: icon = "cross.case.fill"
        case .connection: icon = "simcard.fill"
        case .embassy: icon = "building.columns.fill"
        default: icon = "building.2.fill"
        }
        return MigraPlace(id: id.uuidString, name: name, category: placeCategory,
                          detail: description ?? placeCategory.rawValue, address: address ?? city,
                          rating: String(format: "%.1f", rating ?? 0), symbol: icon,
                          latitude: latitude, longitude: longitude,
                          registrationAvailable: registrationAvailable ?? false, source: .twoGIS)
    }
}

private struct TwoGISPlaceResponse: Decodable {
    let places: [TwoGISPlace]
}

private struct TwoGISPlace: Decodable {
    let id: String
    let name: String
    let address: String
    let category: String
    let latitude: Double
    let longitude: Double

    var model: MigraPlace {
        let placeCategory: PlaceCategory
        let icon: String
        switch category {
        case "bank": placeCategory = .bank; icon = "building.columns.fill"
        case "government": placeCategory = .service; icon = "building.2.fill"
        case "health": placeCategory = .health; icon = "cross.case.fill"
        case "housing": placeCategory = .housing; icon = "bed.double.fill"
        case "embassy": placeCategory = .embassy; icon = "building.columns.fill"
        case "connectivity": placeCategory = .connection; icon = "simcard.fill"
        case "legal": placeCategory = .legal; icon = "signature"
        case "education": placeCategory = .education; icon = "book.closed.fill"
        default: placeCategory = .service; icon = "mappin.and.ellipse"
        }
        return MigraPlace(id: id, name: name, category: placeCategory, detail: "Каталог 2ГИС",
                          address: address.isEmpty ? appLocalized("Алматы") : address, rating: "—", symbol: icon,
                          latitude: latitude, longitude: longitude, source: .twoGIS)
    }
}

struct BackendDocument: Decodable {
    let id: UUID
    let ownerID: UUID
    let storagePath: String
    let documentType: String
    let displayName: String
    let expiresAt: String?
    let createdAt: Date

    enum CodingKeys: String, CodingKey {
        case id, displayName = "display_name", storagePath = "storage_path"
        case ownerID = "owner_id", documentType = "document_type", expiresAt = "expires_at", createdAt = "created_at"
    }

    var model: VaultDocument {
        // `expires_at` is a calendar date: read it as local midnight so the shown day never shifts by time zone.
        let dayFormatter = DateFormatter()
        dayFormatter.calendar = Calendar(identifier: .gregorian)
        dayFormatter.locale = Locale(identifier: "en_US_POSIX")
        dayFormatter.dateFormat = "yyyy-MM-dd"
        let expiryDate = expiresAt.flatMap { dayFormatter.date(from: String($0.prefix(10))) }
        return VaultDocument(id: id, name: displayName, kind: documentType,
                             dateAdded: createdAt, expiry: expiryDate,
                             symbol: documentType == "Паспорт" ? "person.text.rectangle" : "doc.text.fill",
                             storagePath: storagePath)
    }
}

private struct RemoteProcedure: Decodable {
    let id: UUID
    let templateID: UUID
    enum CodingKeys: String, CodingKey { case id, templateID = "template_id" }
}

private struct RemoteUserStep: Decodable {
    let id: UUID
    let templateStepID: UUID
    let status: String
    enum CodingKeys: String, CodingKey { case id, status, templateStepID = "template_step_id" }
}

private struct RemoteTemplateStep: Decodable {
    let id: UUID
    let position: Int
    let title: String
    let instructions: String?
    let requiredDocuments: [String]
    let sourceURLs: [String]
    enum CodingKeys: String, CodingKey { case id, position, title, instructions, requiredDocuments = "required_documents", sourceURLs = "source_urls" }
}

struct ConversationSummary: Decodable, Identifiable {
    let id: UUID
    let title: String
    let updatedAt: Date
    enum CodingKeys: String, CodingKey { case id, title, updatedAt = "updated_at" }
}

struct ContractCitation: Decodable, Identifiable {
    let id: String
    let title: String
    let url: String
    let effectiveFrom: String?
    let effectiveTo: String?
    enum CodingKeys: String, CodingKey { case id, title, url, effectiveFrom = "effective_from", effectiveTo = "effective_to" }
}

struct ContractFinding: Decodable, Identifiable {
    let category: String
    let severity: String
    let title: String
    let quote: String?
    let page: Int?
    let explanation: String
    let recommendation: String
    let sourceIDs: [String]
    var id: String { "\(category)-\(title)" }
    enum CodingKeys: String, CodingKey { case category, severity, title, quote, page, explanation, recommendation, sourceIDs = "source_ids" }
}

struct ContractAnalysisReport: Decodable, Identifiable {
    let id: UUID
    let analyzedAt: Date
    let jurisdiction: String?
    let contractType: String?
    let executiveSummary: String
    let overallRisk: String
    let findings: [ContractFinding]
    let citations: [ContractCitation]
    let limitations: [String]
    let seekProfessionalReview: Bool
    enum CodingKeys: String, CodingKey {
        case id, analyzedAt = "analyzed_at", jurisdiction, contractType = "contract_type"
        case executiveSummary = "executive_summary", overallRisk = "overall_risk"
        case findings, citations, limitations, seekProfessionalReview = "seek_professional_review"
    }
}

private struct ContractAnalysisPayload: Decodable {
    let id: UUID
    let analyzedAt: Date
    let report: ContractAnalysisBody
    enum CodingKeys: String, CodingKey { case id, analyzedAt = "analyzed_at", report }
}

private struct ContractAnalysisBody: Decodable {
    let jurisdiction: String?
    let contractType: String?
    let executiveSummary: String
    let overallRisk: String
    let findings: [ContractFinding]
    let citations: [ContractCitation]
    let limitations: [String]
    let seekProfessionalReview: Bool
    enum CodingKeys: String, CodingKey {
        case jurisdiction, contractType = "contract_type", executiveSummary = "executive_summary", overallRisk = "overall_risk", findings, citations
        case limitations, seekProfessionalReview = "seek_professional_review"
    }
    func report(id: UUID, analyzedAt: Date) -> ContractAnalysisReport {
        ContractAnalysisReport(id: id, analyzedAt: analyzedAt, jurisdiction: jurisdiction, contractType: contractType,
                               executiveSummary: executiveSummary, overallRisk: overallRisk,
                               findings: findings, citations: citations, limitations: limitations, seekProfessionalReview: seekProfessionalReview)
    }
}

struct PlanUsageSummary {
    let planID: String
    let requestsUsed: Int
    let monthlyLimit: Int
}

struct FamilyMember: Decodable, Identifiable {
    let id: UUID
    let displayName: String
    let relationship: String
    let birthYear: Int?
    enum CodingKeys: String, CodingKey { case id, displayName = "display_name", relationship, birthYear = "birth_year" }
}

struct FamilyProcedureItem: Decodable, Identifiable {
    let id: UUID
    let memberID: UUID
    let category: String
    let title: String
    var status: String
    enum CodingKeys: String, CodingKey { case id, memberID = "member_id", category, title, status }
}

private struct FamilyGroup: Decodable { let id: UUID }

private struct PlanLimitRecord: Decodable { let monthlyRequestLimit: Int?; enum CodingKeys: String, CodingKey { case monthlyRequestLimit = "monthly_request_limit" } }
private struct MonthlyUsageRecord: Decodable { let requestsUsed: Int; enum CodingKeys: String, CodingKey { case requestsUsed = "requests_used" } }

struct StoredChatMessage: Decodable, Identifiable {
    let id: UUID
    let role: String
    let content: String
    let createdAt: Date
    enum CodingKeys: String, CodingKey { case id, role, content, createdAt = "created_at" }
}

struct SupabaseSession: Codable {
    let accessToken: String
    let refreshToken: String
    let userID: UUID
    let email: String?
    let expiresAt: Date
    /// E.164 phone for accounts created via SMS/Telegram code. Optional so sessions saved by older builds still decode.
    var phone: String? = nil

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case userID = "user_id"
        case email
        case expiresAt = "expires_at"
        case phone
    }

    /// What to show as the account name: email when present (GoTrue returns "" for phone-only users), else the phone.
    var displayIdentifier: String? {
        if let email, !email.trimmingCharacters(in: .whitespaces).isEmpty { return email }
        guard let phone, !phone.isEmpty else { return nil }
        return phone.hasPrefix("+") ? phone : "+" + phone
    }
}

private struct AuthPayload: Decodable {
    struct User: Decodable { let id: UUID; let email: String?; let phone: String? }
    let accessToken: String
    let refreshToken: String
    let expiresIn: TimeInterval
    let user: User
    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token", refreshToken = "refresh_token", expiresIn = "expires_in", user
    }
    var session: SupabaseSession {
        SupabaseSession(accessToken: accessToken, refreshToken: refreshToken, userID: user.id,
                        email: user.email, expiresAt: Date().addingTimeInterval(expiresIn), phone: user.phone)
    }
}

enum BackendError: LocalizedError {
    case notConfigured
    case notSignedIn
    case invalidResponse
    case server(String)

    var errorDescription: String? {
        switch self {
        case .notConfigured: return appLocalized("Добавьте URL и публичный ключ Supabase в Secrets.xcconfig.")
        case .notSignedIn: return appLocalized("Войдите в аккаунт, чтобы продолжить.")
        case .invalidResponse: return appLocalized("Сервер вернул неожиданный ответ.")
        case .server(let message): return appLocalized(message)
        }
    }
}

final class SupabaseService: ObservableObject {
    static let shared = SupabaseService()
    @Published private(set) var session: SupabaseSession?
    @Published private(set) var isConfigured: Bool
    @Published var authNotice: String?
    /// Set when the user opens a password-recovery link; the app then asks for a new password.
    @Published var isPasswordRecovery = false

    private let baseURL: URL?
    private let anonKey: String
    private let keychain = SessionKeychain()
    private var pendingAppleNonce: String?
    private let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let value = try container.decode(String.self)
            let fractional = ISO8601DateFormatter()
            fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let date = fractional.date(from: value) { return date }
            let standard = ISO8601DateFormatter()
            guard let date = standard.date(from: value) else {
                throw DecodingError.dataCorruptedError(in: container, debugDescription: "Invalid ISO-8601 date: \(value)")
            }
            return date
        }
        return decoder
    }()

    private init() {
        let urlString = Bundle.main.object(forInfoDictionaryKey: "SUPABASE_URL") as? String ?? ""
        let key = Bundle.main.object(forInfoDictionaryKey: "SUPABASE_ANON_KEY") as? String ?? ""
        baseURL = URL(string: urlString)
        anonKey = key
        isConfigured = urlString.hasPrefix("https://") && !urlString.contains("YOUR_PROJECT") && !key.contains("YOUR_SUPABASE") && !key.isEmpty
        session = keychain.load()
    }

    func signUp(email: String, password: String) async throws -> Bool {
        let data = try await authRequest(path: "signup", query: "redirect_to=migrahelp%3A%2F%2Fauth-callback", payload: ["email": email, "password": password])
        if let auth = try? decoder.decode(AuthPayload.self, from: data) {
            await save(auth.session)
            return true
        }
        return false // Supabase may require email confirmation before creating a session.
    }

    func signIn(email: String, password: String) async throws {
        let data = try await authRequest(path: "token", query: "grant_type=password", payload: ["email": email, "password": password])
        try await save(decoder.decode(AuthPayload.self, from: data).session)
    }

    /// Sends a password-reset email. The link returns to `migrahelp://auth-callback` with `type=recovery`.
    func resetPassword(email: String) async throws {
        _ = try await authRequest(path: "recover", query: "redirect_to=migrahelp%3A%2F%2Fauth-callback", payload: ["email": email])
    }

    /// Confirms sign-up or password recovery with the code from the email (no deep link needed).
    /// - Parameter type: "signup" or "recovery". A recovery code signs the user in so a new password can be set.
    func verifyEmailCode(email: String, code: String, type: String) async throws {
        let data = try await authRequest(path: "verify", query: nil, payload: ["email": email, "token": code, "type": type])
        try await save(decoder.decode(AuthPayload.self, from: data).session)
        if type == "recovery" { await MainActor.run { isPasswordRecovery = true } }
    }

    // MARK: One-time code sign-in (phone via SMS/Telegram, or email)

    enum OTPChannel { case phone, email }

    /// Sends a one-time code. Creates the account on first use (`create_user: true`).
    /// - Parameter identifier: E.164 phone (`+77011234567`) or email address.
    func sendOTP(_ channel: OTPChannel, to identifier: String) async throws {
        var body: [String: Any] = ["create_user": true]
        switch channel {
        case .phone: body["phone"] = identifier; body["channel"] = "sms"
        case .email: body["email"] = identifier
        }
        _ = try await otpRequest(path: "otp", body: body, channel: channel)
    }

    /// Exchanges the code for a session and stores it the same way as password / Apple sign-in.
    func verifyOTP(_ channel: OTPChannel, identifier: String, code: String) async throws {
        let body: [String: Any]
        switch channel {
        case .phone: body = ["phone": identifier, "token": code, "type": "sms"]
        case .email: body = ["email": identifier, "token": code, "type": "email"]
        }
        let data = try await otpRequest(path: "verify", body: body, channel: channel)
        try await save(decoder.decode(AuthPayload.self, from: data).session)
    }

    private func otpRequest(path: String, body: [String: Any], channel: OTPChannel) async throws -> Data {
        guard isConfigured else { throw BackendError.notConfigured }
        var request = URLRequest(url: try base(path: "auth/v1/\(path)"))
        request.httpMethod = "POST"
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let response = response as? HTTPURLResponse else { throw BackendError.invalidResponse }
        guard (200...299).contains(response.statusCode) else {
            throw BackendError.server(Self.otpMessage(from: data, status: response.statusCode, channel: channel))
        }
        return data
    }

    /// User-facing messages for one-time-code errors; falls back to the generic mapping.
    static func otpMessage(from data: Data, status: Int, channel: OTPChannel) -> String {
        let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        let code = (object?["error_code"] as? String) ?? (object?["code"] as? String) ?? ""
        let message = (object?["error_description"] as? String) ?? (object?["msg"] as? String)
            ?? (object?["message"] as? String) ?? (object?["error"] as? String) ?? ""
        let lower = (code + " " + message).lowercased()
        if status == 429 || lower.contains("rate_limit") || lower.contains("rate limit") || lower.contains("for security purposes") {
            return "Слишком много попыток. Подождите минуту и повторите."
        }
        if lower.contains("otp_expired") || lower.contains("expired") || lower.contains("invalid token")
            || lower.contains("token is invalid") || lower.contains("invalid otp") {
            return "Неверный или устаревший код. Проверьте цифры или запросите новый код."
        }
        if channel == .phone {
            if lower.contains("phone_provider_disabled") || lower.contains("sms_send_failed") || lower.contains("provider")
                || lower.contains("phone signups") || lower.contains("otp_disabled") || lower.contains("hook") || status >= 500 {
                return "Вход по телефону временно недоступен. Войдите через email."
            }
            if lower.contains("validation_failed") || lower.contains("phone") {
                return "Проверьте номер телефона."
            }
        } else if lower.contains("email_provider_disabled") || lower.contains("otp_disabled") || lower.contains("signups not allowed") {
            return "Вход по коду временно недоступен. Войдите с паролем."
        }
        return friendlyMessage(from: data, status: status)
    }

    func resendConfirmation(email: String) async throws {
        _ = try await authRequest(path: "resend", query: "redirect_to=migrahelp%3A%2F%2Fauth-callback", payload: ["type": "signup", "email": email])
    }

    func updatePassword(_ password: String) async throws {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        var request = try makeRequest(path: "auth/v1/user", method: "PUT", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["password": password])
        _ = try await perform(request)
        await MainActor.run { isPasswordRecovery = false }
    }

    func signOut() async throws {
        if let token = session?.accessToken { _ = try? await request(path: "auth/v1/logout", method: "POST", token: token) }
        keychain.clear()
        await MainActor.run { session = nil }
    }

    func prepareAppleNonce() -> String {
        let alphabet = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        let nonce = String((0..<32).compactMap { _ in alphabet.randomElement() })
        pendingAppleNonce = nonce
        let digest = SHA256.hash(data: Data(nonce.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    func signInWithApple(identityToken: String, authorizationCode: String?) async throws {
        guard let nonce = pendingAppleNonce else { throw BackendError.server("Не удалось проверить вход Apple. Повторите попытку.") }
        pendingAppleNonce = nil
        guard isConfigured else { throw BackendError.notConfigured }
        guard var components = URLComponents(url: try base(path: "auth/v1/token"), resolvingAgainstBaseURL: false) else { throw BackendError.invalidResponse }
        components.queryItems = [URLQueryItem(name: "grant_type", value: "id_token")]
        guard let url = components.url else { throw BackendError.invalidResponse }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["provider": "apple", "id_token": identityToken, "nonce": nonce])
        let data = try await perform(request)
        try await save(decoder.decode(AuthPayload.self, from: data).session)
        // Store the Apple refresh token server-side so it can be revoked on account deletion. Best effort:
        // a failure must not interrupt sign-in, and deletion still succeeds without it.
        if let authorizationCode, !authorizationCode.isEmpty {
            _ = try? await invoke(function: "apple-link-credential", body: ["authorization_code": authorizationCode])
        }
    }

    func deleteAccount() async throws {
        _ = try await invoke(function: "delete-account", body: ["confirm": true])
        keychain.clear()
        await MainActor.run {
            session = nil
            authNotice = "Аккаунт и связанные данные удалены."
        }
    }

    func googleOAuthURL() throws -> URL {
        guard isConfigured else { throw BackendError.notConfigured }
        let verifier = Data((0..<32).map { _ in UInt8.random(in: 0...255) }).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        keychain.saveVerifier(verifier)
        let digest = SHA256.hash(data: Data(verifier.utf8))
        let challenge = Data(digest).base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        var components = URLComponents(url: try base(path: "auth/v1/authorize"), resolvingAgainstBaseURL: false)!
        components.queryItems = [
            URLQueryItem(name: "provider", value: "google"),
            URLQueryItem(name: "redirect_to", value: "migrahelp://auth-callback"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "s256"),
        ]
        guard let url = components.url else { throw BackendError.invalidResponse }
        return url
    }

    func telegramOAuthURL() throws -> URL {
        guard isConfigured else { throw BackendError.notConfigured }
        return try base(path: "functions/v1/telegram-login")
    }

    func handleAuthCallback(_ url: URL) async throws {
        guard url.scheme == "migrahelp" else { return }
        let components = URLComponents(url: url, resolvingAgainstBaseURL: false)
        if url.host == "telegram-auth", let payload = components?.queryItems?.first(where: { $0.name == "payload" })?.value,
           let payloadData = payload.data(using: .utf8), let payloadObject = try JSONSerialization.jsonObject(with: payloadData) as? [String: Any] {
            var request = try makeRequest(path: "functions/v1/telegram-auth", method: "POST", token: nil)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: ["payload": payloadObject])
            let data = try await perform(request)
            try await save(decoder.decode(AuthPayload.self, from: data).session)
            await MainActor.run { authNotice = "Вход через Telegram выполнен." }
            return
        }
        guard url.host == "auth-callback" else { throw BackendError.server("Не удалось завершить вход.") }
        if let code = components?.queryItems?.first(where: { $0.name == "code" })?.value,
           let verifier = keychain.loadVerifier() {
            let data = try await authRequest(path: "token", query: "grant_type=pkce", payload: ["auth_code": code, "code_verifier": verifier])
            try await save(decoder.decode(AuthPayload.self, from: data).session)
            keychain.clearVerifier()
            await MainActor.run { authNotice = "Вход через Google выполнен." }
            return
        }

        // Email confirmation may return tokens in the URL fragment instead of a PKCE code.
        guard let fragment = components?.fragment,
              let fragmentComponents = URLComponents(string: "migrahelp://auth-callback?\(fragment)"),
              let accessToken = fragmentComponents.queryItems?.first(where: { $0.name == "access_token" })?.value,
              let refreshToken = fragmentComponents.queryItems?.first(where: { $0.name == "refresh_token" })?.value,
              let expiresInText = fragmentComponents.queryItems?.first(where: { $0.name == "expires_in" })?.value,
              let expiresIn = TimeInterval(expiresInText) else {
            throw BackendError.server("Не удалось завершить подтверждение. Откройте письмо на устройстве с MigraHelp.")
        }
        let userData = try await request(path: "auth/v1/user", token: accessToken)
        struct ConfirmedUser: Decodable { let id: UUID; let email: String?; let phone: String? }
        let user = try decoder.decode(ConfirmedUser.self, from: userData)
        await save(SupabaseSession(accessToken: accessToken, refreshToken: refreshToken, userID: user.id,
                             email: user.email, expiresAt: Date().addingTimeInterval(expiresIn), phone: user.phone))
        if fragmentComponents.queryItems?.first(where: { $0.name == "type" })?.value == "recovery" {
            await MainActor.run { isPasswordRecovery = true }
        } else {
            await MainActor.run { authNotice = "Электронная почта подтверждена. Вы вошли в аккаунт." }
        }
    }

    func fetchProfile() async throws -> BackendProfile? {
        guard let session = try await validSession() else { return nil }
        let query = "rest/v1/profiles?id=eq.\(session.userID.uuidString)&select=*"
        let data = try await request(path: query, token: session.accessToken)
        return try decoder.decode([BackendProfile].self, from: data).first
    }

    func fetchActivePlan() async throws -> String {
        guard let session = try await validSession() else { return "free" }
        let path = "rest/v1/subscriptions?select=plan_id&owner_id=eq.\(session.userID.uuidString)&status=in.(active,trialing)&or=(current_period_end.is.null,current_period_end.gt.\(ISO8601DateFormatter().string(from: .now)))&order=current_period_end.desc.nullsfirst&limit=1"
        let data = try await request(path: path, token: session.accessToken)
        let rows = try JSONSerialization.jsonObject(with: data) as? [[String: String]]
        return rows?.first?["plan_id"] ?? "free"
    }

    func fetchPlanUsage() async throws -> PlanUsageSummary {
        guard let session = try await validSession() else { return PlanUsageSummary(planID: "free", requestsUsed: 0, monthlyLimit: 5) }
        let planID = try await fetchActivePlan()
        let planPath = "rest/v1/plans?select=monthly_request_limit&id=eq.\(planID)&limit=1"
        let month = DateFormatter()
        month.calendar = Calendar(identifier: .gregorian)
        month.timeZone = TimeZone(secondsFromGMT: 0)
        month.dateFormat = "yyyy-MM"
        let monthStart = month.string(from: .now) + "-01"
        let usagePath = "rest/v1/ai_monthly_usage?select=requests_used&owner_id=eq.\(session.userID.uuidString)&month_start=eq.\(monthStart)&limit=1"
        async let planData = request(path: planPath, token: session.accessToken)
        async let usageData = request(path: usagePath, token: session.accessToken)
        let (planResponse, usageResponse) = try await (planData, usageData)
        let limit = (try decoder.decode([PlanLimitRecord].self, from: planResponse).first?.monthlyRequestLimit) ?? 5
        let used = (try decoder.decode([MonthlyUsageRecord].self, from: usageResponse).first?.requestsUsed) ?? 0
        return PlanUsageSummary(planID: planID, requestsUsed: used, monthlyLimit: limit)
    }

    func saveProfile(_ profile: BackendProfile) async throws {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        var request = try makeRequest(path: "rest/v1/profiles?on_conflict=id", method: "POST", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONEncoder().encode(profile)
        _ = try await perform(request)
    }

    func fetchFamilyMembers() async throws -> [FamilyMember] {
        let session = try await signedInSession()
        let groupID = try await familyGroupID(session: session)
        let path = "rest/v1/family_members?select=id,display_name,relationship,birth_year&group_id=eq.\(groupID.uuidString)&owner_id=eq.\(session.userID.uuidString)&order=created_at.asc"
        return try decoder.decode([FamilyMember].self, from: await request(path: path, token: session.accessToken))
    }

    func fetchFamilyProcedures() async throws -> [FamilyProcedureItem] {
        let session = try await signedInSession()
        let path = "rest/v1/family_procedure_items?select=id,member_id,category,title,status&owner_id=eq.\(session.userID.uuidString)&order=category.asc"
        return try decoder.decode([FamilyProcedureItem].self, from: await request(path: path, token: session.accessToken))
    }

    func addFamilyMember(name: String, relationship: String, birthYear: Int?) async throws {
        let session = try await signedInSession()
        let groupID = try await familyGroupID(session: session)
        var request = try makeRequest(path: "rest/v1/family_members", method: "POST", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONSerialization.data(withJSONObject: [
            "group_id": groupID.uuidString, "owner_id": session.userID.uuidString,
            "display_name": String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80)),
            "relationship": relationship, "birth_year": birthYear as Any? ?? NSNull(),
        ])
        _ = try await perform(request)
    }

    func updateFamilyProcedure(id: UUID, status: String) async throws {
        guard ["not_started", "in_progress", "completed"].contains(status) else { throw BackendError.invalidResponse }
        let session = try await signedInSession()
        var request = try makeRequest(path: "rest/v1/family_procedure_items?id=eq.\(id.uuidString)&owner_id=eq.\(session.userID.uuidString)", method: "PATCH", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["status": status])
        _ = try await perform(request)
    }

    func deleteFamilyMember(id: UUID) async throws {
        let session = try await signedInSession()
        _ = try await request(path: "rest/v1/family_members?id=eq.\(id.uuidString)&owner_id=eq.\(session.userID.uuidString)", method: "DELETE", token: session.accessToken)
    }

    private func familyGroupID(session: SupabaseSession) async throws -> UUID {
        let path = "rest/v1/family_groups?select=id&owner_id=eq.\(session.userID.uuidString)&limit=1"
        if let existing = try decoder.decode([FamilyGroup].self, from: await request(path: path, token: session.accessToken)).first { return existing.id }
        var insert = try makeRequest(path: "rest/v1/family_groups", method: "POST", token: session.accessToken)
        insert.setValue("application/json", forHTTPHeaderField: "Content-Type")
        insert.setValue("return=representation", forHTTPHeaderField: "Prefer")
        insert.httpBody = try JSONSerialization.data(withJSONObject: ["owner_id": session.userID.uuidString])
        let createdData = try await perform(insert)
        let created = try decoder.decode([FamilyGroup].self, from: createdData)
        guard let group = created.first else { throw BackendError.invalidResponse }
        return group.id
    }

    private func signedInSession() async throws -> SupabaseSession {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        return session
    }

    func fetchPlaces() async throws -> [MigraPlace] {
        let data = try await request(path: "rest/v1/places?select=id,category,name,description,address,city,rating,latitude,longitude,registration_available&is_active=eq.true&verified_at=not.is.null&source_url=not.is.null&order=city.asc")
        return try decoder.decode([PlaceRecord].self, from: data).map(\.model)
    }

    func fetchAlmatyPlaces(category: PlaceCategory = .all) async throws -> [MigraPlace] {
        let session = try await signedInSession()
        var request = try makeRequest(path: "functions/v1/almaty-places", method: "POST", token: session.accessToken)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["category": category.databaseCategory ?? "all"])
        let data = try await perform(request)
        return try decoder.decode(TwoGISPlaceResponse.self, from: data).places.map(\.model)
    }

    func fetchNearbyPlaces(latitude: Double, longitude: Double, category: PlaceCategory) async throws -> [MigraPlace] {
        var body: [String: Any] = ["p_latitude": latitude, "p_longitude": longitude, "p_radius_meters": 10000, "p_limit": 100]
        body["p_category"] = category.databaseCategory as Any? ?? NSNull()
        var request = try makeRequest(path: "rest/v1/rpc/search_places_nearby", method: "POST")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let data = try await perform(request)
        return try decoder.decode([PlaceRecord].self, from: data).map(\.model)
    }

    func isPlaceSaved(id: UUID) async throws -> Bool {
        guard let session = try await validSession() else { return false }
        let data = try await request(path: "rest/v1/saved_places?select=place_id&owner_id=eq.\(session.userID.uuidString)&place_id=eq.\(id.uuidString)&limit=1", token: session.accessToken)
        let rows = try JSONSerialization.jsonObject(with: data) as? [[String: String]]
        return !(rows ?? []).isEmpty
    }

    func setPlaceSaved(id: UUID, saved: Bool) async throws {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        if saved {
            var request = try makeRequest(path: "rest/v1/saved_places?on_conflict=owner_id,place_id", method: "POST", token: session.accessToken)
            request.setValue("resolution=ignore-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
            request.httpBody = try JSONSerialization.data(withJSONObject: ["owner_id": session.userID.uuidString, "place_id": id.uuidString])
            _ = try await perform(request)
        } else {
            _ = try await self.request(path: "rest/v1/saved_places?owner_id=eq.\(session.userID.uuidString)&place_id=eq.\(id.uuidString)", method: "DELETE", token: session.accessToken)
        }
    }

    func fetchDocuments() async throws -> [VaultDocument] {
        guard let session = try await validSession() else { return [] }
        let data = try await request(path: "rest/v1/documents?select=id,owner_id,storage_path,document_type,display_name,expires_at,created_at&owner_id=eq.\(session.userID.uuidString)&order=created_at.desc", token: session.accessToken)
        return try decoder.decode([BackendDocument].self, from: data).map(\.model)
    }

    func fetchProcedureSteps() async throws -> [ProcedureStep] {
        guard let session = try await validSession() else { return [] }
        let userPath = "rest/v1/user_procedures?select=id,template_id&owner_id=eq.\(session.userID.uuidString)&order=created_at.desc&limit=1"
        var procedures = try decoder.decode([RemoteProcedure].self, from: await request(path: userPath, token: session.accessToken))
        if procedures.isEmpty {
            var create = try makeRequest(path: "rest/v1/rpc/start_user_procedure", method: "POST", token: session.accessToken)
            create.setValue("application/json", forHTTPHeaderField: "Content-Type")
            create.httpBody = try JSONSerialization.data(withJSONObject: ["p_template_id": "00000000-0000-4000-8000-000000000001"])
            _ = try await perform(create)
            procedures = try decoder.decode([RemoteProcedure].self, from: await request(path: userPath, token: session.accessToken))
        }
        guard let procedure = procedures.first else { return [] }
        let stepsPath = "rest/v1/user_procedure_steps?select=id,template_step_id,status&user_procedure_id=eq.\(procedure.id.uuidString)"
        let templatePath = "rest/v1/procedure_template_steps?select=id,position,title,instructions,required_documents,source_urls&template_id=eq.\(procedure.templateID.uuidString)&order=position.asc"
        async let stepsResponse = request(path: stepsPath, token: session.accessToken)
        async let templatesResponse = request(path: templatePath, token: session.accessToken)
        let (stepsData, templatesData) = try await (stepsResponse, templatesResponse)
        let savedSteps = try decoder.decode([RemoteUserStep].self, from: stepsData)
        let templates = try decoder.decode([RemoteTemplateStep].self, from: templatesData)
        let byTemplateID = Dictionary(uniqueKeysWithValues: templates.map { ($0.id, $0) })
        return savedSteps.compactMap { saved in
            guard let template = byTemplateID[saved.templateStepID] else { return nil }
            let docs = template.requiredDocuments.isEmpty ? "" : appLocalized("Подготовить: ") + template.requiredDocuments.joined(separator: " · ")
            let detail = [template.instructions, docs].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: "  ")
            let symbols = ["bell.badge", "house", "number", "creditcard", "cross.case"]
            return ProcedureStep(id: template.position, title: template.title, detail: detail,
                                 symbol: symbols.indices.contains(template.position - 1) ? symbols[template.position - 1] : "doc.text",
                                 status: StepStatus(databaseValue: saved.status), remoteID: saved.id, sourceURLs: template.sourceURLs)
        }.sorted { $0.id < $1.id }
    }

    func updateProcedureStep(id: UUID, status: String) async throws {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        var request = try makeRequest(path: "rest/v1/user_procedure_steps?id=eq.\(id.uuidString)", method: "PATCH", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["status": status])
        _ = try await perform(request)
    }

    func uploadDocument(data: Data, filename: String, mimeType: String, expiryDate: Date? = nil) async throws -> VaultDocument {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        let documentID = UUID()
        let safeName = filename.replacingOccurrences(of: "/", with: "_")
        let storagePath = "\(session.userID.uuidString.lowercased())/\(documentID.uuidString.lowercased())/\(safeName)"
        var upload = try makeRequest(path: "storage/v1/object/migration-documents/\(encodedPath(storagePath))", method: "POST", token: session.accessToken)
        upload.setValue(mimeType, forHTTPHeaderField: "Content-Type")
        upload.setValue("false", forHTTPHeaderField: "x-upsert")
        upload.httpBody = data
        _ = try await perform(upload)

        let kind: String
        if filename.localizedCaseInsensitiveContains("passport") || filename.localizedCaseInsensitiveContains("паспорт") { kind = "Паспорт" }
        else if filename.localizedCaseInsensitiveContains("visa") || filename.localizedCaseInsensitiveContains("виза") { kind = "Виза / ВНЖ" }
        else { kind = "Документ" }
        let dateFormatter = DateFormatter()
        dateFormatter.calendar = Calendar(identifier: .gregorian)
        dateFormatter.locale = Locale(identifier: "en_US_POSIX")
        dateFormatter.dateFormat = "yyyy-MM-dd" // the day the user picked, in the device time zone (east of UTC it was a day early)
        let expiry = expiryDate.map { dateFormatter.string(from: $0) }
        let record: [String: Any] = ["id": documentID.uuidString, "owner_id": session.userID.uuidString,
                                     "storage_path": storagePath, "document_type": kind, "display_name": filename,
                                     "expires_at": expiry as Any? ?? NSNull()]
        do {
            var insert = try makeRequest(path: "rest/v1/documents", method: "POST", token: session.accessToken)
            insert.setValue("return=representation", forHTTPHeaderField: "Prefer")
            insert.httpBody = try JSONSerialization.data(withJSONObject: record)
            _ = try await perform(insert)
        } catch {
            _ = try? await deleteStorageObject(path: storagePath, token: session.accessToken)
            throw error
        }

        return VaultDocument(id: documentID, name: filename, kind: kind, dateAdded: .now, expiry: expiryDate,
                             symbol: kind == "Паспорт" ? "person.text.rectangle" : "doc.text.fill", storagePath: storagePath)
    }

    func analyzeDocument(id: UUID) async throws -> String {
        let data = try await invoke(function: "document-ocr", body: ["document_id": id.uuidString])
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let fields = object?["extracted_data"] as? [String: Any]
        guard let fields, let result = try? JSONSerialization.data(withJSONObject: fields, options: [.prettyPrinted, .sortedKeys]),
              let text = String(data: result, encoding: .utf8) else { throw BackendError.invalidResponse }
        return text
    }

    func analyzeContract(id: UUID, jurisdiction: String, contractType: String, language: String = "ru") async throws -> ContractAnalysisReport {
        let data = try await invoke(function: "analyze-contract", body: [
            "document_id": id.uuidString, "jurisdiction": jurisdiction,
            "contract_type": contractType, "language": language,
        ])
        let result = try decoder.decode(ContractAnalysisPayload.self, from: data)
        return result.report.report(id: result.id, analyzedAt: result.analyzedAt)
    }

    func fetchContractAnalysis(documentID: UUID) async throws -> ContractAnalysisReport? {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        let path = "rest/v1/contract_analyses?select=id,analyzed_at,report&owner_id=eq.\(session.userID.uuidString)&document_id=eq.\(documentID.uuidString)&order=analyzed_at.desc&limit=1"
        let data = try await request(path: path, token: session.accessToken)
        let rows = try decoder.decode([ContractAnalysisPayload].self, from: data)
        guard let row = rows.first else { return nil }
        return row.report.report(id: row.id, analyzedAt: row.analyzedAt)
    }

    func deleteDocument(_ document: VaultDocument) async throws {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        if let path = document.storagePath { _ = try await deleteStorageObject(path: path, token: session.accessToken) }
        _ = try await request(path: "rest/v1/documents?id=eq.\(document.id.uuidString)&owner_id=eq.\(session.userID.uuidString)", method: "DELETE", token: session.accessToken)
    }

    func createDocumentShare(id: UUID) async throws -> URL {
        let data = try await invoke(function: "create-document-share", body: ["document_id": id.uuidString])
        guard let value = try JSONSerialization.jsonObject(with: data) as? [String: String],
              let urlString = value["url"], let url = URL(string: urlString) else { throw BackendError.invalidResponse }
        return url
    }

    func invoke(function: String, body: [String: Any]) async throws -> Data {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        var request = try makeRequest(path: "functions/v1/\(function)", method: "POST", token: session.accessToken)
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        return try await perform(request)
    }

    func verifyApplePurchase(signedTransaction: String) async throws -> String {
        let data = try await invoke(function: "verify-apple-purchase", body: ["signed_transaction": signedTransaction])
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let plan = object["plan_id"] as? String, plan == "premium" else {
            throw BackendError.invalidResponse
        }
        return plan
    }

    func generateDocumentDraft(purpose: String, authority: String, language: String) async throws -> String {
        let data = try await invoke(function: "generate-letter", body: [
            "purpose": String(purpose.prefix(1_200)),
            "authority": String(authority.prefix(200)),
            "language": language == "Қазақша" ? "kk" : "ru",
        ])
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let draft = object["draft"] as? String, !draft.isEmpty else { throw BackendError.invalidResponse }
        return draft
    }

    func streamAI(message: String, conversationID: String?, documentIDs: [UUID] = [], onConversation: @escaping (String) -> Void,
                  onDelta: @escaping (String) -> Void) async throws {
        guard let session = try await validSession(), let baseURL else { throw BackendError.notSignedIn }
        let endpoint = baseURL.appendingPathComponent("functions/v1/migra-ai")
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        var body: [String: Any] = ["message": message]
        if let conversationID { body["conversation_id"] = conversationID }
        if !documentIDs.isEmpty { body["document_ids"] = documentIDs.map(\.uuidString) }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (bytes, response) = try await URLSession.shared.bytes(for: request)
        guard let response = response as? HTTPURLResponse else { throw BackendError.invalidResponse }
        if !(200...299).contains(response.statusCode) {
            var raw = ""
            for try await line in bytes.lines { raw += line; if raw.count > 4_000 { break } }
            throw BackendError.server(Self.friendlyMessage(from: Data(raw.utf8), status: response.statusCode))
        }
        if let serverConversationID = response.value(forHTTPHeaderField: "x-migrahelp-conversation-id") { onConversation(serverConversationID) }
        for try await line in bytes.lines {
            guard line.hasPrefix("data:") else { continue }
            let payload = line.dropFirst(5).trimmingCharacters(in: .whitespaces)
            guard let data = payload.data(using: .utf8),
                  let event = try? JSONDecoder().decode(AIStreamEvent.self, from: data) else { continue }
            if event.type == "response.output_text.delta", let delta = event.delta { onDelta(delta) }
            if event.type == "error", let error = event.message { throw BackendError.server(error) }
        }
    }

    /// Lets users flag an AI answer as wrong or inappropriate (stored for moderation review).
    func reportAIMessage(conversationID: String?, content: String, reason: String) async throws {
        let session = try await signedInSession()
        var request = try makeRequest(path: "rest/v1/ai_feedback", method: "POST", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        var body: [String: Any] = ["owner_id": session.userID.uuidString, "reason": reason,
                                   "message_excerpt": String(content.prefix(4_000))]
        if let conversationID, UUID(uuidString: conversationID) != nil { body["conversation_id"] = conversationID }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        _ = try await perform(request)
    }

    func fetchConversations() async throws -> [ConversationSummary] {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        let path = "rest/v1/conversations?select=id,title,updated_at&owner_id=eq.\(session.userID.uuidString)&order=updated_at.desc&limit=50"
        return try decoder.decode([ConversationSummary].self, from: await request(path: path, token: session.accessToken))
    }

    func fetchConversationMessages(id: UUID) async throws -> [StoredChatMessage] {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        let ownerPath = "rest/v1/conversations?id=eq.\(id.uuidString)&owner_id=eq.\(session.userID.uuidString)&select=id&limit=1"
        let owned = try decoder.decode([[String: UUID]].self, from: await request(path: ownerPath, token: session.accessToken))
        guard !owned.isEmpty else { throw BackendError.server("Диалог не найден.") }
        let path = "rest/v1/chat_messages?select=id,role,content,created_at&conversation_id=eq.\(id.uuidString)&order=created_at.asc&limit=500"
        return try decoder.decode([StoredChatMessage].self, from: await request(path: path, token: session.accessToken))
    }

    private func deleteStorageObject(path: String, token: String) async throws -> Data {
        var request = try makeRequest(path: "storage/v1/object/migration-documents/\(encodedPath(path))", method: "DELETE", token: token)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        return try await perform(request)
    }

    private func encodedPath(_ path: String) -> String {
        let allowed = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~")
        return path.split(separator: "/").map { String($0).addingPercentEncoding(withAllowedCharacters: allowed) ?? String($0) }.joined(separator: "/")
    }

    private func authRequest(path: String, query: String?, payload: [String: String]) async throws -> Data {
        guard isConfigured, var components = URLComponents(url: try base(path: "auth/v1/\(path)"), resolvingAgainstBaseURL: false) else { throw BackendError.notConfigured }
        if let query { components.query = query }
        guard let url = components.url else { throw BackendError.invalidResponse }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        return try await perform(request)
    }

    // MARK: Device state sync (table `user_sync`, owner-only RLS)

    func fetchSyncValues() async throws -> [SyncValue] {
        let session = try await signedInSession()
        let data = try await request(path: "rest/v1/user_sync?select=key,kind,value,updated_at&owner_id=eq.\(session.userID.uuidString)",
                                     token: session.accessToken)
        return try decoder.decode([SyncValue].self, from: data)
    }

    func upsertSyncValues(_ values: [SyncValue]) async throws {
        guard !values.isEmpty else { return }
        let session = try await signedInSession()
        var request = try makeRequest(path: "rest/v1/user_sync?on_conflict=owner_id,key", method: "POST", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let body: [[String: Any]] = values.map {
            ["owner_id": session.userID.uuidString, "key": $0.key, "kind": $0.kind, "value": $0.value,
             "updated_at": formatter.string(from: $0.updatedAt)]
        }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        _ = try await perform(request)
    }

    private func validSession() async throws -> SupabaseSession? {
        guard isConfigured else { throw BackendError.notConfigured }
        guard let current = session else { return nil }
        guard current.expiresAt.timeIntervalSinceNow < 60 else { return current }
        let data = try await authRequest(path: "token", query: "grant_type=refresh_token", payload: ["refresh_token": current.refreshToken])
        let refreshed = try decoder.decode(AuthPayload.self, from: data).session
        await save(refreshed)
        return refreshed
    }

    /// `session` drives SwiftUI views and Combine subscribers, so it is only published on the main thread.
    private func save(_ newSession: SupabaseSession) async {
        keychain.save(newSession)
        await MainActor.run { session = newSession }
    }

    private func base(path: String) throws -> URL {
        guard isConfigured, let baseURL else { throw BackendError.notConfigured }
        let normalizedPath = path.hasPrefix("/") ? String(path.dropFirst()) : path
        guard let url = URL(string: normalizedPath, relativeTo: baseURL) else { throw BackendError.invalidResponse }
        // URLSession needs an absolute URL; keeping URL(string:relativeTo:) as a
        // relative URL can fail with NSURLErrorUnsupportedURL on some runtimes.
        return url.absoluteURL
    }

    private func makeRequest(path: String, method: String = "GET", token: String? = nil) throws -> URLRequest {
        var request = URLRequest(url: try base(path: path))
        request.httpMethod = method
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        if let bearer = token ?? session?.accessToken { request.setValue("Bearer \(bearer)", forHTTPHeaderField: "Authorization") }
        else if anonKey.hasPrefix("eyJ") { request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization") }
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        return request
    }

    /// GET for public endpoints (app configuration, auth settings) that only need the publishable key.
    func publicRequest(path: String) async throws -> Data {
        try await perform(makeRequest(path: path, token: await publicBearer()))
    }

    /// POST to public reference endpoints (RPC search, anonymous counters).
    func publicPost(path: String, body: [String: Any], prefer: String? = nil) async throws -> Data {
        var request = try makeRequest(path: path, method: "POST", token: await publicBearer())
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let prefer { request.setValue(prefer, forHTTPHeaderField: "Prefer") }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        return try await perform(request)
    }

    /// The stored access token expires after an hour; PostgREST and Edge Functions reject an expired JWT even on
    /// public tables (app config, reviews, phrasebook…). Refresh it first, or fall back to the publishable key.
    private func publicBearer() async -> String? {
        if let session = try? await validSession() { return session.accessToken }
        return anonKey.hasPrefix("eyJ") ? anonKey : nil
    }

    private func request(path: String, method: String = "GET", token: String? = nil) async throws -> Data {
        try await perform(makeRequest(path: path, method: method, token: token))
    }

    private func perform(_ request: URLRequest) async throws -> Data {
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let response = response as? HTTPURLResponse else { throw BackendError.invalidResponse }
        guard (200...299).contains(response.statusCode) else {
            throw BackendError.server(Self.friendlyMessage(from: data, status: response.statusCode))
        }
        return data
    }

    /// Turns Supabase / Edge Function error bodies into short, user-facing messages.
    static func friendlyMessage(from data: Data, status: Int) -> String {
        let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        let code = (object?["error_code"] as? String) ?? (object?["code"] as? String) ?? ""
        let message = (object?["error_description"] as? String) ?? (object?["msg"] as? String)
            ?? (object?["message"] as? String) ?? (object?["error"] as? String) ?? ""
        let lower = (code + " " + message).lowercased()
        if lower.contains("invalid_credentials") || lower.contains("invalid login credentials") { return "Неверный email или пароль." }
        if lower.contains("email_not_confirmed") || lower.contains("email not confirmed") { return "Подтвердите email по ссылке из письма, затем войдите." }
        if lower.contains("user_already_exists") || lower.contains("already registered") { return "Аккаунт с этим email уже существует. Войдите или восстановите пароль." }
        if lower.contains("weak_password") || lower.contains("password should") { return "Пароль слишком простой. Используйте не меньше 8 символов, буквы и цифры." }
        if lower.contains("over_email_send_rate_limit") || lower.contains("rate limit") || status == 429 {
            return message.lowercased().contains("monthly ai") ? "Лимит AI-запросов на этот месяц исчерпан. В Premium — безлимитный ИИ-помощник." : "Слишком много попыток. Подождите минуту и повторите."
        }
        if lower.contains("otp_expired") || lower.contains("token has expired") || lower.contains("invalid token") {
            return "Код неверный или устарел. Запросите новое письмо."
        }
        if lower.contains("signup_disabled") { return "Регистрация временно недоступна." }
        if lower.contains("validation_failed") && lower.contains("email") { return "Проверьте адрес электронной почты." }
        if status == 401 || status == 403 { return "Сессия истекла. Войдите снова." }
        if status >= 500 { return message.isEmpty ? "Сервер временно недоступен. Попробуйте позже." : message }
        return message.isEmpty ? String(format: appLocalized("Ошибка сервера (%lld)."), status) : message
    }
}

private struct AIStreamEvent: Decodable {
    let type: String?
    let delta: String?
    let message: String?
}

private final class SessionKeychain {
    private let service = "com.migrahelp.auth.session"
    private let account = "supabase-session"

    func save(_ session: SupabaseSession) {
        guard let data = try? JSONEncoder().encode(session) else { return }
        clear()
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service, kSecAttrAccount as String: account,
                                    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
                                    kSecValueData as String: data]
        SecItemAdd(query as CFDictionary, nil)
    }

    func load() -> SupabaseSession? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service, kSecAttrAccount as String: account,
                                    kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else { return nil }
        return try? JSONDecoder().decode(SupabaseSession.self, from: data)
    }

    func clear() {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service, kSecAttrAccount as String: account]
        SecItemDelete(query as CFDictionary)
    }

    func saveVerifier(_ verifier: String) {
        let data = Data(verifier.utf8)
        let deleteQuery: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "oauth-verifier"]
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service, kSecAttrAccount as String: "oauth-verifier",
                                    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
                                    kSecValueData as String: data]
        SecItemDelete(deleteQuery as CFDictionary)
        SecItemAdd(query as CFDictionary, nil)
    }

    func loadVerifier() -> String? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service, kSecAttrAccount as String: "oauth-verifier",
                                    kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func clearVerifier() {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "oauth-verifier"]
        SecItemDelete(query as CFDictionary)
    }
}

// MARK: - Free Premium: 7-day trial and referrals (migration 202612070001_trial_referrals.sql)

struct PremiumTrialStatus {
    let eligible: Bool
    let used: Bool
    let trialEnd: Date?
    let premium: Bool
}

struct ReferralStats {
    let invited: Int
    let daysEarned: Int
    let maxDays: Int
}

/// An active Premium row in `subscriptions` (App Store, web payment, trial or referral).
struct PremiumEntitlement {
    let provider: String
    let periodEnd: Date?
    /// Trial and referral Premium are free grants; every other provider is a paid subscription.
    var isFree: Bool { provider == "trial" || provider == "referral" }
}

extension SupabaseService {
    /// Postgres `timestamptz` in JSON has microseconds, which ISO8601DateFormatter does not always accept.
    static func parseTimestamp(_ value: Any?) -> Date? {
        guard let text = value as? String, !text.isEmpty else { return nil }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: text) { return date }
        let standard = ISO8601DateFormatter()
        if let date = standard.date(from: text) { return date }
        // Trim the fraction to milliseconds: 2026-12-14T10:00:00.123456+00:00 → 2026-12-14T10:00:00.123+00:00
        if let dot = text.firstIndex(of: "."),
           let zone = text[dot...].firstIndex(where: { $0 == "+" || $0 == "-" || $0 == "Z" }) {
            let digits = text[text.index(after: dot)..<zone].prefix(3)
            let trimmed = String(text[..<dot]) + "." + digits.padding(toLength: 3, withPad: "0", startingAt: 0) + String(text[zone...])
            return fractional.date(from: trimmed)
        }
        return nil
    }

    private func rpc(_ name: String, body: [String: Any] = [:]) async throws -> Any {
        guard let session = try await validSession() else { throw BackendError.notSignedIn }
        var request = try makeRequest(path: "rest/v1/rpc/\(name)", method: "POST", token: session.accessToken)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let data = try await perform(request)
        return try JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed])
    }

    /// Active Premium rows of the signed-in account, so paid and free (trial/referral) Premium can be told apart.
    func fetchPremiumEntitlements() async throws -> [PremiumEntitlement] {
        guard let session = try await validSession() else { return [] }
        let now = ISO8601DateFormatter().string(from: .now)
        let path = "rest/v1/subscriptions?select=provider,current_period_end&owner_id=eq.\(session.userID.uuidString)&plan_id=eq.premium&status=in.(active,trialing)&or=(current_period_end.is.null,current_period_end.gt.\(now))"
        let data = try await request(path: path, token: session.accessToken)
        let rows = (try JSONSerialization.jsonObject(with: data) as? [[String: Any]]) ?? []
        return rows.map { PremiumEntitlement(provider: ($0["provider"] as? String) ?? "", periodEnd: Self.parseTimestamp($0["current_period_end"])) }
    }

    func fetchTrialStatus() async throws -> PremiumTrialStatus {
        guard session != nil else { return PremiumTrialStatus(eligible: false, used: false, trialEnd: nil, premium: false) }
        let object = try await rpc("premium_trial_status") as? [String: Any] ?? [:]
        return PremiumTrialStatus(eligible: object["eligible"] as? Bool ?? false, used: object["used"] as? Bool ?? false,
                                  trialEnd: Self.parseTimestamp(object["trial_end"]), premium: object["premium"] as? Bool ?? false)
    }

    /// Starts the one-time 7-day trial; returns its end date.
    func startPremiumTrial() async throws -> Date? {
        let object = try await rpc("start_premium_trial") as? [String: Any] ?? [:]
        guard object["ok"] as? Bool == true else { throw BackendError.server(Self.freePremiumMessage(object["reason"] as? String)) }
        return Self.parseTimestamp(object["trial_end"])
    }

    func fetchReferralCode() async throws -> String {
        guard let code = try await rpc("my_referral_code") as? String, !code.isEmpty else { throw BackendError.invalidResponse }
        return code
    }

    func fetchReferralStats() async throws -> ReferralStats {
        let object = try await rpc("my_referral_stats") as? [String: Any] ?? [:]
        return ReferralStats(invited: (object["invited"] as? NSNumber)?.intValue ?? 0,
                             daysEarned: (object["days_earned"] as? NSNumber)?.intValue ?? 0,
                             maxDays: (object["max_days"] as? NSNumber)?.intValue ?? 364)
    }

    /// Redeems an invite code; returns the date until which the caller now has Premium.
    func redeemReferral(code: String) async throws -> Date? {
        let object = try await rpc("redeem_referral", body: ["p_code": code]) as? [String: Any] ?? [:]
        guard object["ok"] as? Bool == true else { throw BackendError.server(Self.freePremiumMessage(object["reason"] as? String)) }
        return Self.parseTimestamp(object["premium_until"])
    }

    static func freePremiumMessage(_ reason: String?) -> String {
        switch reason {
        case "not_signed_in": return "Войдите в аккаунт, чтобы продолжить."
        case "already_used": return "Пробный период уже был использован в этом аккаунте."
        case "already_premium": return "Premium уже активен в этом аккаунте."
        case "invalid_code": return "Код приглашения не найден. Проверьте его и попробуйте ещё раз."
        case "own_code": return "Нельзя использовать собственный код приглашения."
        case "not_new_account": return "Код приглашения можно ввести только в течение 3 дней после регистрации."
        case "mutual": return "Взаимные приглашения не засчитываются."
        case "already_redeemed": return "Вы уже использовали код приглашения."
        default: return "Не удалось выполнить запрос. Попробуйте позже."
        }
    }
}

// MARK: - Law updates feed (public table `law_updates`, migration 202612070004_news_community.sql)

struct LawUpdate: Identifiable {
    let id: String
    let country: String
    let title: [String: String]
    let summary: [String: String]
    let sourceURL: URL?
    let effectiveDate: Date?
    let publishedAt: Date?

    /// Text in the interface language, falling back to English, then Russian.
    static func text(_ values: [String: String], language: String) -> String {
        let code = language.hasPrefix("zh") ? "zh" : language
        for key in [code, "en", "ru"] { if let value = values[key], !value.isEmpty { return value } }
        return values.values.first ?? ""
    }
}

extension SupabaseService {
    /// `country` is the app's destination code ("KZ", "GB"…); nil loads every country.
    func fetchLawUpdates(country: String?) async throws -> [LawUpdate] {
        var path = "rest/v1/law_updates?select=id,country,title,summary,source_url,effective_date,published_at&published=eq.true&order=published_at.desc&limit=100"
        if let country {
            let code = country.uppercased() == "UK" ? "gb" : country.lowercased()
            path += "&country=eq.\(code)"
        }
        let data = try await publicRequest(path: path)
        let rows = (try JSONSerialization.jsonObject(with: data) as? [[String: Any]]) ?? []
        let day = DateFormatter()
        day.calendar = Calendar(identifier: .gregorian)
        day.locale = Locale(identifier: "en_US_POSIX")
        day.timeZone = TimeZone(secondsFromGMT: 0)
        day.dateFormat = "yyyy-MM-dd"
        return rows.compactMap { row in
            guard let id = row["id"] as? String else { return nil }
            return LawUpdate(id: id, country: (row["country"] as? String) ?? "",
                             title: (row["title"] as? [String: String]) ?? [:],
                             summary: (row["summary"] as? [String: String]) ?? [:],
                             sourceURL: (row["source_url"] as? String).flatMap(URL.init(string:)),
                             effectiveDate: (row["effective_date"] as? String).flatMap { day.date(from: $0) },
                             publishedAt: Self.parseTimestamp(row["published_at"]))
        }
    }
}
