import SwiftUI

struct PlaceReview: Decodable, Identifiable {
    let id: UUID
    let ownerID: UUID
    let rating: Int
    let languages: [String]
    let body: String
    let status: String
    let createdAt: Date

    enum CodingKeys: String, CodingKey {
        case id, rating, languages, body, status, ownerID = "owner_id", createdAt = "created_at"
    }
}

enum ReviewLanguage: String, CaseIterable, Identifiable {
    case ru, kk, en, zh, tr, uz, ky, tg
    var id: String { rawValue }
    var title: LocalizedStringKey {
        switch self {
        case .ru: return "Русский"
        case .kk: return "Казахский"
        case .en: return "Английский"
        case .zh: return "Китайский"
        case .tr: return "Турецкий"
        case .uz: return "Узбекский"
        case .ky: return "Кыргызский"
        case .tg: return "Таджикский"
        }
    }
}

/// Community reviews of a map place. Pre-moderated: only approved reviews are public; users can report
/// a review and hide all reviews from an author on their device (App Review Guideline 1.2).
struct PlaceReviewsSection: View {
    let placeKey: String
    let placeName: String
    @ObservedObject private var backend = SupabaseService.shared
    @AppStorage("migrahelp.reviews.blocked") private var blockedAuthors = ""
    @State private var reviews: [PlaceReview] = []
    @State private var showComposer = false
    @State private var reviewToReport: PlaceReview?
    @State private var notice: String?
    @State private var showAuth = false

    private var visible: [PlaceReview] { reviews.filter { !blockedAuthors.contains($0.ownerID.uuidString) } }
    private var approved: [PlaceReview] { visible.filter { $0.status == "approved" } }
    private var languageCounts: [(ReviewLanguage, Int)] {
        ReviewLanguage.allCases.map { language in (language, approved.filter { $0.languages.contains(language.rawValue) }.count) }
            .filter { $0.1 > 0 }.sorted { $0.1 > $1.1 }
    }
    private var averageRating: Double? {
        approved.isEmpty ? nil : Double(approved.map(\.rating).reduce(0, +)) / Double(approved.count)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Отзывы").font(.system(size: 16, weight: .bold, design: .rounded))
                if let averageRating {
                    Label(String(format: "%.1f", averageRating), systemImage: "star.fill").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.amber)
                }
                Spacer()
                Button { if backend.session == nil { showAuth = true } else { showComposer = true } } label: {
                    Label("Оставить отзыв", systemImage: "square.and.pencil").font(.system(size: 13, weight: .semibold))
                }
            }
            if !languageCounts.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Здесь говорят на языках:").font(.system(size: 12)).foregroundStyle(Color.slate)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(languageCounts, id: \.0) { item in
                                Text(item.0.title).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.indigo)
                                    .padding(.horizontal, 9).padding(.vertical, 5).background(Color.indigo.opacity(0.1), in: Capsule())
                            }
                        }
                    }
                }
            }
            if visible.isEmpty {
                Text("Отзывов пока нет. Расскажите, как вас приняли и на каком языке там говорят.").font(.system(size: 12)).foregroundStyle(Color.slate)
            }
            ForEach(visible) { review in reviewRow(review) }
        }
        .task(id: placeKey) { await load() }
        .sheet(isPresented: $showComposer) {
            ReviewComposer(placeKey: placeKey, placeName: placeName) { Task { await load() } }
        }
        .sheet(isPresented: $showAuth) { AuthView() }
        .confirmationDialog("Пожаловаться на отзыв", isPresented: Binding(get: { reviewToReport != nil }, set: { if !$0 { reviewToReport = nil } }), titleVisibility: .visible) {
            Button("Оскорбительный") { report("offensive") }
            Button("Спам или реклама") { report("spam") }
            Button("Ложная информация") { report("false") }
            Button("Личные данные") { report("personal_data") }
            Button("Отмена", role: .cancel) { reviewToReport = nil }
        }
        .alert("Отзывы", isPresented: Binding(get: { notice != nil }, set: { if !$0 { notice = nil } })) {
            Button("Понятно", role: .cancel) { notice = nil }
        } message: { Text(LocalizedStringKey(notice ?? "")) }
    }

    private func reviewRow(_ review: PlaceReview) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 2) {
                ForEach(1...5, id: \.self) { star in
                    Image(systemName: star <= review.rating ? "star.fill" : "star").font(.system(size: 11)).foregroundStyle(Color.amber)
                }
                if review.status == "pending" {
                    Text("На модерации").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.slate)
                        .padding(.horizontal, 6).padding(.vertical, 2).background(Color.slate.opacity(0.12), in: Capsule()).padding(.leading, 6)
                }
                Spacer()
                Text(review.createdAt.formatted(date: .abbreviated, time: .omitted)).font(.system(size: 10)).foregroundStyle(Color.slate)
                if review.ownerID != backend.session?.userID {
                    Menu {
                        Button { reviewToReport = review } label: { Label("Пожаловаться", systemImage: "flag") }
                        Button(role: .destructive) { blockAuthor(review.ownerID) } label: { Label("Скрыть отзывы автора", systemImage: "eye.slash") }
                    } label: { Image(systemName: "ellipsis").frame(width: 28, height: 24).foregroundStyle(Color.slate) }
                    .accessibilityLabel("Действия с отзывом")
                }
            }
            if !review.body.isEmpty { Text(review.body).font(.system(size: 13)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true) }
        }
        .padding(12).background(Color.canvas, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    @MainActor private func load() async {
        let key = placeKey.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? placeKey
        guard let data = try? await backend.publicRequest(path: "rest/v1/place_reviews?place_key=eq.\(key)&select=id,owner_id,rating,languages,body,status,created_at&order=created_at.desc&limit=50") else { return }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let value = try decoder.singleValueContainer().decode(String.self)
            let formatter = ISO8601DateFormatter()
            formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            return formatter.date(from: value) ?? ISO8601DateFormatter().date(from: value) ?? .now
        }
        reviews = (try? decoder.decode([PlaceReview].self, from: data)) ?? []
    }

    private func report(_ reason: String) {
        guard let review = reviewToReport else { return }
        reviewToReport = nil
        guard backend.session != nil else { showAuth = true; return }
        Task { @MainActor in
            do {
                _ = try await backend.publicPost(path: "rest/v1/review_reports", body: ["review_id": review.id.uuidString, "reason": reason], prefer: "return=minimal")
                notice = "Спасибо! Модератор проверит отзыв."
            } catch { notice = "Жалоба уже отправлена или не удалось связаться с сервером." }
        }
    }

    private func blockAuthor(_ id: UUID) {
        blockedAuthors += (blockedAuthors.isEmpty ? "" : ",") + id.uuidString
        notice = "Отзывы этого автора скрыты на вашем устройстве."
    }
}

