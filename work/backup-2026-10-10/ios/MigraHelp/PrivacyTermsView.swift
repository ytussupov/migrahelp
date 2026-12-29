import SwiftUI

struct PrivacyTermsView: View {
    @Environment(\.dismiss) private var dismiss

    private var privacyURL: URL? { configuredURL("MIGRAHELP_PRIVACY_URL") }
    private var termsURL: URL? { configuredURL("MIGRAHELP_TERMS_URL") }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text("Правила и данные MigraHelp")
                        .font(.system(size: 24, weight: .bold, design: .rounded))
                    Text("Краткое описание для пользователя. Перед релизом опубликуйте полные документы и заполните их URL в настройках App Store Connect.")
                        .font(.system(size: 13)).foregroundStyle(.secondary)

                    legalSection("Данные аккаунта", "Email, язык интерфейса и сведения о переезде используются для входа, синхронизации профиля и персонализации подсказок.")
                    legalSection("Документы и AI", "Если вы загружаете файл или прикрепляете его к запросу, он передаётся защищённому серверу MigraHelp и может временно обрабатываться OpenAI для распознавания или ответа. Не загружайте документы без необходимости. AI-ответы могут ошибаться и не заменяют консультацию юриста или государственного органа.")
                    legalSection("Хранение и защита", "Данные аккаунта хранятся в Supabase. Документы размещаются в закрытом хранилище и доступны только аккаунту владельца. Не добавляйте номера документов в свободные поля чата. Удалите аккаунт из профиля, чтобы запросить удаление связанных данных.")
                    legalSection("Авторизация Apple", "Для отзыва разрешения Apple при удалении аккаунта токен обновления хранится на сервере в зашифрованном виде. Он не хранится в приложении.")
                    legalSection("Подписки", "Подписки Pro и VIP оформляются через Apple. Управляйте продлением или отменой в настройках подписок Apple ID. Удаление аккаунта MigraHelp само по себе не отменяет биллинг Apple.")
                    legalSection("Условия использования", "MigraHelp предоставляет справочную информацию об адаптации и переезде. Сервис не является юридической фирмой, не подаёт документы от вашего имени и не гарантирует результат. Проверяйте действующие требования у компетентных органов.")

                    if let privacyURL {
                        Link("Полная политика конфиденциальности", destination: privacyURL)
                    } else {
                        Text("Публичный URL политики конфиденциальности будет добавлен перед публикацией.")
                            .font(.system(size: 12)).foregroundStyle(.secondary)
                    }
                    if let termsURL {
                        Link("Полные условия использования", destination: termsURL)
                    } else {
                        Text("Публичный URL условий использования будет добавлен перед публикацией.")
                            .font(.system(size: 12)).foregroundStyle(.secondary)
                    }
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

    private func configuredURL(_ key: String) -> URL? {
        guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String,
              let url = URL(string: value), url.scheme == "https", url.host != nil else { return nil }
        return url
    }
}
