import SwiftUI
import UIKit

private struct ChatMessage: Identifiable {
    enum Sender { case assistant, user }
    let id = UUID()
    let sender: Sender
    var text: String
}

struct ChatView: View {
    let openProfile: () -> Void
    @StateObject private var backend = SupabaseService.shared
    @AppStorage("migrahelp.ai.conversation.id") private var conversationID = ""
    @State private var draft = ""
    @State private var messages = [ChatMessage(sender: .assistant, text: appLocalized("Я MigraAI. Могу помочь с переездом, документами и адаптацией. Ответы носят информационный характер: важные требования проверяйте по официальным источникам."))]
    @State private var isStreaming = false
    @State private var showNewChatAlert = false
    @State private var showHistory = false
    @State private var errorMessage: String?
    @State private var vaultDocuments: [VaultDocument] = []
    @State private var selectedDocumentID: UUID?
    /// Provider id the user agreed to share chat data with; consent is asked again if the provider changes.
    @AppStorage("migrahelp.ai.consent.provider") private var consentedProvider = ""
    @ObservedObject private var config = AppConfig.shared
    private var hasAIConsent: Bool { config.aiProvider != nil && consentedProvider == config.aiProvider?.id }
    @State private var showConsent = false
    @State private var pendingPrompt: String?
    @State private var messageToReport: String?
    @State private var reportThanks = false
    @State private var showPaywall = false

    private let starterPrompts = [
        "Какие документы нужны после приезда в Казахстан?",
        "Как получить ИИН иностранцу?",
        "Как открыть счёт в банке нерезиденту?",
    ]

