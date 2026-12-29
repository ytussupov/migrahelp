import SwiftUI

/// Public URLs configured in Secrets.xcconfig and exposed through Info.plist.
enum AppLinks {
    static var privacyURL: URL? { configuredURL("MIGRAHELP_PRIVACY_URL") }
    /// Custom terms when configured, otherwise Apple's standard EULA (accepted by App Review for subscriptions).
    static var termsURL: URL {
        configuredURL("MIGRAHELP_TERMS_URL") ?? URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!
    }
    static var supportURL: URL? { configuredURL("MIGRAHELP_SUPPORT_URL") }
    static var supportEmail: String? {
        guard let value = Bundle.main.object(forInfoDictionaryKey: "MIGRAHELP_SUPPORT_EMAIL") as? String,
              value.contains("@") else { return nil }
        return value
    }

    private static func configuredURL(_ key: String) -> URL? {
        guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String,
              let url = URL(string: value), url.scheme == "https", url.host != nil else { return nil }
        return url
    }
}

struct PrivacyTermsView: View {
    @Environment(\.dismiss) private var dismiss
    @ObservedObject private var config = AppConfig.shared

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text("Правила и данные MigraHelp")
                        .font(.system(size: 24, weight: .bold, design: .rounded))
                    Text("Коротко о том, какие данные использует приложение и зачем. Полные документы доступны по ссылкам ниже.")
                        .font(.system(size: 13)).foregroundStyle(.secondary)

                    Group {
                    legalSection("Данные аккаунта", "Email, язык интерфейса и сведения о переезде используются для входа, синхронизации профиля и персонализации подсказок.")
                    legalSection("MigraAI", "Когда вы задаёте вопрос MigraAI или создаёте черновик заявления, текст запроса, недавняя история диалога, страна и город из профиля, а также поля выбранного вами документа передаются серверу MigraHelp и AI-провайдеру \(config.aiProviderLabel) для подготовки ответа. Передача происходит только после вашего согласия, которое можно отозвать в чате. AI-ответы могут ошибаться и не заменяют консультацию юриста или государственного органа.")
                    if config.features.documentOCR || config.features.contractAnalysis {
                        legalSection("Распознавание документов", "Если вы запускаете распознавание или проверку договора, файл временно обрабатывается OpenAI для извлечения полей. Это происходит только по вашему запросу.")
                    }
                    legalSection("Хранение и защита", "Данные аккаунта хранятся в Supabase. Документы размещаются в закрытом хранилище и доступны только аккаунту владельца. Не добавляйте номера документов в свободные поля чата. Удалите аккаунт из профиля, чтобы удалить связанные данные.")
                    legalSection("Авторизация Apple", "Для отзыва разрешения Apple при удалении аккаунта токен обновления хранится на сервере в зашифрованном виде. Он не хранится в приложении.")
                    legalSection("Подписка", "Подписка Premium оформляется через Apple. Управляйте продлением или отменой в настройках подписок Apple ID. Удаление аккаунта MigraHelp само по себе не отменяет биллинг Apple.")
                    legalSection("Условия использования", "MigraHelp предоставляет справочную информацию об адаптации и переезде. Сервис не является юридической фирмой, не подаёт документы от вашего имени и не гарантирует результат. Проверяйте действующие требования у компетентных органов.")
                    }

                    if let privacyURL = AppLinks.privacyURL {
                        Link("Полная политика конфиденциальности", destination: privacyURL)
                    }
                    Link("Полные условия использования", destination: AppLinks.termsURL)
                }
                .padding(20)
            }
            .navigationTitle("Конфиденциальность")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
    }

    private func legalSection(_ title: LocalizedStringKey, _ body: LocalizedStringKey) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 15, weight: .semibold))
            Text(body).font(.system(size: 13)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 15))
    }
}

struct SupportContactView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    private var appVersion: String {
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1"
        return "\(version) (\(build))"
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    if let email = AppLinks.supportEmail,
                       let url = URL(string: "mailto:\(email)?subject=MigraHelp%20iOS%20\(appVersion.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "")") {
                        Button { openURL(url) } label: { Label("Написать в поддержку", systemImage: "envelope") }
                    }
                    if let url = AppLinks.supportURL {
                        Link(destination: url) { Label("Центр поддержки", systemImage: "questionmark.circle") }
                    }
                    if AppLinks.supportEmail == nil && AppLinks.supportURL == nil {
                        Label("Контакты поддержки указаны на странице приложения в App Store.", systemImage: "info.circle")
                            .foregroundStyle(.secondary)
                    }
                } footer: { Text("Не отправляйте в письме номера паспорта и другие чувствительные данные.") }
                Section("Частые вопросы") {
                    faq("Как удалить аккаунт?", "Профиль → «Удалить аккаунт MigraHelp». Документы, семейный план и история чатов будут удалены.")
                    faq("Как отменить подписку?", "Подписки оформляются через Apple: Настройки → ваше имя → Подписки.")
                    faq("Можно ли доверять ответам MigraAI?", "MigraAI даёт справочную информацию и может ошибаться. Важные требования проверяйте в официальных источниках.")
                }
                Section { LabeledContent("Версия", value: appVersion) }
            }
            .navigationTitle("Помощь и поддержка")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
    }

    private func faq(_ question: LocalizedStringKey, _ answer: LocalizedStringKey) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(question).font(.system(size: 14, weight: .semibold))
            Text(answer).font(.system(size: 13)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        }.padding(.vertical, 3)
    }
}
