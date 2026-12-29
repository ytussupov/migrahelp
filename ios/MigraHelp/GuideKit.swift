import SwiftUI

// MARK: - Visual building blocks shared by the daily-life modules

extension View {
    /// Keeps text columns readable on iPad and in landscape: max 820 pt, centered.
    func readableContent() -> some View {
        frame(maxWidth: 820).frame(maxWidth: .infinity)
    }
}

struct ModuleTheme {
    let tint: Color
    let secondary: Color
    let symbol: String

    var gradient: LinearGradient {
        LinearGradient(colors: [tint, secondary], startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    static let health = ModuleTheme(tint: Color(red: 0.86, green: 0.25, blue: 0.36), secondary: Color(red: 0.96, green: 0.47, blue: 0.42), symbol: "cross.case.fill")
    static let work = ModuleTheme(tint: Color(red: 0.13, green: 0.47, blue: 0.86), secondary: Color(red: 0.29, green: 0.70, blue: 0.95), symbol: "briefcase.fill")
    static let family = ModuleTheme(tint: Color(red: 0.95, green: 0.55, blue: 0.13), secondary: Color(red: 0.98, green: 0.74, blue: 0.30), symbol: "figure.and.child.holdinghands")
    static let language = ModuleTheme(tint: Color(red: 0.45, green: 0.30, blue: 0.85), secondary: Color(red: 0.66, green: 0.48, blue: 0.98), symbol: "character.bubble.fill")
    static let auto = ModuleTheme(tint: Color(red: 0.08, green: 0.56, blue: 0.50), secondary: Color(red: 0.24, green: 0.76, blue: 0.62), symbol: "car.fill")
}

/// Large gradient header at the top of a module screen.
struct ModuleHero: View {
    let theme: ModuleTheme
    let eyebrow: LocalizedStringKey
    let title: LocalizedStringKey
    let subtitle: LocalizedStringKey

    var body: some View {
        ZStack(alignment: .topTrailing) {
            VStack(alignment: .leading, spacing: 8) {
                Text(eyebrow).textCase(.uppercase).font(.system(size: 11, weight: .bold, design: .rounded)).tracking(1.1)
                    .foregroundStyle(.white.opacity(0.85))
                Text(title).font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(.white)
                Text(subtitle).font(.system(size: 13)).foregroundStyle(.white.opacity(0.9)).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(20).padding(.trailing, 50)
            Image(systemName: theme.symbol).font(.system(size: 64, weight: .semibold))
                .foregroundStyle(.white.opacity(0.18)).padding(14).accessibilityHidden(true)
        }
        .background(theme.gradient, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .shadow(color: theme.tint.opacity(0.25), radius: 16, y: 8)
    }
}

/// A tappable row inside a module (guide, tool, directory).
struct ModuleRow: View {
    let symbol: String
    let tint: Color
    let title: LocalizedStringKey
    let detail: LocalizedStringKey
    var badge: String? = nil

    var body: some View {
        HStack(spacing: 13) {
            Image(systemName: symbol).font(.system(size: 17, weight: .semibold)).foregroundStyle(tint)
                .frame(width: 44, height: 44).background(tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                Text(detail).font(.system(size: 12)).foregroundStyle(Color.slate).multilineTextAlignment(.leading)
            }
            Spacer(minLength: 4)
            if let badge {
                Text(badge).font(.system(size: 11, weight: .bold, design: .rounded)).foregroundStyle(tint)
                    .padding(.horizontal, 8).padding(.vertical, 4).background(tint.opacity(0.12), in: Capsule())
            }
            Image(systemName: "chevron.right").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.slate.opacity(0.6))
        }
        .padding(12)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .contentShape(Rectangle())
    }
}

/// Amber caution card used for legal/medical disclaimers.
struct NoticeCard: View {
    let text: LocalizedStringKey
    var symbol = "exclamationmark.shield.fill"
    var tint = Color.amber

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: symbol).foregroundStyle(tint)
            Text(text).font(.system(size: 12)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(13)
        .background(tint.opacity(0.10), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
    }
}

// MARK: - Guides

struct GuideLink: Identifiable {
    let title: LocalizedStringKey
    let url: URL
    var id: String { url.absoluteString }
}

struct GuideStep: Identifiable {
    let id: String
    let title: String
    let detail: String
    var checklist: [String] = []
}

struct Guide: Identifiable {
    let id: String
    let theme: ModuleTheme
    let symbol: String
    let title: String
    let summary: String
    let steps: [GuideStep]
    let links: [GuideLink]
    /// Disclaimer shown under the guide; nil keeps the Kazakhstan notice (mentions ЦОН).
    var notice: String? = nil
}

/// Step-by-step guide with a checklist; progress is stored only on this device.
struct GuideDetailView: View {
    let guide: Guide
    @AppStorage("migrahelp.guides.progress") private var storedProgress = "[]"

    private var completed: Set<String> {
        guard let data = storedProgress.data(using: .utf8), let ids = try? JSONDecoder().decode([String].self, from: data) else { return [] }
        return Set(ids)
    }
    private var doneCount: Int { guide.steps.filter { completed.contains(key($0)) }.count }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 12) {
                        Image(systemName: guide.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                            .frame(width: 48, height: 48).background(guide.theme.gradient, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                        VStack(alignment: .leading, spacing: 3) {
                            Text(LocalizedStringKey(guide.title)).font(.system(size: 20, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                            Text("Выполнено: \(doneCount) из \(guide.steps.count)").font(.system(size: 12, weight: .medium)).foregroundStyle(Color.slate)
                        }
                    }
                    ProgressView(value: guide.steps.isEmpty ? 0 : Double(doneCount) / Double(guide.steps.count)).tint(guide.theme.tint)
                    Text(LocalizedStringKey(guide.summary)).font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                }
                .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))

                ForEach(Array(guide.steps.enumerated()), id: \.element.id) { index, step in
                    stepCard(step, number: index + 1)
                }

                if !guide.links.isEmpty {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Официальные источники").font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        ForEach(guide.links) { link in
                            Link(destination: link.url) {
                                HStack {
                                    Image(systemName: "checkmark.seal.fill").foregroundStyle(guide.theme.tint)
                                    Text(link.title).font(.system(size: 13, weight: .semibold)).multilineTextAlignment(.leading)
                                    Spacer()
                                    Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold))
                                }.foregroundStyle(Color.ink)
                            }
                        }
                    }
                    .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                NoticeCard(text: guide.notice.map { LocalizedStringKey($0) } ?? "Требования и сроки меняются и зависят от гражданства и статуса. Перед подачей проверьте их на официальных сайтах или в ЦОН. Это справочная информация, а не юридическая консультация.")
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle(LocalizedStringKey(guide.title))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func stepCard(_ step: GuideStep, number: Int) -> some View {
        let isDone = completed.contains(key(step))
        return VStack(alignment: .leading, spacing: 10) {
            Button { toggle(step) } label: {
                HStack(alignment: .top, spacing: 12) {
                    ZStack {
                        Circle().fill(isDone ? guide.theme.tint : guide.theme.tint.opacity(0.12)).frame(width: 30, height: 30)
                        if isDone { Image(systemName: "checkmark").font(.system(size: 13, weight: .bold)).foregroundStyle(.white) }
                        else { Text("\(number)").font(.system(size: 13, weight: .bold, design: .rounded)).foregroundStyle(guide.theme.tint) }
                    }
                    VStack(alignment: .leading, spacing: 5) {
                        Text(LocalizedStringKey(step.title)).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                            .strikethrough(isDone, color: Color.slate).multilineTextAlignment(.leading)
                        Text(LocalizedStringKey(step.detail)).font(.system(size: 13)).foregroundStyle(Color.slate)
                            .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 0)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(LocalizedStringKey(step.title)))
            .accessibilityValue(Text(isDone ? "Выполнено" : "Не выполнено"))
            .accessibilityHint(Text("Нажмите, чтобы отметить шаг"))
            if !step.checklist.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(step.checklist, id: \.self) { item in
                        Label { Text(LocalizedStringKey(item)).font(.system(size: 12)).foregroundStyle(Color.ink) }
                            icon: { Image(systemName: "doc.text").font(.system(size: 11)).foregroundStyle(guide.theme.tint) }
                    }
                }
                .padding(12).frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.canvas, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .padding(.leading, 42)
            }
        }
        .padding(14)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .animation(.easeInOut(duration: 0.18), value: isDone)
    }

    private func key(_ step: GuideStep) -> String { "\(guide.id).\(step.id)" }

    private func toggle(_ step: GuideStep) {
        var ids = completed
        if ids.contains(key(step)) { ids.remove(key(step)) } else { ids.insert(key(step)) }
        if let data = try? JSONEncoder().encode(ids.sorted()), let text = String(data: data, encoding: .utf8) { storedProgress = text }
        UISelectionFeedbackGenerator().selectionChanged()
    }
}