    private var statusTitle: String {
        if !backend.isConfigured { return "Нужна настройка сервера" }
        return backend.session == nil ? "Войдите для консультации" : "Защищённое соединение"
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 15).fill(Color.migraBlue).frame(width: 46, height: 46)
                    Image(systemName: "sparkles").font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                }
                VStack(alignment: .leading, spacing: 3) {
                    Text("MigraAI").font(.system(size: 17, weight: .bold)).foregroundStyle(Color.ink)
                    HStack(spacing: 5) { Circle().fill(backend.session == nil ? Color.amber : Color.migraMint).frame(width: 7, height: 7); Text(LocalizedStringKey(statusTitle)).font(.system(size: 11)).foregroundStyle(.secondary) }
                }
                Spacer()
                Button { showHistory = true } label: { Image(systemName: "clock.arrow.circlepath").font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.ink).padding(10).background(Color.canvas, in: Circle()) }
                    .accessibilityLabel("История диалогов")
                Button { showNewChatAlert = true } label: { Image(systemName: "square.and.pencil").font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.ink).padding(10).background(Color.canvas, in: Circle()) }
                    .accessibilityLabel("Новый диалог")
            }
            .padding(.horizontal, 20).padding(.vertical, 12)
            Divider()

            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 18) {
                        Text("MigraHelp · AI-консультант").font(.system(size: 11, weight: .medium)).foregroundStyle(.secondary).padding(.top, 16)
                        ForEach(messages) { message in
                            MessageBubble(message: message, onReport: { messageToReport = message.text }).id(message.id)
                        }
                        if backend.session != nil && !messages.contains(where: { $0.sender == .user }) {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Попробуйте спросить").font(.system(size: 11, weight: .semibold)).foregroundStyle(.secondary)
                                ForEach(starterPrompts, id: \.self) { prompt in
                                    Button { draft = appLocalized(prompt); sendMessage() } label: {
                                        HStack {
                                            Text(LocalizedStringKey(prompt)).font(.system(size: 13, weight: .medium)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                                            Spacer(minLength: 4)
                                            Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.migraBlue)
                                        }
                                        .padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                                    }.buttonStyle(.plain).disabled(isStreaming)
                                }
                            }.frame(maxWidth: .infinity, alignment: .leading)
                        }
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: "info.circle.fill").foregroundStyle(Color.migraBlue)
                            VStack(alignment: .leading, spacing: 6) {
                                Text("Ответы готовит AI-провайдер \(config.aiProviderLabel). Вопрос и выбранные поля документов передаются серверу MigraHelp и этому провайдеру. AI может ошибаться; не отправляйте паспортные номера и секретные данные.")
                                    .font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                                if hasAIConsent {
                                    Button("Отозвать согласие на передачу данных") { consentedProvider = "" }
                                        .font(.system(size: 11, weight: .semibold))
                                }
                            }
                        }.padding(12).frame(maxWidth: .infinity, alignment: .leading).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                        if backend.session == nil {
                            Button(action: openProfile) {
                                Label("Войти и начать консультацию", systemImage: "person.crop.circle.fill")
                                    .font(.system(size: 13, weight: .semibold)).frame(maxWidth: .infinity).padding(14)
                                    .background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(.white)
                            }
                        }
                    }.padding(.horizontal, 16).padding(.bottom, 18)
                }
                .onChange(of: messages.count) { _ in
                    if let last = messages.last { withAnimation { proxy.scrollTo(last.id, anchor: .bottom) } }
                }
            }
            if backend.session != nil && !vaultDocuments.isEmpty {
                HStack(spacing: 8) {
                    Menu {
                        Button("Не прикреплять документ") { selectedDocumentID = nil }
                        ForEach(vaultDocuments) { document in
                            Button(document.name) { selectedDocumentID = document.id }
                        }
                    } label: {
                        if let selectedDocumentName {
                            Label(selectedDocumentName, systemImage: "paperclip")
                                .font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                                .padding(.horizontal, 11).padding(.vertical, 7).background(Color.migraBlue.opacity(0.08), in: Capsule())
                        } else {
                            Label("Добавить документ", systemImage: "paperclip")
                            .font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            .padding(.horizontal, 11).padding(.vertical, 7).background(Color.migraBlue.opacity(0.08), in: Capsule())
                        }
                    }
                    if selectedDocumentID != nil {
                        Text("Передаются только распознанные поля").font(.system(size: 10)).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }.padding(.horizontal, 16).padding(.top, 8).background(Color.card)
            }
            HStack(spacing: 10) {
                TextField("Напишите ваш вопрос…", text: $draft, axis: .vertical)
                    .lineLimit(1...4).font(.system(size: 15)).padding(.horizontal, 15).padding(.vertical, 12)
                    .background(Color.canvas, in: RoundedRectangle(cornerRadius: 22)).onSubmit(sendMessage)
                    .disabled(isStreaming || backend.session == nil)
                Button(action: sendMessage) {
                    if isStreaming { ProgressView().tint(.white).frame(width: 44, height: 44).background(Color.migraBlue, in: Circle()) }
                    else { Image(systemName: "arrow.up").font(.system(size: 16, weight: .bold)).foregroundStyle(.white).frame(width: 44, height: 44).background(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? Color.gray.opacity(0.45) : Color.migraBlue, in: Circle()) }
                }
                .disabled(isStreaming || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || backend.session == nil)
                .accessibilityLabel("Отправить")
            }.padding(.horizontal, 16).padding(.vertical, 10).background(Color.card)
        }
        .background(Color.canvas)
        .onAppear { refreshVaultDocuments() }
        .onChange(of: backend.session?.userID) { _ in
            // A different (or no) account must not reuse the previous account's conversation.
            conversationID = ""
            messages = [ChatMessage(sender: .assistant, text: appLocalized("Новый диалог. Чем помочь?"))]
            refreshVaultDocuments()
        }
        .sheet(isPresented: $showHistory) {
            ConversationHistorySheet { identifier, storedMessages in
                conversationID = identifier.uuidString
                messages = storedMessages.filter { $0.role == "user" || $0.role == "assistant" }.map {
                    ChatMessage(sender: $0.role == "user" ? .user : .assistant, text: $0.content)
                }
                if messages.isEmpty { messages = [ChatMessage(sender: .assistant, text: appLocalized("В этом диалоге пока нет сообщений."))] }
            }
        }
        .sheet(isPresented: $showPaywall) { PaywallView() }
        .sheet(isPresented: $showConsent) {
            AIConsentSheet(providerLabel: config.aiProviderLabel, onAllow: {
                consentedProvider = config.aiProvider?.id ?? ""
                showConsent = false
                if let pendingPrompt { draft = pendingPrompt; self.pendingPrompt = nil; sendMessage() }
            }, onDecline: { showConsent = false; pendingPrompt = nil })
        }
        .confirmationDialog("Что не так с ответом?", isPresented: Binding(get: { messageToReport != nil }, set: { if !$0 { messageToReport = nil } }), titleVisibility: .visible) {
            Button("Неточная информация") { report("inaccurate") }
            Button("Оскорбительный контент") { report("offensive") }
            Button("Опасный совет") { report("unsafe") }
            Button("Другое") { report("other") }
            Button("Отмена", role: .cancel) { messageToReport = nil }
        } message: { Text("Жалоба и текст ответа будут отправлены команде MigraHelp для проверки.") }
        .alert("Спасибо за сигнал", isPresented: $reportThanks) { Button("Готово", role: .cancel) {} } message: {
            Text("Мы проверим ответ и улучшим MigraAI.")
        }
        .confirmationDialog("Начать новый диалог?", isPresented: $showNewChatAlert) {
            Button("Новый чат", role: .destructive) { conversationID = ""; messages = [ChatMessage(sender: .assistant, text: appLocalized("Новый диалог. Чем помочь?"))] }
        }
        .alert("MigraAI", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
            Button("Понятно", role: .cancel) { errorMessage = nil }
        } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
    }

    private func sendMessage() {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !isStreaming, backend.session != nil else { return }
        guard config.aiProvider != nil else {
            // The consent must name the real provider, so load the server configuration first.
            Task {
                await config.refresh()
                if config.aiProvider != nil { sendMessage() }
                else { errorMessage = "MigraAI временно недоступен. Попробуйте позже." }
            }
            return
        }
        guard hasAIConsent else { pendingPrompt = text; showConsent = true; return }
        messages.append(ChatMessage(sender: .user, text: text))
        let answer = ChatMessage(sender: .assistant, text: "")
        messages.append(answer)
        draft = ""
        isStreaming = true
        Task {
            do {
                try await backend.streamAI(message: text, conversationID: conversationID.isEmpty ? nil : conversationID,
                    documentIDs: selectedDocumentID.map { [$0] } ?? [],
                    onConversation: { identifier in DispatchQueue.main.async { conversationID = identifier } },
                    onDelta: { delta in DispatchQueue.main.async {
                        guard let index = messages.firstIndex(where: { $0.id == answer.id }) else { return }
                        messages[index].text += delta
                    } })
                DispatchQueue.main.async { isStreaming = false }
            } catch {
                DispatchQueue.main.async {
                    isStreaming = false
                    if let index = messages.firstIndex(where: { $0.id == answer.id }) {
                        if case BackendError.server(let detail) = error {
                            messages[index].text = appLocalized(detail)
                            // Free plan: 5 questions a month. Offer Premium when it can be purchased.
                            if detail.contains("Лимит AI-запросов") && PremiumAccess.shared.canPurchase { showPaywall = true }
                        }
                        else { messages[index].text = appLocalized("Не удалось получить ответ. Проверьте подключение и попробуйте снова.") }
                    }
                }
            }
        }
    }

    private func report(_ reason: String) {
        guard let text = messageToReport else { return }
        messageToReport = nil
        Task {
            do {
                try await backend.reportAIMessage(conversationID: conversationID.isEmpty ? nil : conversationID, content: text, reason: reason)
                await MainActor.run { reportThanks = true }
            } catch { await MainActor.run { errorMessage = error.localizedDescription } }
        }
    }

    private var selectedDocumentName: String? {
        guard let selectedDocumentID else { return nil }
        return vaultDocuments.first(where: { $0.id == selectedDocumentID })?.name
    }

    private func refreshVaultDocuments() {
        guard backend.session != nil else { vaultDocuments = []; selectedDocumentID = nil; return }
        Task {
            vaultDocuments = (try? await backend.fetchDocuments()) ?? []
            if let selectedDocumentID, !vaultDocuments.contains(where: { $0.id == selectedDocumentID }) {
                self.selectedDocumentID = nil
            }
        }
    }
}

