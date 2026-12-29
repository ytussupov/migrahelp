import AVFoundation
import SwiftUI

/// Everyday Russian and Kazakh phrases with Latin transcription; audio uses the device's speech voices.
struct PhrasebookView: View {
    @State private var phrases: [Phrase] = []
    @State private var category = "basics"
    @State private var isLoading = true
    @State private var loadError: String?
    @StateObject private var speaker = PhraseSpeaker()
    @AppStorage("migrahelp.language") private var language = "ru"

    private struct Category: Identifiable {
        let id: String
        let title: LocalizedStringKey
        let symbol: String
    }

    private let categories = [
        Category(id: "basics", title: "Основное", symbol: "hand.wave.fill"),
        Category(id: "public_services", title: "ЦОН", symbol: "building.2.fill"),
        Category(id: "bank", title: "Банк", symbol: "creditcard.fill"),
        Category(id: "police", title: "Полиция", symbol: "shield.lefthalf.filled"),
        Category(id: "hospital", title: "Больница", symbol: "cross.case.fill"),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ModuleHero(theme: .language, eyebrow: "Языковой помощник", title: "Разговорник",
                           subtitle: "Ключевые фразы на русском и казахском с транскрипцией и озвучкой.")
                categoryPicker
                LoadStateView(isLoading: isLoading && phrases.isEmpty, error: loadError) { Task { await load() } }
                ForEach(phrases.filter { $0.category == category }) { phrase in
                    PhraseCard(phrase: phrase, language: language, speaker: speaker)
                }
                if !speaker.hasKazakhVoice && !phrases.isEmpty {
                    NoticeCard(text: "На этом устройстве нет казахского голоса, поэтому озвучка доступна только для русских фраз. Читайте казахские фразы по транскрипции.",
                               symbol: "speaker.slash.fill", tint: ModuleTheme.language.tint)
                }
                PartnerOffersSection(module: "language", tint: ModuleTheme.language.tint)
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Разговорник").navigationBarTitleDisplayMode(.inline)
        .task { if phrases.isEmpty { await load() } }
        .onDisappear { speaker.stop() }
    }

    private var categoryPicker: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(categories) { item in
                    let selected = category == item.id
                    Button { withAnimation(.easeInOut(duration: 0.2)) { category = item.id } } label: {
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

    @MainActor private func load() async {
        isLoading = true
        loadError = nil
        defer { isLoading = false }
        do { phrases = try await SupabaseService.shared.fetchPhrases() }
        catch { loadError = error.localizedDescription }
    }
}

private struct PhraseCard: View {
    let phrase: Phrase
    let language: String
    @ObservedObject var speaker: PhraseSpeaker

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(phrase.meaning(for: language))
                .font(.system(size: 13, weight: .semibold)).foregroundStyle(ModuleTheme.language.tint)
            line(flag: "RU", text: phrase.phraseRU, transcription: phrase.translitRU, voice: "ru-RU", id: "\(phrase.id)-ru")
            Divider()
            line(flag: "KZ", text: phrase.phraseKK, transcription: phrase.translitKK, voice: "kk-KZ", id: "\(phrase.id)-kk")
        }
        .padding(15)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .contextMenu {
            Button { UIPasteboard.general.string = phrase.phraseRU } label: { Label("Скопировать по-русски", systemImage: "doc.on.doc") }
            Button { UIPasteboard.general.string = phrase.phraseKK } label: { Label("Скопировать по-казахски", systemImage: "doc.on.doc") }
        }
    }

    private func line(flag: String, text: String, transcription: String, voice: String, id: String) -> some View {
        HStack(alignment: .center, spacing: 12) {
            Text(flag).font(.system(size: 10, weight: .bold, design: .rounded)).foregroundStyle(Color.slate)
                .frame(width: 28, height: 22).background(Color.canvas, in: RoundedRectangle(cornerRadius: 6))
            VStack(alignment: .leading, spacing: 2) {
                Text(text).font(.system(size: 17, weight: .semibold)).foregroundStyle(Color.ink).textSelection(.enabled)
                Text(transcription).font(.system(size: 12).italic()).foregroundStyle(Color.slate)
            }
            Spacer(minLength: 4)
            if speaker.canSpeak(voice) {
                Button { speaker.toggle(text, voice: voice, id: id) } label: {
                    Image(systemName: speaker.playingID == id ? "stop.fill" : "speaker.wave.2.fill")
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(.white)
                        .frame(width: 38, height: 38).background(ModuleTheme.language.tint, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(speaker.playingID == id ? "Остановить" : "Прослушать"))
            }
        }
    }
}

/// Wraps AVSpeechSynthesizer and tracks which phrase is playing.
@MainActor
final class PhraseSpeaker: NSObject, ObservableObject, AVSpeechSynthesizerDelegate {
    @Published private(set) var playingID: String?
    private let synthesizer = AVSpeechSynthesizer()
    private var currentUtterance: AVSpeechUtterance?
    let hasKazakhVoice = AVSpeechSynthesisVoice.speechVoices().contains { $0.language.hasPrefix("kk") }

    override init() {
        super.init()
        synthesizer.delegate = self
    }

    func canSpeak(_ voice: String) -> Bool {
        voice.hasPrefix("kk") ? hasKazakhVoice : AVSpeechSynthesisVoice(language: voice) != nil
    }

    func toggle(_ text: String, voice: String, id: String) {
        if playingID == id { stop(); return }
        synthesizer.stopSpeaking(at: .immediate)
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: voice)
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate * 0.85
        playingID = id
        currentUtterance = utterance
        synthesizer.speak(utterance)
    }

    func stop() {
        synthesizer.stopSpeaking(at: .immediate)
        playingID = nil
        currentUtterance = nil
        releaseAudioSession()
    }

    /// Only the utterance that is still current may reset the state: the cancel callback of the previous
    /// phrase used to arrive after the next one started and showed it as not playing.
    private func finished(_ utterance: AVSpeechUtterance) {
        guard utterance === currentUtterance else { return }
        currentUtterance = nil
        playingID = nil
        releaseAudioSession()
    }

    /// `.duckOthers` keeps other apps' audio (music, podcasts) quiet until the session is deactivated.
    private func releaseAudioSession() {
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        Task { @MainActor in self.finished(utterance) }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        Task { @MainActor in self.finished(utterance) }
    }
}
