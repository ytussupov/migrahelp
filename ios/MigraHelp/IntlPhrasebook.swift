import AVFoundation
import SwiftUI

/// Offline phrasebooks for international destinations; data lives in IntlPhrasebookData.swift (same as web data/intlPhrasesData.ts).
enum IntlPhraseCategory: String, CaseIterable, Identifiable {
    case docs, housing, health, bank, work, transport, shopping, emergency
    var id: String { rawValue }

    var title: LocalizedStringKey {
        switch self {
        case .docs: return "Документы"
        case .housing: return "Жильё"
        case .health: return "Врач и аптека"
        case .bank: return "Банк и деньги"
        case .work: return "Работа"
        case .transport: return "Транспорт"
        case .shopping: return "Покупки и услуги"
        case .emergency: return "Экстренные случаи"
        }
    }

    var symbol: String {
        switch self {
        case .docs: return "doc.text.fill"
        case .housing: return "house.fill"
        case .health: return "cross.case.fill"
        case .bank: return "creditcard.fill"
        case .work: return "briefcase.fill"
        case .transport: return "tram.fill"
        case .shopping: return "cart.fill"
        case .emergency: return "light.beacon.max.fill"
        }
    }
}

struct IntlPhrase: Identifiable {
    let id: String
    let category: IntlPhraseCategory
    /// Phrase in the destination language.
    let text: String
    /// Approximate pronunciation in Cyrillic.
    let cyrillic: String
    /// Latin transliteration (Arabic only).
    var latin: String? = nil
    /// Russian meaning — translation key.
    let meaning: String
}

enum IntlPhrasebookCountry: String, CaseIterable, Identifiable {
    case us, uk, fr, tr, ae
    var id: String { rawValue }

    /// Phrasebook for the active destination; nil for Kazakhstan (it has its own Russian/Kazakh phrasebook).
    static func forCity(_ city: MapCity) -> IntlPhrasebookCountry? {
        // Matched by raw value so new destinations need no code change here.
        switch city.rawValue {
        case "newYork": return .us
        case "london": return .uk
        case "paris": return .fr
        case "istanbul": return .tr
        case "dubai": return .ae
        default: return nil
        }
    }

    var title: String {
        switch self {
        case .us: return "Английский (США)"
        case .uk: return "Английский (Великобритания)"
        case .fr: return "Французский"
        case .tr: return "Турецкий"
        case .ae: return "Арабский (ОАЭ)"
        }
    }

    var badge: String {
        switch self {
        case .us, .uk: return "EN"
        case .fr: return "FR"
        case .tr: return "TR"
        case .ae: return "AR"
        }
    }

    /// Preferred speech voices, best first.
    var voices: [String] {
        switch self {
        case .us: return ["en-US"]
        case .uk: return ["en-GB"]
        case .fr: return ["fr-FR"]
        case .tr: return ["tr-TR"]
        case .ae: return ["ar-AE", "ar-SA", "ar-001"]
        }
    }

    var isRTL: Bool { self == .ae }

    /// Language code of an installed voice: exact match first, then any voice of the same language.
    var installedVoice: String? {
        let installed = AVSpeechSynthesisVoice.speechVoices().map(\.language)
        if let exact = voices.first(where: installed.contains) { return exact }
        let prefix = String(voices[0].prefix(2))
        return installed.first { $0.hasPrefix(prefix) }
    }
}

struct IntlPhrasebookView: View {
    @State var country: IntlPhrasebookCountry
    @State private var category: IntlPhraseCategory = .docs
    @State private var query = ""
    @State private var voice: String?
    @FocusState private var searchFocused: Bool
    @StateObject private var speaker = PhraseSpeaker()
    @AppStorage("migrahelp.language") private var language = "ru"

