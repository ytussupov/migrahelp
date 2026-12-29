import SwiftUI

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
    @State private var messages = [ChatMessage(sender: .assistant, text: "Я MigraAI. Могу помочь с переездом, документами и адаптацией. Ответы носят информационный характер: важные требования проверяйте по официальным источникам.")]
    @State private var isStreaming = false
    @State private var showNewChatAlert = false
    @State private var showHistory = false
    @State private var errorMessage: String?
    @State private var vaultDocuments: [VaultDocument] = []
    @State private var selectedDocumentID: UUID?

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
                        ForEach(messages) { message in MessageBubble(message: message).id(message.id) }
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: "info.circle.fill").foregroundStyle(Color.migraBlue)
                            Text("При отправке вопрос и выбранные поля документов передаются Supabase и Groq для подготовки ответа. AI может ошибаться; не отправляйте паспортные номера и секретные данные.")
                                .font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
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
        .onChange(of: backend.session?.userID) { _ in refreshVaultDocuments() }
        .sheet(isPresented: $showHistory) {
            ConversationHistorySheet { identifier, storedMessages in
                conversationID = identifier.uuidString
                messages = storedMessages.filter { $0.role == "user" || $0.role == "assistant" }.map {
                    ChatMessage(sender: $0.role == "user" ? .user : .assistant, text: $0.content)
                }
                if messages.isEmpty { messages = [ChatMessage(sender: .assistant, text: "В этом диалоге пока нет сообщений.")] }
            }
        }
        .confirmationDialog("Начать новый диалог?", isPresented: $showNewChatAlert) {
            Button("Новый чат", role: .destructive) { conversationID = ""; messages = [ChatMessage(sender: .assistant, text: "Новый диалог. Чем помочь?")] }
        }
        .alert("MigraAI", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
            Button("Понятно", role: .cancel) { errorMessage = nil }
        } message: { Text(errorMessage ?? "") }
    }

    private func sendMessage() {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !isStreaming, backend.session != nil else { return }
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
                        messages[index].text = "Не удалось получить ответ. Проверьте подключение и попробуйте снова."
                    }
                    errorMessage = error.localizedDescription
                }
            }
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
            } message: { Text(errorMessage ?? "") }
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
    private var isUser: Bool { message.sender == .user }
    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            if isUser { Spacer(minLength: 36) }
            if !isUser { Image(systemName: "sparkles").font(.system(size: 12, weight: .bold)).foregroundStyle(.white).frame(width: 27, height: 27).background(Color.migraBlue, in: Circle()) }
            Group {
                if message.text.isEmpty && !isUser { HStack(spacing: 7) { ProgressView(); Text("Ищу информацию…").font(.system(size: 12)).foregroundStyle(.secondary) } }
                else { Text(message.text).font(.system(size: 15)).lineSpacing(4).foregroundStyle(isUser ? .white : Color.ink) }
            }
            .padding(.horizontal, 14).padding(.vertical, 12).background(isUser ? Color.migraBlue : .white, in: RoundedRectangle(cornerRadius: 18))
            if !isUser { Spacer(minLength: 24) }
        }.frame(maxWidth: .infinity)
    }
}