// MARK: - Partner offers (B2B)

/// Partner offers for a module. Always labelled as partner content; hidden when there are none.
struct PartnerOffersSection: View {
    let module: String
    let tint: Color
    @State private var offers: [PartnerOffer] = []
    @AppStorage("migrahelp.language") private var language = "ru"
    @Environment(\.openURL) private var openURL

    var body: some View {
        Group {
            if !offers.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("Предложения партнёров").font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
                        Spacer()
                        Text("Реклама").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.slate)
                            .padding(.horizontal, 7).padding(.vertical, 3).background(Color.slate.opacity(0.12), in: Capsule())
                    }
                    ForEach(offers) { offer in
                        Button { open(offer) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(offer.partnerName).font(.system(size: 11, weight: .semibold)).foregroundStyle(tint)
                                Text(offer.localized(offer.title, language: language)).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                                let description = offer.localized(offer.description, language: language)
                                if !description.isEmpty { Text(description).font(.system(size: 12)).foregroundStyle(Color.slate) }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }.buttonStyle(.plain)
                    }
                    Text("MigraHelp может получать вознаграждение от партнёров. Условия услуг определяет партнёр.")
                        .font(.system(size: 10)).foregroundStyle(Color.slate)
                }
            }
        }
        .task { offers = (try? await SupabaseService.shared.fetchPartnerOffers(module: module)) ?? [] }
    }

    private func open(_ offer: PartnerOffer) {
        guard let url = URL(string: offer.url), url.scheme == "https" else { return }
        Task { await SupabaseService.shared.logPartnerClick(offerID: offer.id) }
        openURL(url)
    }
}

/// Loading / error placeholder for remote reference lists.
struct LoadStateView: View {
    let isLoading: Bool
    let error: String?
    let retry: () -> Void

    var body: some View {
        if isLoading {
            ProgressView().frame(maxWidth: .infinity).padding(28)
        } else if error != nil {
            VStack(spacing: 10) {
                Image(systemName: "wifi.exclamationmark").font(.system(size: 26)).foregroundStyle(Color.slate)
                Text("Не удалось загрузить данные. Проверьте интернет.").font(.system(size: 13)).foregroundStyle(Color.slate).multilineTextAlignment(.center)
                Button("Повторить", action: retry).font(.system(size: 14, weight: .semibold))
            }
            .frame(maxWidth: .infinity).padding(24)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
    }
}
