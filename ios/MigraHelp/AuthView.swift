import AuthenticationServices
import SwiftUI
import UIKit

/// Sign-in, registration and password recovery for MigraHelp.
struct AuthView: View {
    enum Mode: Equatable { case signIn, signUp, reset }

    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @Environment(\.colorScheme) private var colorScheme
    @StateObject private var backend = SupabaseService.shared
    @ObservedObject private var config = AppConfig.shared
    @State private var mode: Mode
    @State private var email = ""
    @State private var password = ""
    @State private var showPassword = false
    @State private var isBusy = false
    @State private var errorMessage: String?
    @State private var infoMessage: String?
    @State private var pendingConfirmationEmail: String?
    @State private var resendCooldown = 0
    @State private var emailCode = ""
    @FocusState private var codeFocused: Bool
    @State private var showLegal = false
    @FocusState private var focusedField: Field?
    @Namespace private var modeNamespace
    // One-time code sign-in (phone via SMS/Telegram, or email without a password).
    @State private var method: LoginMethod = .email
    @State private var useEmailCode = false
    @State private var dialCode = "+7"
    @State private var phoneNumber = ""
    @State private var pendingOTP: OTPTarget?
    @State private var otpCode = ""
    @FocusState private var otpFocused: Bool

    private enum Field { case email, password, phone }
    private enum LoginMethod: Equatable { case email, phone }
    private struct OTPTarget: Equatable {
        let channel: SupabaseService.OTPChannel
        let identifier: String
    }

    /// Common dial codes for MigraHelp audiences (CIS first). Flags are emoji, so nothing needs translating.
    private static let dialCodes: [(code: String, flag: String)] = [
        ("+7", "🇰🇿🇷🇺"), ("+998", "🇺🇿"), ("+996", "🇰🇬"), ("+992", "🇹🇯"), ("+993", "🇹🇲"), ("+994", "🇦🇿"),
        ("+374", "🇦🇲"), ("+995", "🇬🇪"), ("+373", "🇲🇩"), ("+380", "🇺🇦"), ("+375", "🇧🇾"), ("+90", "🇹🇷"),
        ("+971", "🇦🇪"), ("+1", "🇺🇸"), ("+44", "🇬🇧"), ("+33", "🇫🇷"), ("+91", "🇮🇳"), ("+86", "🇨🇳")
    ]

    init(initialMode: Mode = .signIn) { _mode = State(initialValue: initialMode) }