private struct ConversationHistorySheet: View {
    let onSelect: (UUID, [StoredChatMessage]) -> Void
    @Environment(\.dismiss) private var dismiss
    @StateObject private var backend = SupabaseService.shared
    @State private var conversations: [ConversationSummary] = []
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Group {
                if isLoading { ProgressView("Загружаю историю…") }
                else if conversations.isEmpty { ContentUnavailableViewCompat() }
                else {
                    List(conversations) { item in
                        Button {
                            Task {
                                do { let history = try await backend.fetchConversationMessages(id: item.id); onSelect(item.id, history); dismiss() }
                                catch { errorMessage = error.localizedDescription }
                            }
                        } label: {
                            VStack(alignment: .leading, spacing: 5) {
                                Text(item.title).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink).lineLimit(2)
                                Text(item.updatedAt.formatted(.dateTime.day().month(.abbreviated).hour().minute())).font(.system(size: 11)).foregroundStyle(.secondary)
                            }.padding(.vertical, 4)
                        }
                    }.listStyle(.insetGrouped)
                }
            }
            .navigationTitle("История диалогов")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .task {
                guard backend.session != nil else { isLoading = false; return }
                do { conversations = try await backend.fetchConversations() }
                catch { errorMessage = error.localizedDescription }
                isLoading = false
            }
            .alert("История диалогов", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }.presentationDetents([.medium, .large])
    }
}

