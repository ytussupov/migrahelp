import SwiftUI
import UniformTypeIdentifiers

struct DocumentVaultView: View {
    @ObservedObject var store: MigraStore
    @State private var showingImporter = false
    @State private var sortByExpiry = true
    @State private var errorMessage: String?
    @State private var isUploading = false
    @StateObject private var backend = SupabaseService.shared
    @ObservedObject private var config = AppConfig.shared

    private var orderedDocuments: [VaultDocument] {
        guard sortByExpiry else { return store.documents }
        return store.documents.sorted { left, right in
            switch (left.expiry, right.expiry) {
            case let (l?, r?): return l < r
            case (_?, nil): return true
            case (nil, _?): return false
            case (nil, nil): return left.name < right.name
            }
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 21) {
                    PageHeader(eyebrow: "Ваши файлы", title: "Сейф документов")
                    HStack(spacing: 12) {
                            Image(systemName: "folder.fill").font(.system(size: 20)).foregroundStyle(.white).frame(width: 46, height: 46).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14))
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Личные документы").font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink)
                            Text(LocalizedStringKey(backend.isConfigured ? "Файлы хранятся в закрытом Supabase Storage" : "Настройте Supabase, чтобы включить защищённую загрузку")).font(.system(size: 10)).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Image(systemName: "checkmark.seal.fill").foregroundStyle(Color.migraMint)
                    }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 17))

                    Button {
                        guard backend.session != nil else { errorMessage = "Войдите в аккаунт на вкладке «Профиль», чтобы включить защищённую загрузку."; return }
                        showingImporter = true
                    } label: {
                        VStack(spacing: 10) {
                            if isUploading { ProgressView() } else { Image(systemName: "arrow.up.doc.fill").font(.system(size: 22)).foregroundStyle(Color.migraBlue) }
                            Text(LocalizedStringKey(isUploading ? "Загрузка в защищённое хранилище…" : "Добавить документ")).font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink)
                            Text("PDF или изображение · приватное хранилище Supabase").font(.system(size: 11)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity).padding(.vertical, 21)
                        .background(Color.card, in: RoundedRectangle(cornerRadius: 18))
                        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color.migraBlue.opacity(0.25), style: StrokeStyle(lineWidth: 1, dash: [6])))
                    }.buttonStyle(.plain)

                    if config.features.documentOCR {
                        HStack(spacing: 9) {
                            Image(systemName: "info.circle.fill").foregroundStyle(Color.amber)
                            Text("AI-распознавание запускается отдельно по вашему запросу. Сверяйте найденные поля с оригиналом.")
                                .font(.system(size: 11)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                        }.padding(12).background(Color.amber.opacity(0.10), in: RoundedRectangle(cornerRadius: 13))
                    }

                    SectionTitle(title: "Мои документы", action: { sortByExpiry.toggle() }, actionTitle: sortByExpiry ? "Недавние" : "По сроку")
                    if orderedDocuments.isEmpty {
                        VStack(spacing: 8) {
                            Image(systemName: "doc.text").font(.system(size: 27)).foregroundStyle(Color.migraBlue)
                            Text("Пока нет документов").font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                            Text("Добавьте паспорт, визу или справку для быстрого доступа.").font(.system(size: 12)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        }.frame(maxWidth: .infinity).padding(24).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
                    } else {
                        VStack(spacing: 10) {
                            ForEach(orderedDocuments) { document in
                                DocumentCard(document: document,
                                    canRecognize: config.features.documentOCR,
                                    canCheckContract: config.features.contractAnalysis,
                                    delete: { delete(document) },
                                    analyze: { try await backend.analyzeDocument(id: document.id) },
                                    analyzeContract: { jurisdiction, type in try await backend.analyzeContract(id: document.id, jurisdiction: jurisdiction, contractType: type) },
                                    loadContractAnalysis: { try await backend.fetchContractAnalysis(documentID: document.id) },
                                    share: { try await backend.createDocumentShare(id: document.id) })
                            }
                        }
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("Полезно добавить").font(.system(size: 16, weight: .bold, design: .rounded))
                        HStack(spacing: 8) {
                            DocumentTypePill(title: "Паспорт", icon: "person.text.rectangle")
                            DocumentTypePill(title: "Виза / ВНЖ", icon: "globe.europe.africa")
                        }
                        HStack(spacing: 8) {
                            DocumentTypePill(title: "ИИН", icon: "number")
                            DocumentTypePill(title: "Договор", icon: "signature")
                        }
                    }
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .fileImporter(isPresented: $showingImporter, allowedContentTypes: [.pdf, .image], allowsMultipleSelection: true, onCompletion: importFiles)
            .onAppear { refreshDocuments() }
            .onChange(of: backend.session?.userID) { userID in
                if userID == nil { store.documents = [] }
                else { refreshDocuments() }
            }
            .alert("Не удалось добавить файл", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
    }

    private func importFiles(_ result: Result<[URL], Error>) {
        switch result {
        case .success(let urls):
            Task { await upload(urls) }
        case .failure(let error):
            errorMessage = error.localizedDescription
        }
    }

    private func refreshDocuments() {
        guard backend.session != nil else { return }
        Task {
            if let documents = try? await backend.fetchDocuments() { store.documents = documents }
        }
    }

    private func upload(_ urls: [URL]) async {
        isUploading = true
        defer { isUploading = false }
        for url in urls {
            let didAccess = url.startAccessingSecurityScopedResource()
            defer { if didAccess { url.stopAccessingSecurityScopedResource() } }
            do {
                let data = try Data(contentsOf: url)
                let fileType = UTType(filenameExtension: url.pathExtension.lowercased())
                let mimeType = fileType?.preferredMIMEType ?? "application/octet-stream"
                let document = try await backend.uploadDocument(data: data, filename: url.lastPathComponent, mimeType: mimeType)
                store.documents.insert(document, at: 0)
            } catch { errorMessage = error.localizedDescription }
        }
    }

    private func delete(_ document: VaultDocument) {
        Task {
            do {
                if document.storagePath != nil { try await backend.deleteDocument(document) }
                store.documents.removeAll { $0.id == document.id }
            } catch { errorMessage = error.localizedDescription }
        }
    }
}

private struct DocumentCard: View {
    let document: VaultDocument
    let canRecognize: Bool
    let canCheckContract: Bool
    let delete: () -> Void
    let analyze: () async throws -> String
    let analyzeContract: (String, String) async throws -> ContractAnalysisReport
    let loadContractAnalysis: () async throws -> ContractAnalysisReport?
    let share: () async throws -> URL
    @State private var showDelete = false
    @State private var showScanConsent = false
    @State private var showScanResult = false
    @State private var scanResult = ""
    @State private var shareURL: URL?
    @State private var actionError: String?
    @State private var isScanning = false
    @State private var showContractAnalyzer = false
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 12) {
                Image(systemName: document.symbol).font(.system(size: 18)).foregroundStyle(Color.migraBlue).frame(width: 43, height: 47).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                VStack(alignment: .leading, spacing: 5) {
                    Text(document.name).font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink).lineLimit(1)
                    Text(LocalizedStringKey(document.kind)).font(.system(size: 11)).foregroundStyle(.secondary)
                    if let expiry = document.expiry {
                        let days = Calendar.current.dateComponents([.day], from: .now, to: expiry).day ?? 0
                        if days < 0 {
                            Label("Срок истёк", systemImage: "calendar.badge.clock").font(.system(size: 10, weight: .medium)).foregroundStyle(Color.amber)
                        } else if days < 120 {
                            Label("Истекает через \(days) дн.", systemImage: "calendar.badge.clock").font(.system(size: 10, weight: .medium)).foregroundStyle(Color.amber)
                        } else {
                            Label("Действует до \(expiry.formatted(.dateTime.day().month(.abbreviated).year()))", systemImage: "calendar.badge.clock").font(.system(size: 10, weight: .medium)).foregroundStyle(Color.amber)
                        }
                    }
                }
                Spacer(minLength: 4)
                Menu {
                    if canCheckContract {
                        Button { showContractAnalyzer = true } label: { Label("Проверить договор", systemImage: "doc.text.magnifyingglass") }
                    }
                    if canRecognize {
                        Button { showScanConsent = true } label: { Label("Распознать поля с AI", systemImage: "viewfinder") }
                    }
                    Button {
                        Task {
                            do { shareURL = try await share() }
                            catch { actionError = error.localizedDescription }
                        }
                    } label: { Label("Создать ссылку на 24 часа", systemImage: "link") }
                    Button(role: .destructive) { showDelete = true } label: { Label("Удалить из списка", systemImage: "trash") }
                } label: { Image(systemName: "ellipsis").font(.system(size: 16, weight: .bold)).foregroundStyle(.secondary).frame(width: 32, height: 40) }
                .accessibilityLabel("Действия с документом")
            }
            if let shareURL {
                ShareLink(item: shareURL) { Label("Поделиться защищённой ссылкой", systemImage: "square.and.arrow.up").font(.system(size: 11, weight: .semibold)) }
                    .tint(Color.migraBlue).padding(.leading, 55)
            }
            if isScanning { HStack(spacing: 8) { ProgressView(); Text("Распознавание…").font(.system(size: 11)).foregroundStyle(.secondary) }.padding(.leading, 55) }
        }
        .padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
        .sheet(isPresented: $showContractAnalyzer) {
            ContractAnalysisSheet(document: document, analyze: analyzeContract, loadExisting: loadContractAnalysis)
        }
        .confirmationDialog("Убрать документ из сейфа?", isPresented: $showDelete) { Button("Убрать", role: .destructive, action: delete) }
        .confirmationDialog("Отправить документ на AI-распознавание?", isPresented: $showScanConsent) {
            Button("Распознать") {
                isScanning = true
                Task {
                    defer { isScanning = false }
                    do { scanResult = try await analyze(); showScanResult = true }
                    catch { actionError = error.localizedDescription }
                }
            }
        } message: { Text("Файл будет временно передан OpenAI для извлечения полей. Проверьте результат по оригиналу. Номер документа не используйте без проверки.") }
        .alert("Поля документа — проверьте по оригиналу", isPresented: $showScanResult) { Button("Готово", role: .cancel) {} } message: { Text(scanResult) }
        .alert("Не удалось выполнить действие", isPresented: Binding(get: { actionError != nil }, set: { if !$0 { actionError = nil } })) {
            Button("Понятно", role: .cancel) { actionError = nil }
        } message: { Text(LocalizedStringKey(actionError ?? "")) }
    }
}