    private var trimmedEmail: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var emailIsValid: Bool {
        trimmedEmail.range(of: #"^[A-Z0-9a-z._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$"#, options: .regularExpression) != nil
    }
    private var strength: PasswordStrength { PasswordStrength(password) }
    /// Phone sign-in is offered only when the server enables `features.phone_login`.
    private var phoneSelected: Bool { config.features.phoneLogin && method == .phone && mode != .reset }
    private var emailCodeSelected: Bool { !phoneSelected && mode == .signIn && useEmailCode }

    /// Normalizes the typed number to E.164 (`+77011234567`), or nil when it cannot be a valid number.
    private var normalizedPhone: String? {
        let raw = phoneNumber.trimmingCharacters(in: .whitespacesAndNewlines)
        let digits = raw.filter { "0123456789".contains($0) }
        let international: String
        if raw.hasPrefix("+") {
            international = digits
        } else if digits.hasPrefix("00") {
            international = String(digits.dropFirst(2))
        } else {
            let country = String(dialCode.dropFirst())
            var local = digits
            if dialCode == "+7", local.count == 11, local.first == "8" || local.first == "7" {
                local.removeFirst() // 8 701 … / 7 701 … typed with the trunk or country prefix
            } else if local.hasPrefix(country), local.count >= country.count + 9 {
                local.removeFirst(country.count) // country code typed again without "+"
            }
            while local.hasPrefix("0") { local.removeFirst() } // national trunk prefix (UK, TR, FR…)
            international = country + local
        }
        guard (8...15).contains(international.count), international.first != "0" else { return nil }
        return "+" + international
    }

    private var canSubmit: Bool {
        guard !isBusy else { return false }
        if phoneSelected { return normalizedPhone != nil }
        guard emailIsValid else { return false }
        switch mode {
        case .signIn: return useEmailCode || !password.isEmpty
        case .signUp: return strength.meetsMinimum
        case .reset: return true
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    header
                    if let pendingOTP {
                        otpCard(pendingOTP)
                    } else if let pendingConfirmationEmail {
                        confirmationCard(pendingConfirmationEmail)
                    } else {
                        if mode != .reset { modePicker }
                        if mode != .reset { providerButtons; separator }
                        if mode != .reset && config.features.phoneLogin { methodPicker }
                        emailForm
                        if mode != .reset { footer }
                    }
                }
                .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 32)
                .frame(maxWidth: 520)
                .frame(maxWidth: .infinity)
                .animation(.spring(response: 0.38, dampingFraction: 0.86), value: mode)
                .animation(.easeInOut(duration: 0.2), value: errorMessage)
                .animation(.easeInOut(duration: 0.2), value: pendingConfirmationEmail)
                .animation(.easeInOut(duration: 0.2), value: pendingOTP)
                .animation(.easeInOut(duration: 0.2), value: method)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(background.ignoresSafeArea())
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    if mode == .reset && pendingConfirmationEmail == nil {
                        Button { switchMode(.signIn) } label: { Label("Назад", systemImage: "chevron.left") }
                    }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark").font(.system(size: 13, weight: .bold)).foregroundStyle(Color.slate)
                            .frame(width: 30, height: 30).background(Color.card, in: Circle())
                    }.accessibilityLabel("Закрыть")
                }
            }
            .onChange(of: backend.session?.userID) { userID in if userID != nil { dismiss() } }
            .task { if !config.isLoaded { await config.refresh() } }
            .sheet(isPresented: $showLegal) { PrivacyTermsView() }
            .task(id: resendCooldown) {
                guard resendCooldown > 0 else { return }
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                resendCooldown -= 1
            }
        }
    }

    // MARK: Sections

    private var background: some View {
        LinearGradient(colors: [Color.migraBlue.opacity(colorScheme == .dark ? 0.28 : 0.14), Color.canvas, Color.canvas],
                       startPoint: .top, endPoint: .center)
    }

    private var header: some View {
        VStack(spacing: 12) {
            ZStack {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(LinearGradient(colors: [Color.indigo, Color(red: 0.36, green: 0.42, blue: 0.95)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .frame(width: 72, height: 72)
                    .shadow(color: Color.indigo.opacity(0.35), radius: 14, y: 6)
                Image(systemName: headerSymbol).font(.system(size: 30, weight: .semibold)).foregroundStyle(.white)
            }
            .accessibilityHidden(true)
            Text(LocalizedStringKey(headerTitle))
                .font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                .multilineTextAlignment(.center)
            Text(LocalizedStringKey(headerSubtitle))
                .font(.system(size: 14)).foregroundStyle(Color.slate)
                .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.top, 6)
    }

    private var headerSymbol: String {
        if let pendingOTP { return pendingOTP.channel == .phone ? "message.fill" : "envelope.badge.fill" }
        if pendingConfirmationEmail != nil { return "envelope.open.fill" }
        switch mode {
        case .signIn: return "globe.central.south.asia.fill"
        case .signUp: return "person.badge.plus"
        case .reset: return "key.fill"
        }
    }

    private var headerTitle: String {
        if pendingOTP != nil { return "Введите код" }
        if pendingConfirmationEmail != nil { return "Проверьте почту" }
        switch mode {
        case .signIn: return "С возвращением"
        case .signUp: return "Создайте аккаунт"
        case .reset: return "Восстановление пароля"
        }
    }

    private var headerSubtitle: String {
        if let pendingOTP {
            return pendingOTP.channel == .phone ? "Код придёт в Telegram или SMS. Он действует несколько минут."
                : "Мы отправили код на вашу почту. Он действует несколько минут."
        }
        if pendingConfirmationEmail != nil { return "Мы отправили письмо со ссылкой. Откройте его на этом iPhone, чтобы завершить вход." }
        switch mode {
        case .signIn: return "Войдите, чтобы синхронизировать документы, план переезда и диалоги с MigraAI."
        case .signUp: return "Один аккаунт для документов, семейного плана и AI-консультанта."
        case .reset: return "Укажите email аккаунта — пришлём ссылку для нового пароля."
        }
    }

    private var modePicker: some View {
        HStack(spacing: 4) {
            modeTab("Вход", .signIn)
            modeTab("Регистрация", .signUp)
        }
        .padding(4)
        .background(Color.card, in: Capsule())
        .accessibilityElement(children: .contain)
    }

    private func modeTab(_ title: LocalizedStringKey, _ value: Mode) -> some View {
        Button { switchMode(value) } label: {
            Text(title).font(.system(size: 14, weight: .semibold))
                .foregroundStyle(mode == value ? Color.white : Color.slate)
                .frame(maxWidth: .infinity).padding(.vertical, 10)
                .background {
                    if mode == value { Capsule().fill(Color.migraBlue).matchedGeometryEffect(id: "mode", in: modeNamespace) }
                }
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(mode == value ? .isSelected : [])
    }

    private var providerButtons: some View {
        VStack(spacing: 10) {
            SignInWithAppleButton(mode == .signUp ? .signUp : .signIn, onRequest: { request in
                request.requestedScopes = [.email, .fullName]
                request.nonce = backend.prepareAppleNonce()
            }, onCompletion: handleApple)
            .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
            .frame(height: 50)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .id(colorScheme) // the button style is fixed at creation time

            // Only providers that are enabled on the server are offered.
            if config.googleLoginEnabled || config.features.telegramLogin {
                HStack(spacing: 10) {
                    if config.googleLoginEnabled { providerButton("Google", symbol: "g.circle.fill", action: launchGoogle) }
                    if config.features.telegramLogin { providerButton("Telegram", symbol: "paperplane.fill", action: launchTelegram) }
                }
            }
        }
        .disabled(isBusy)
    }

    private func providerButton(_ title: LocalizedStringKey, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                .frame(maxWidth: .infinity).frame(height: 50)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Color.slate.opacity(0.18), lineWidth: 1))
        }
        .buttonStyle(PressableStyle())
    }

    private var separator: some View {
        HStack(spacing: 12) {
            Rectangle().fill(Color.slate.opacity(0.2)).frame(height: 1)
            Text(LocalizedStringKey(config.features.phoneLogin ? "или" : "или по email")).font(.system(size: 12, weight: .medium)).foregroundStyle(Color.slate).fixedSize()
            Rectangle().fill(Color.slate.opacity(0.2)).frame(height: 1)
        }
    }

    private var methodPicker: some View {
        Picker("Способ входа", selection: $method) {
            Text("Email").tag(LoginMethod.email)
            Text("Телефон").tag(LoginMethod.phone)
        }
        .pickerStyle(.segmented)
        .onChange(of: method) { _ in errorMessage = nil; infoMessage = nil; focusedField = nil }
    }

    @ViewBuilder private var phoneFields: some View {
        let showInvalid = !phoneNumber.isEmpty && normalizedPhone == nil && focusedField != .phone
        AuthField(symbol: "phone", isFocused: focusedField == .phone, isInvalid: showInvalid) {
            Menu {
                Picker("Код страны", selection: $dialCode) {
                    ForEach(Self.dialCodes, id: \.code) { item in
                        Text(verbatim: "\(item.flag) \(item.code)").tag(item.code)
                    }
                }
            } label: {
                HStack(spacing: 4) {
                    Text(verbatim: "\(Self.dialCodes.first { $0.code == dialCode }?.flag ?? "") \(dialCode)")
                        .font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.ink)
                    Image(systemName: "chevron.down").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.slate)
                }
                .fixedSize()
            }
            .accessibilityLabel("Код страны")
            .accessibilityValue(Text(verbatim: dialCode))
            Rectangle().fill(Color.slate.opacity(0.2)).frame(width: 1, height: 24)
            TextField("Номер телефона", text: $phoneNumber)
                .keyboardType(.phonePad)
                .textContentType(.telephoneNumber)
                .focused($focusedField, equals: .phone)
        }
        if showInvalid {
            Text("Проверьте номер телефона.").font(.system(size: 12)).foregroundStyle(.red).padding(.leading, 4)
        }
        Label("Мы отправим код в Telegram или SMS на этот номер", systemImage: "paperplane")
            .font(.system(size: 12)).foregroundStyle(Color.slate).padding(.leading, 4)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var emailForm: some View {
        VStack(alignment: .leading, spacing: 12) {
          if phoneSelected {
            phoneFields
          } else {
            AuthField(symbol: "envelope", isFocused: focusedField == .email,
                      isInvalid: !email.isEmpty && !emailIsValid && focusedField != .email) {
                TextField("Электронная почта", text: $email)
                    .textContentType(.username).keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($focusedField, equals: .email)
                    .submitLabel(mode == .reset || emailCodeSelected ? .send : .next)
                    .onSubmit { if mode == .reset || emailCodeSelected { submit() } else { focusedField = .password } }
            }
            if !email.isEmpty && !emailIsValid && focusedField != .email {
                Text("Проверьте адрес электронной почты").font(.system(size: 12)).foregroundStyle(.red).padding(.leading, 4)
            }

            if mode != .reset && !emailCodeSelected {
                AuthField(symbol: "lock", isFocused: focusedField == .password, isInvalid: false) {
                    Group {
                        if showPassword {
                            TextField("Пароль", text: $password)
                        } else {
                            SecureField("Пароль", text: $password)
                        }
                    }
                    .textContentType(mode == .signUp ? .newPassword : .password)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($focusedField, equals: .password)
                    .submitLabel(.go)
                    .onSubmit(submit)
                    Button { showPassword.toggle() } label: {
                        Image(systemName: showPassword ? "eye.slash" : "eye").foregroundStyle(Color.slate)
                    }
                    .accessibilityLabel(showPassword ? "Скрыть пароль" : "Показать пароль")
                }
                if mode == .signUp { strengthMeter }
            }
            if mode == .signIn {
                HStack {
                    Button(LocalizedStringKey(useEmailCode ? "Войти с паролем" : "Войти по коду из письма")) {
                        errorMessage = nil; infoMessage = nil
                        withAnimation { useEmailCode.toggle() }
                    }
                    Spacer(minLength: 8)
                    if !useEmailCode { Button("Забыли пароль?") { switchMode(.reset) } }
                }
                .font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.migraBlue)
            }
          }

            if let errorMessage { banner(errorMessage, symbol: "exclamationmark.triangle.fill", tint: .red) }
            if let infoMessage { banner(infoMessage, symbol: "checkmark.circle.fill", tint: .emerald) }

            Button(action: submit) {
                HStack(spacing: 8) {
                    if isBusy { ProgressView().tint(.white) }
                    Text(LocalizedStringKey(submitTitle)).font(.system(size: 16, weight: .bold))
                }
                .foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 52)
                .background(canSubmit ? Color.migraBlue : Color.migraBlue.opacity(0.4), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(PressableStyle())
            .disabled(!canSubmit)
            .padding(.top, 4)
        }
    }

    private var submitTitle: String {
        if isBusy { return "Подождите…" }
        if phoneSelected || emailCodeSelected { return "Получить код" }
        switch mode {
        case .signIn: return "Войти"
        case .signUp: return "Создать аккаунт"
        case .reset: return "Отправить ссылку"
        }
    }

    private var strengthMeter: some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 5) {
                ForEach(0..<4, id: \.self) { index in
                    Capsule().fill(index < strength.score ? strength.color : Color.slate.opacity(0.18)).frame(height: 4)
                }
            }
            HStack(spacing: 14) {
                requirement("8+ символов", met: password.count >= 8)
                requirement("Буквы", met: password.rangeOfCharacter(from: .letters) != nil)
                requirement("Цифры", met: password.rangeOfCharacter(from: .decimalDigits) != nil)
            }
        }
        .padding(.horizontal, 4)
        .animation(.easeInOut(duration: 0.18), value: strength.score)
    }

    private func requirement(_ title: LocalizedStringKey, met: Bool) -> some View {
        Label(title, systemImage: met ? "checkmark.circle.fill" : "circle")
            .font(.system(size: 11, weight: .medium))
            .foregroundStyle(met ? Color.emerald : Color.slate)
    }

    private func banner(_ text: String, symbol: String, tint: Color) -> some View {
        HStack(alignment: .top, spacing: 9) {
            Image(systemName: symbol).foregroundStyle(tint)
            Text(LocalizedStringKey(text)).font(.system(size: 13)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(12)
        .background(tint.opacity(0.1), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .transition(.opacity.combined(with: .move(edge: .top)))
        .accessibilityElement(children: .combine)
    }

    private var footer: some View {
        VStack(spacing: 14) {
            if mode == .signUp {
                Button { showLegal = true } label: {
                    Text("Создавая аккаунт, вы принимаете **Условия использования** и **Политику конфиденциальности**.")
                        .font(.system(size: 12)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                }.buttonStyle(.plain)
            }
            Button("Продолжить без аккаунта") { dismiss() }
                .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.slate)
            if !backend.isConfigured {
                banner("Сервер MigraHelp сейчас недоступен. Попробуйте позже.", symbol: "wifi.exclamationmark", tint: .amber)
            }
        }
        .padding(.top, 4)
    }

    private func confirmationCard(_ address: String) -> some View {
        VStack(spacing: 14) {
            Label(address, systemImage: "envelope.fill")
                .font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                .padding(14).frame(maxWidth: .infinity).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
            Button {
                if let url = URL(string: "message://") { openURL(url) }
            } label: {
                Label("Открыть Почту", systemImage: "envelope.open")
                    .font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                    .frame(maxWidth: .infinity).frame(height: 52)
                    .background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }.buttonStyle(PressableStyle())
            codeEntry(address)
            if mode == .signUp || mode == .reset {
                Button { resend(address) } label: {
                    if resendCooldown > 0 {
                        Text("Отправить повторно через \(resendCooldown) с")
                    } else {
                        Text("Отправить письмо ещё раз")
                    }
                }
                .font(.system(size: 14, weight: .semibold)).disabled(resendCooldown > 0 || isBusy)
            }
            if let errorMessage { banner(errorMessage, symbol: "exclamationmark.triangle.fill", tint: .red) }
            if let infoMessage { banner(infoMessage, symbol: "checkmark.circle.fill", tint: .emerald) }
            Text("Не пришло письмо? Проверьте папку «Спам» и правильность адреса.")
                .font(.system(size: 12)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
            Button("Изменить email") { pendingConfirmationEmail = nil; infoMessage = nil; errorMessage = nil }
                .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.slate)
        }
    }

    /// Entering the code from the email works on any device and does not depend on links.
    private func codeEntry(_ address: String) -> some View {
        VStack(spacing: 10) {
            Text("или введите код из письма").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.slate)
            TextField("Код", text: $emailCode)
                .keyboardType(.numberPad)
                .textContentType(.oneTimeCode)
                .font(.system(size: 26, weight: .bold, design: .monospaced))
                .multilineTextAlignment(.center)
                .focused($codeFocused)
                .frame(height: 58)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .onChange(of: emailCode) { value in
                    let digits = String(value.filter(\.isNumber).prefix(8))
                    if digits != value { emailCode = digits }
                }
            Button { verifyCode(address) } label: {
                Text("Подтвердить код").font(.system(size: 15, weight: .bold))
                    .frame(maxWidth: .infinity).frame(height: 48)
                    .foregroundStyle(Color.migraBlue)
                    .background(Color.migraBlue.opacity(0.10), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(PressableStyle())
            .disabled(emailCode.count < 6 || isBusy)
        }
    }

    private func verifyCode(_ address: String) {
        codeFocused = false
        errorMessage = nil
        isBusy = true
        Task { @MainActor in
            defer { isBusy = false }
            do {
                try await backend.verifyEmailCode(email: address, code: emailCode, type: mode == .reset ? "recovery" : "signup")
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                dismiss()
            } catch {
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                errorMessage = error.localizedDescription
            }
        }
    }

    /// Code screen for phone (SMS/Telegram) and email one-time-code sign-in.
    private func otpCard(_ target: OTPTarget) -> some View {
        let isPhone = target.channel == .phone
        let maxLength = isPhone ? 6 : 8
        return VStack(spacing: 14) {
            Label(target.identifier, systemImage: isPhone ? "phone.fill" : "envelope.fill")
                .font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                .padding(14).frame(maxWidth: .infinity).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
            TextField("Код", text: $otpCode)
                .keyboardType(.numberPad)
                .textContentType(.oneTimeCode)
                .font(.system(size: 26, weight: .bold, design: .monospaced))
                .multilineTextAlignment(.center)
                .focused($otpFocused)
                .frame(height: 58)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .onChange(of: otpCode) { value in
                    let digits = String(value.filter { "0123456789".contains($0) }.prefix(maxLength))
                    if digits != value { otpCode = digits; return }
                    // SMS / Telegram codes are 6 digits: submit as soon as the code is complete (also after autofill).
                    if isPhone && digits.count == 6 && !isBusy { verifyOTP(target) }
                }
            Button { verifyOTP(target) } label: {
                HStack(spacing: 8) {
                    if isBusy { ProgressView().tint(.white) }
                    Text("Подтвердить код").font(.system(size: 16, weight: .bold))
                }
                .foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 52)
                .background(otpCode.count >= 6 ? Color.migraBlue : Color.migraBlue.opacity(0.4), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(PressableStyle())
            .disabled(otpCode.count < 6 || isBusy)
            Button { sendOTP(target) } label: {
                if resendCooldown > 0 {
                    Text("Отправить повторно через \(resendCooldown) с")
                } else {
                    Text("Отправить код ещё раз")
                }
            }
            .font(.system(size: 14, weight: .semibold)).disabled(resendCooldown > 0 || isBusy)
            if let errorMessage { banner(errorMessage, symbol: "exclamationmark.triangle.fill", tint: .red) }
            if let infoMessage { banner(infoMessage, symbol: "checkmark.circle.fill", tint: .emerald) }
            Text(LocalizedStringKey(isPhone ? "Не пришёл код? Проверьте Telegram и SMS или запросите код повторно."
                                            : "Не пришло письмо? Проверьте папку «Спам» и правильность адреса."))
                .font(.system(size: 12)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
            Button(LocalizedStringKey(isPhone ? "Изменить номер" : "Изменить email")) {
                pendingOTP = nil; otpCode = ""; infoMessage = nil; errorMessage = nil
            }
            .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.slate)
        }
        .onAppear { otpFocused = true }
    }

    private func sendOTP(_ target: OTPTarget) {
        focusedField = nil
        errorMessage = nil; infoMessage = nil
        isBusy = true
        Task { @MainActor in
            defer { isBusy = false }
            do {
                try await backend.sendOTP(target.channel, to: target.identifier)
                if pendingOTP == target { infoMessage = "Код отправлен повторно." } // banner() localizes it
                pendingOTP = target
                otpCode = ""
                resendCooldown = 60
                otpFocused = true
            } catch {
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                errorMessage = error.localizedDescription
            }
        }
    }

    private func verifyOTP(_ target: OTPTarget) {
        guard otpCode.count >= 6, !isBusy else { return }
        otpFocused = false
        errorMessage = nil; infoMessage = nil
        isBusy = true
        let code = otpCode
        Task { @MainActor in
            defer { isBusy = false }
            do {
                try await backend.verifyOTP(target.channel, identifier: target.identifier, code: code)
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                dismiss()
            } catch {
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                errorMessage = error.localizedDescription
                otpCode = ""
                otpFocused = true
            }
        }
    }

    // MARK: Actions

    private func switchMode(_ value: Mode) {
        errorMessage = nil; infoMessage = nil
        withAnimation { mode = value }
    }

    private func submit() {
        guard canSubmit else { return }
        if phoneSelected, let phone = normalizedPhone { sendOTP(OTPTarget(channel: .phone, identifier: phone)); return }
        if emailCodeSelected { sendOTP(OTPTarget(channel: .email, identifier: trimmedEmail.lowercased())); return }
        focusedField = nil
        errorMessage = nil; infoMessage = nil
        isBusy = true
        let address = trimmedEmail
        Task { @MainActor in
            defer { isBusy = false }
            do {
                switch mode {
                case .signIn:
                    try await backend.signIn(email: address, password: password)
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                    dismiss()
                case .signUp:
                    let hasSession = try await backend.signUp(email: address, password: password)
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                    if hasSession { dismiss() } else { pendingConfirmationEmail = address; resendCooldown = 60 }
                case .reset:
                    try await backend.resetPassword(email: address)
                    pendingConfirmationEmail = address; resendCooldown = 60
                    infoMessage = "Если аккаунт с этим email существует, письмо со ссылкой уже в пути."
                }
            } catch {
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                errorMessage = error.localizedDescription
            }
        }
    }

    private func resend(_ address: String) {
        isBusy = true
        Task { @MainActor in
            defer { isBusy = false }
            do {
                if mode == .reset { try await backend.resetPassword(email: address) }
                else { try await backend.resendConfirmation(email: address) }
                infoMessage = "Письмо отправлено повторно."
                errorMessage = nil
                resendCooldown = 60
            } catch { errorMessage = error.localizedDescription }
        }
    }

    private func handleApple(_ result: Result<ASAuthorization, Error>) {
        switch result {
        case .success(let authorization):
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let identityToken = String(data: tokenData, encoding: .utf8) else {
                errorMessage = "Apple не вернул токен авторизации. Повторите попытку."
                return
            }
            let authorizationCode = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
            isBusy = true
            Task { @MainActor in
                defer { isBusy = false }
                do { try await backend.signInWithApple(identityToken: identityToken, authorizationCode: authorizationCode); dismiss() }
                catch { errorMessage = error.localizedDescription }
            }
        case .failure(let error):
            if (error as? ASAuthorizationError)?.code == .canceled { return }
            errorMessage = error.localizedDescription
        }
    }

    private func launchGoogle() {
        do { startWebAuth(try backend.googleOAuthURL()) }
        catch { errorMessage = error.localizedDescription }
    }

    private func launchTelegram() {
        do { startWebAuth(try backend.telegramOAuthURL()) }
        catch { errorMessage = error.localizedDescription }
    }

    /// Runs third-party sign-in inside the app (ASWebAuthenticationSession) instead of bouncing to Safari.
    private func startWebAuth(_ url: URL) {
        errorMessage = nil
        isBusy = true
        WebAuthenticator.shared.start(url: url, callbackScheme: "migrahelp") { result in
            Task { @MainActor in
                defer { isBusy = false }
                switch result {
                case .success(let callback):
                    do { try await backend.handleAuthCallback(callback) }
                    catch { errorMessage = error.localizedDescription }
                case .failure(let error):
                    if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { return }
                    errorMessage = error.localizedDescription
                }
            }
        }
    }
}

/// Lets a user who opened a recovery link choose a new password.
struct NewPasswordView: View {
    @Environment(\.dismiss) private var dismiss
    @StateObject private var backend = SupabaseService.shared
    @State private var password = ""
    @State private var showPassword = false
    @State private var isBusy = false
    @State private var errorMessage: String?
    @FocusState private var focused: Bool

    private var strength: PasswordStrength { PasswordStrength(password) }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("Придумайте новый пароль").font(.system(size: 24, weight: .bold, design: .rounded))
                Text("Используйте не меньше 8 символов, буквы и цифры.").font(.system(size: 14)).foregroundStyle(Color.slate)
                AuthField(symbol: "lock", isFocused: focused, isInvalid: false) {
                    Group {
                        if showPassword { TextField("Новый пароль", text: $password) } else { SecureField("Новый пароль", text: $password) }
                    }
                    .textContentType(.newPassword).textInputAutocapitalization(.never).autocorrectionDisabled().focused($focused)
                    Button { showPassword.toggle() } label: { Image(systemName: showPassword ? "eye.slash" : "eye").foregroundStyle(Color.slate) }
                        .accessibilityLabel(showPassword ? "Скрыть пароль" : "Показать пароль")
                }
                HStack(spacing: 5) {
                    ForEach(0..<4, id: \.self) { index in
                        Capsule().fill(index < strength.score ? strength.color : Color.slate.opacity(0.18)).frame(height: 4)
                    }
                }
                if let errorMessage {
                    Label(LocalizedStringKey(errorMessage), systemImage: "exclamationmark.triangle.fill").font(.system(size: 13)).foregroundStyle(.red)
                }
                Button(action: save) {
                    HStack { if isBusy { ProgressView().tint(.white) }; Text("Сохранить пароль").font(.system(size: 16, weight: .bold)) }
                        .foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 52)
                        .background(strength.meetsMinimum ? Color.migraBlue : Color.migraBlue.opacity(0.4), in: RoundedRectangle(cornerRadius: 14))
                }.disabled(!strength.meetsMinimum || isBusy)
                Spacer()
            }
            .padding(22)
            .background(Color.canvas.ignoresSafeArea())
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Позже") { backend.isPasswordRecovery = false; dismiss() } } }
            .onAppear { focused = true }
        }
        .interactiveDismissDisabled(isBusy)
    }

    private func save() {
        isBusy = true
        Task { @MainActor in
            defer { isBusy = false }
            do { try await backend.updatePassword(password); backend.authNotice = "Пароль обновлён."; dismiss() }
            catch { errorMessage = error.localizedDescription }
        }
    }
}