private struct ContentUnavailableViewCompat: View {
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: "bubble.left.and.bubble.right").font(.system(size: 28)).foregroundStyle(Color.migraBlue)
            Text("История пока пуста").font(.system(size: 15, weight: .semibold))
            Text("После консультации диалог появится здесь.").font(.system(size: 12)).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct MessageBubble: View {
    let message: ChatMessage
    let onReport: () -> Void
    private var isUser: Bool { message.sender == .user }
    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            if isUser { Spacer(minLength: 36) }
            if !isUser { Image(systemName: "sparkles").font(.system(size: 12, weight: .bold)).foregroundStyle(.white).frame(width: 27, height: 27).background(Color.migraBlue, in: Circle()) }
            Group {
                if message.text.isEmpty && !isUser { HStack(spacing: 7) { ProgressView(); Text("Ищу информацию…").font(.system(size: 12)).foregroundStyle(.secondary) } }
                else { Text(message.text).font(.system(size: 15)).lineSpacing(4).foregroundStyle(isUser ? .white : Color.ink) }
            }
            .padding(.horizontal, 14).padding(.vertical, 12).background(isUser ? Color.migraBlue : Color.card, in: RoundedRectangle(cornerRadius: 18))
            .textSelection(.enabled)
            .contextMenu {
                if !message.text.isEmpty {
                    Button { UIPasteboard.general.string = message.text } label: { Label("Скопировать", systemImage: "doc.on.doc") }
                    if !isUser { Button(role: .destructive, action: onReport) { Label("Пожаловаться на ответ", systemImage: "exclamationmark.bubble") } }
                }
            }
            if !isUser { Spacer(minLength: 24) }
        }.frame(maxWidth: .infinity)
    }
}

/// Explicit permission before chat content is shared with a third-party AI provider (App Review Guideline 5.1.2(i)).
private struct AIConsentSheet: View {
    let providerLabel: String
    let onAllow: () -> Void
    let onDecline: () -> Void

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Image(systemName: "sparkles").font(.system(size: 26, weight: .semibold)).foregroundStyle(.white)
                        .frame(width: 58, height: 58).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 17))
                    Text("Передача данных AI-провайдеру").font(.system(size: 23, weight: .bold, design: .rounded))
                    Text("Чтобы ответить, MigraAI отправляет данные стороннему AI-провайдеру \(providerLabel).")
                        .font(.system(size: 14)).foregroundStyle(Color.slate)
                    VStack(alignment: .leading, spacing: 12) {
                        row("text.bubble", "Что передаётся", "Текст вопроса, последние сообщения диалога, страна и город из профиля и поля документа, который вы сами прикрепите.")
                        row("building.2", "Кому", "Серверу MigraHelp (Supabase) и \(providerLabel) для генерации ответа.")
                        row("hand.raised", "Чего не передаём", "Номера документов и ФИО из распознанных документов удаляются до отправки.")
                        row("arrow.uturn.backward", "Отзыв", "Согласие можно отозвать в чате в любой момент.")
                    }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
                    Button(action: onAllow) {
                        Text("Разрешить и продолжить").font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                            .frame(maxWidth: .infinity).frame(height: 52).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14))
                    }
                    Button("Не сейчас", action: onDecline).font(.system(size: 15, weight: .semibold)).frame(maxWidth: .infinity)
                }.padding(22)
            }
            .background(Color.canvas.ignoresSafeArea())
        }
        .presentationDetents([.large])
        .interactiveDismissDisabled()
    }

    private func row(_ symbol: String, _ title: LocalizedStringKey, _ detail: LocalizedStringKey) -> some View {
        HStack(alignment: .top, spacing: 11) {
            Image(systemName: symbol).foregroundStyle(Color.migraBlue).frame(width: 22)
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 13, weight: .semibold))
                Text(detail).font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