private struct ContractAnalysisSheet: View {
    @Environment(\.dismiss) private var dismiss
    let document: VaultDocument
    let analyze: (String, String) async throws -> ContractAnalysisReport
    let loadExisting: () async throws -> ContractAnalysisReport?
    @State private var jurisdiction = "KZ"
    @State private var contractType = "rental"
    @State private var hasConsent = false
    @State private var isLoadingExisting = true
    @State private var isAnalyzing = false
    @State private var errorMessage: String?
    @State private var report: ContractAnalysisReport?

    private let countries = [("KZ", "Казахстан"), ("RU", "Россия"), ("TR", "Турция"), ("US", "США"), ("CN", "Китай"), ("DE", "Германия"), ("AE", "ОАЭ"), ("ZZ", "Другая страна")]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if let report { reportContent(report) }
                    else { setupContent }
                }
                .padding(20).readableContent()
            }
            .background(Color.canvas)
            .navigationTitle("Проверка договора")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
            .task {
                defer { isLoadingExisting = false }
                report = try? await loadExisting()
                if let report {
                    jurisdiction = report.jurisdiction ?? jurisdiction
                    contractType = report.contractType ?? contractType
                }
            }
            .alert("Не удалось проверить договор", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) { errorMessage = nil }
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
    }

    private var setupContent: some View {
        VStack(alignment: .leading, spacing: 18) {
            VStack(alignment: .leading, spacing: 7) {
                Label("AI-анализ рисков", systemImage: "doc.text.magnifyingglass").font(.system(size: 21, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                Text(document.name).font(.system(size: 13, weight: .medium)).foregroundStyle(.secondary).lineLimit(2)
            }
            Text("Проверим условия оплаты, расторжения, залога, ответственности сторон и неясные формулировки. Выберите страну, право которой указано в договоре.")
                .font(.system(size: 14)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)

            VStack(alignment: .leading, spacing: 8) {
                Text("Страна / юрисдикция").font(.system(size: 12, weight: .semibold)).foregroundStyle(.secondary)
                Menu {
                    ForEach(countries.indices, id: \.self) { index in Button(LocalizedStringKey(countries[index].1)) { jurisdiction = countries[index].0 } }
                } label: {
                    HStack { Text(LocalizedStringKey(countries.first(where: { $0.0 == jurisdiction })?.1 ?? "Выберите страну")); Spacer(); Image(systemName: "chevron.up.chevron.down") }
                        .font(.system(size: 14, weight: .medium)).foregroundStyle(Color.ink).padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 13))
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                Text("Тип договора").font(.system(size: 12, weight: .semibold)).foregroundStyle(.secondary)
                Picker("Тип договора", selection: $contractType) {
                    Text("Аренда жилья").tag("rental")
                    Text("Трудовой договор").tag("employment")
                    Text("Другой договор").tag("other")
                }.pickerStyle(.segmented)
            }

            VStack(alignment: .leading, spacing: 8) {
                Label("Приватность", systemImage: "lock.shield.fill").font(.system(size: 13, weight: .bold)).foregroundStyle(Color.ink)
                Text("Файл и извлечённый текст передаются AI-провайдеру для анализа с отключённым сохранением в истории API. Провайдер может обрабатывать запросы по своей политике. MigraHelp сохраняет структурированный отчёт, но не текст договора. Удаление документа удалит и отчёты.")
                    .font(.system(size: 12)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                Text("Это информационная проверка, а не юридическое заключение. Источники показываются только при наличии проверенных материалов для выбранной страны.")
                    .font(.system(size: 12, weight: .medium)).foregroundStyle(Color.amber).fixedSize(horizontal: false, vertical: true)
            }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 15))

            Toggle(isOn: $hasConsent) {
                Text("Согласен(на) передать договор для AI-анализа").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.ink)
            }.tint(Color.migraBlue)

            Button(action: startAnalysis) {
                HStack(spacing: 8) {
                    if isAnalyzing || isLoadingExisting { ProgressView().tint(.white) }
                    Text(LocalizedStringKey(isLoadingExisting ? "Проверяем сохранённый отчёт…" : isAnalyzing ? "Анализируем условия…" : "Проверить договор"))
                }
                .font(.system(size: 15, weight: .bold)).foregroundStyle(.white).frame(maxWidth: .infinity).padding(.vertical, 15)
                .background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14))
            }.disabled(!hasConsent || isAnalyzing || isLoadingExisting)
        }
    }

    @ViewBuilder private func reportContent(_ report: ContractAnalysisReport) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(spacing: 12) {
                Image(systemName: report.overallRisk == "high" ? "exclamationmark.triangle.fill" : "checkmark.shield.fill")
                    .foregroundStyle(report.overallRisk == "high" ? Color.red : Color.migraBlue).font(.system(size: 22))
                VStack(alignment: .leading, spacing: 3) {
                    Text(LocalizedStringKey(riskTitle(report.overallRisk))).font(.system(size: 16, weight: .bold)).foregroundStyle(Color.ink)
                    Text("Отчёт · \(report.analyzedAt.formatted(.dateTime.day().month(.abbreviated).hour().minute()))").font(.system(size: 11)).foregroundStyle(.secondary)
                }
                Spacer()
                Button { self.report = nil } label: { Image(systemName: "arrow.clockwise").foregroundStyle(Color.migraBlue) }.accessibilityLabel("Запустить новый анализ")
            }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 15))

            Text(report.executiveSummary).font(.system(size: 14)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)

            if report.findings.isEmpty {
                Label("Отдельные риски не выявлены автоматической проверкой", systemImage: "info.circle.fill")
                    .font(.system(size: 13, weight: .medium)).foregroundStyle(Color.amber).padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
            }
            ForEach(report.findings) { finding in
                VStack(alignment: .leading, spacing: 9) {
                    HStack(alignment: .top, spacing: 8) {
                        Circle().fill(severityColor(finding.severity)).frame(width: 9, height: 9).padding(.top, 5)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(finding.title).font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                            HStack(spacing: 4) {
                                Text(LocalizedStringKey(severityTitle(finding.severity)))
                                if let page = finding.page { Text("· стр. \(page)") }
                            }.font(.system(size: 10, weight: .semibold)).foregroundStyle(severityColor(finding.severity))
                        }
                        Spacer()
                    }
                    if let quote = finding.quote, !quote.isEmpty {
                        Text("«\(quote)»").font(.system(size: 12).italic()).foregroundStyle(.secondary).padding(.leading, 17)
                    }
                    Text(finding.explanation).font(.system(size: 12)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true).padding(.leading, 17)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Что обсудить").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.migraBlue)
                        Text(finding.recommendation).font(.system(size: 12)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                    }.padding(10).background(Color.migraBlue.opacity(0.06), in: RoundedRectangle(cornerRadius: 10)).padding(.leading, 17)
                }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
            }

            if !report.citations.isEmpty {
                VStack(alignment: .leading, spacing: 9) {
                    Text("Источники").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                    ForEach(report.citations) { citation in
                        // Citation URLs come from the AI report; a malformed one must not crash the sheet.
                        if let url = URL(string: citation.url) {
                            Link(destination: url) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(citation.title).font(.system(size: 12, weight: .semibold))
                                    Text(citation.url).font(.system(size: 10)).lineLimit(2)
                                }.frame(maxWidth: .infinity, alignment: .leading)
                            }.tint(Color.migraBlue)
                        } else {
                            Text(citation.title).font(.system(size: 12, weight: .semibold)).frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
            } else {
                Text("Для выбранной страны нет проверенных правовых источников в базе. Замечания являются общими и не подтверждают нарушение местного закона.")
                    .font(.system(size: 12, weight: .medium)).foregroundStyle(Color.amber).padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 13))
            }

            ForEach(report.limitations, id: \.self) { limitation in
                Label(limitation, systemImage: "info.circle").font(.system(size: 11)).foregroundStyle(.secondary)
            }
            if report.seekProfessionalReview {
                Label("Перед подписанием спорного договора рассмотрите консультацию местного юриста.", systemImage: "person.fill.questionmark")
                    .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.amber).padding(13).background(Color.amber.opacity(0.10), in: RoundedRectangle(cornerRadius: 13))
            }
            Text("Автоматический анализ может ошибаться и не заменяет консультацию квалифицированного юриста.")
                .font(.system(size: 10)).foregroundStyle(.secondary)
        }
    }

    private func startAnalysis() {
        isAnalyzing = true
        Task {
            defer { isAnalyzing = false }
            do { report = try await analyze(jurisdiction, contractType) }
            catch { errorMessage = error.localizedDescription }
        }
    }

    private func riskTitle(_ risk: String) -> String {
        switch risk { case "high": return "Нужна внимательная проверка"; case "medium": return "Есть условия для обсуждения"; case "low": return "Явных рисков не обнаружено"; default: return "Оценка ограничена" }
    }
    private func severityTitle(_ severity: String) -> String {
        switch severity { case "high": return "Высокое внимание"; case "medium": return "Проверьте условие"; default: return "Низкий риск" }
    }
    private func severityColor(_ severity: String) -> Color {
        switch severity { case "high": return .red; case "medium": return .orange; default: return Color.migraMint }
    }
}

private struct DocumentTypePill: View {
    let title: String
    let icon: String
    var body: some View {
        Label(LocalizedStringKey(title), systemImage: icon).font(.system(size: 11, weight: .medium)).foregroundStyle(Color.ink)
            .frame(maxWidth: .infinity).padding(.vertical, 12).background(Color.card, in: RoundedRectangle(cornerRadius: 12))
    }
}