// MARK: - Building blocks

private struct AuthField<Content: View>: View {
    let symbol: String
    let isFocused: Bool
    let isInvalid: Bool
    @ViewBuilder let content: Content

    var body: some View {
        HStack(spacing: 11) {
            Image(systemName: symbol).font(.system(size: 15, weight: .medium))
                .foregroundStyle(isFocused ? Color.migraBlue : Color.slate).frame(width: 20)
            content.font(.system(size: 16))
        }
        .padding(.horizontal, 14).frame(height: 52)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
            .stroke(isInvalid ? Color.red.opacity(0.7) : isFocused ? Color.migraBlue : Color.slate.opacity(0.15), lineWidth: isFocused || isInvalid ? 1.5 : 1))
        .animation(.easeInOut(duration: 0.15), value: isFocused)
    }
}

struct PasswordStrength {
    let score: Int
    let meetsMinimum: Bool

    init(_ password: String) {
        let hasLetters = password.rangeOfCharacter(from: .letters) != nil
        let hasDigits = password.rangeOfCharacter(from: .decimalDigits) != nil
        let hasSymbols = password.rangeOfCharacter(from: CharacterSet.alphanumerics.inverted) != nil
        let hasMixedCase = password.rangeOfCharacter(from: .uppercaseLetters) != nil && password.rangeOfCharacter(from: .lowercaseLetters) != nil
        var value = 0
        if password.count >= 8 { value += 1 }
        if hasLetters && hasDigits { value += 1 }
        if hasSymbols || hasMixedCase { value += 1 }
        if password.count >= 12 { value += 1 }
        score = password.isEmpty ? 0 : max(1, value)
        meetsMinimum = password.count >= 8 && hasLetters && hasDigits
    }

    var color: Color {
        switch score {
        case 0, 1: return .red
        case 2: return .amber
        default: return .emerald
        }
    }
}

struct PressableStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .opacity(configuration.isPressed ? 0.9 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

/// Keeps the ASWebAuthenticationSession alive and supplies the presentation window.
final class WebAuthenticator: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = WebAuthenticator()
    private var session: ASWebAuthenticationSession?

    func start(url: URL, callbackScheme: String, completion: @escaping (Result<URL, Error>) -> Void) {
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: callbackScheme) { [weak self] callback, error in
            self?.session = nil
            if let callback { completion(.success(callback)) }
            else { completion(.failure(error ?? BackendError.invalidResponse)) }
        }
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = false
        self.session = session
        if !session.start() { self.session = nil; completion(.failure(BackendError.server("Не удалось открыть окно входа."))) }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? ASPresentationAnchor()
    }
}