private struct ReviewComposer: View {
    let placeKey: String
    let placeName: String
    let onSaved: () -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var rating = 5
    @State private var languages: Set<ReviewLanguage> = []
    @State private var text = ""
    @State private var isSaving = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Оценка") {
                    HStack {
                        ForEach(1...5, id: \.self) { star in
                            Button { rating = star } label: {
                                Image(systemName: star <= rating ? "star.fill" : "star").font(.system(size: 26)).foregroundStyle(Color.amber)
                            }.buttonStyle(.plain)
                            .accessibilityLabel(Text("Оценка")).accessibilityValue(Text("\(star)"))
                            .accessibilityAddTraits(star == rating ? .isSelected : [])
                        }
                    }
                }
                Section("На каких языках с вами говорили") {
                    ForEach(ReviewLanguage.allCases) { language in
                        Button {
                            if languages.contains(language) { languages.remove(language) } else { languages.insert(language) }
                        } label: {
                            HStack { Text(language.title).foregroundStyle(Color.ink); Spacer(); if languages.contains(language) { Image(systemName: "checkmark").foregroundStyle(Color.indigo) } }
                        }
                    }
                }
                Section {
                    TextField("Как вас приняли, сколько ждали, что посоветуете", text: $text, axis: .vertical).lineLimit(3...8)
                } footer: {
                    Text("Отзыв появится после проверки модератором. Не указывайте личные данные, номера документов и оскорбления.")
                }
            }
            .navigationTitle(placeName).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .navigationBarTrailing) { Button(isSaving ? "Отправляем…" : "Отправить", action: save).disabled(isSaving) }
            }
            .alert("Не удалось отправить", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
                Button("Понятно", role: .cancel) {}
            } message: { Text(LocalizedStringKey(errorMessage ?? "")) }
        }
    }

    private func save() {
        isSaving = true
        let body: [String: Any] = ["place_key": String(placeKey.prefix(200)), "place_name": String(placeName.prefix(200)),
                                   "rating": rating, "languages": languages.map(\.rawValue), "body": String(text.prefix(1000))]
        Task { @MainActor in
            defer { isSaving = false }
            do {
                _ = try await SupabaseService.shared.publicPost(path: "rest/v1/place_reviews", body: body, prefer: "return=minimal")
                onSaved(); dismiss()
            } catch { errorMessage = "Вы уже оставляли отзыв об этом месте, или нет соединения." }
        }
    }
}