    private var needle: String { query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
    /// Cyrillic transcription helps readers of Cyrillic (Russian/Kazakh interface).
    private var showCyrillic: Bool { language == "ru" || language == "kk" }

    private var visible: [IntlPhrase] {
        guard !needle.isEmpty else { return country.phrases.filter { $0.category == category } }
        return country.phrases.filter { phrase in
            [appLocalized(phrase.meaning), phrase.meaning, phrase.text, phrase.cyrillic, phrase.latin ?? ""]
                .contains { $0.lowercased().contains(needle) }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ModuleHero(theme: .language, eyebrow: LocalizedStringKey(country.title), title: "Разговорник",
                           subtitle: "Фразы для первых недель: документы, жильё, врач, банк, работа. С транскрипцией и озвучкой, работают без интернета.")
                countryPicker
                searchField
                if needle.isEmpty { categoryPicker }
                if country == .ae {
                    NoticeCard(text: "В Дубае в повседневной жизни широко говорят по-английски. Арабские фразы пригодятся в госучреждениях и как знак вежливости.",
                               symbol: "info.circle.fill", tint: ModuleTheme.language.tint)
                }
                LazyVStack(spacing: 12) {
                    ForEach(visible) { phrase in
                        IntlPhraseCard(phrase: phrase, country: country, voice: voice, showCyrillic: showCyrillic, speaker: speaker)
                    }
                }
                if visible.isEmpty {
                    Text("Ничего не найдено").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                        .padding(13).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.card, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                }
                if voice == nil {
                    NoticeCard(text: "На этом устройстве нет голоса для этого языка. Читайте фразы по транскрипции.",
                               symbol: "speaker.slash.fill", tint: ModuleTheme.language.tint)
                }
                if showCyrillic {
                    Text("Транскрипция кириллицей приблизительная — прослушайте фразу, чтобы услышать точное произношение.")
                        .font(.system(size: 12)).foregroundStyle(Color.slate)
                }
            }
            .padding(20).readableContent()
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Разговорник").navigationBarTitleDisplayMode(.inline)
        .onAppear { voice = country.installedVoice }
        .onChange(of: country) { newValue in
            speaker.stop()
            voice = newValue.installedVoice
        }
        .onDisappear { speaker.stop() }
    }

    private var countryPicker: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(IntlPhrasebookCountry.allCases) { item in
                    let selected = country == item
                    Button { country = item } label: {
                        Text(LocalizedStringKey(item.title))
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(selected ? Color.white : Color.ink)
                            .padding(.horizontal, 14).padding(.vertical, 9)
                            .background(selected ? ModuleTheme.language.tint : Color.card, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }
        .accessibilityLabel(Text("Язык разговорника"))
    }

    private var searchField: some View {
        HStack(spacing: 10) {
            Image(systemName: "magnifyingglass").foregroundStyle(Color.slate)
            TextField("Поиск фразы", text: $query)
                .textInputAutocapitalization(.never).autocorrectionDisabled().focused($searchFocused).submitLabel(.search)
            if !query.isEmpty {
                Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Color.slate.opacity(0.6)) }
                    .accessibilityLabel("Очистить")
            }
        }
        .padding(.horizontal, 14).frame(height: 48)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(searchFocused ? ModuleTheme.language.tint : Color.clear, lineWidth: 1.5))
    }

    private var categoryPicker: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(IntlPhraseCategory.allCases) { item in
                    let selected = category == item
                    Button { withAnimation(.easeInOut(duration: 0.2)) { category = item } } label: {
                        Label(item.title, systemImage: item.symbol)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(selected ? Color.white : Color.ink)
                            .padding(.horizontal, 14).padding(.vertical, 10)
                            .background(selected ? ModuleTheme.language.tint : Color.card, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }
    }
}

private struct IntlPhraseCard: View {
    let phrase: IntlPhrase
    let country: IntlPhrasebookCountry
    let voice: String?
    let showCyrillic: Bool
    @ObservedObject var speaker: PhraseSpeaker
    @State private var copied = false

    private var playID: String { "\(country.rawValue)-\(phrase.id)" }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(LocalizedStringKey(phrase.meaning))
                .font(.system(size: 13, weight: .semibold)).foregroundStyle(ModuleTheme.language.tint)
            HStack(alignment: .center, spacing: 12) {
                Text(country.badge).font(.system(size: 10, weight: .bold, design: .rounded)).foregroundStyle(Color.slate)
                    .frame(width: 28, height: 22).background(Color.canvas, in: RoundedRectangle(cornerRadius: 6))
                VStack(alignment: .leading, spacing: 3) {
                    phraseText
                    if let latin = phrase.latin {
                        Text(verbatim: latin).font(.system(size: 12).italic()).foregroundStyle(Color.slate)
                    }
                    if showCyrillic {
                        Text(verbatim: phrase.cyrillic).font(.system(size: 12).italic()).foregroundStyle(Color.slate)
                    }
                }
                Spacer(minLength: 4)
                Button(action: copy) {
                    Image(systemName: copied ? "checkmark" : "doc.on.doc")
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.slate)
                        .frame(width: 34, height: 34)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(copied ? "Скопировано" : "Скопировать"))
                if let voice {
                    Button { speaker.toggle(phrase.text, voice: voice, id: playID) } label: {
                        Image(systemName: speaker.playingID == playID ? "stop.fill" : "speaker.wave.2.fill")
                            .font(.system(size: 14, weight: .semibold)).foregroundStyle(.white)
                            .frame(width: 38, height: 38).background(ModuleTheme.language.tint, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(speaker.playingID == playID ? "Остановить" : "Прослушать"))
                }
            }
        }
        .padding(15)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    /// Arabic is laid out right-to-left regardless of the interface language.
    @ViewBuilder private var phraseText: some View {
        if country.isRTL {
            Text(verbatim: phrase.text)
                .font(.system(size: 20, weight: .semibold)).foregroundStyle(Color.ink).textSelection(.enabled)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading) // leading = right edge in RTL
                .environment(\.layoutDirection, .rightToLeft)
                .environment(\.locale, Locale(identifier: "ar"))
        } else {
            Text(verbatim: phrase.text)
                .font(.system(size: 17, weight: .semibold)).foregroundStyle(Color.ink).textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func copy() {
        UIPasteboard.general.string = phrase.text
        copied = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { copied = false }
    }
}
