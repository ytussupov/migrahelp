import PhotosUI
import SwiftUI
import UIKit
import UserNotifications
import Vision

// MARK: - Reminders (local notifications; synced to the account via CloudSync when signed in)

struct DocumentReminder: Codable, Identifiable, Hashable {
    var id = UUID()
    let title: String
    let expiry: Date
}

@MainActor
final class ReminderScheduler: ObservableObject {
    static let shared = ReminderScheduler()
    @Published private(set) var reminders: [DocumentReminder] = []
    private let key = "migrahelp.document.reminders"
    private let leadDays = [30, 7, 1]

    private init() {
        loadFromDisk()
        // Reminders restored from the account on another device: reload and schedule them here too.
        NotificationCenter.default.addObserver(forName: .migraCloudSyncDidApply, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.reloadAndReschedule() }
        }
    }

    private func loadFromDisk() {
        if let data = UserDefaults.standard.data(forKey: key),
           let saved = try? JSONDecoder().decode([DocumentReminder].self, from: data) { reminders = saved }
        else { reminders = [] }
    }

    private func reloadAndReschedule() {
        let center = UNUserNotificationCenter.current()
        let old = reminders.flatMap { reminder in leadDays.map { "\(reminder.id)-\($0)" } }
        center.removePendingNotificationRequests(withIdentifiers: old)
        loadFromDisk()
        Task {
            guard await center.notificationSettings().authorizationStatus == .authorized else { return }
            for reminder in reminders { schedule(reminder) }
        }
    }

    /// Asks for notification permission, then schedules alerts 30, 7 and 1 day before expiry at 10:00.
    func add(title: String, expiry: Date) async -> Bool {
        let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        guard granted else { return false }
        let reminder = DocumentReminder(title: title, expiry: expiry)
        // Replacing a reminder with the same title must also cancel its already scheduled alerts.
        let replaced = reminders.filter { $0.title == title }
        UNUserNotificationCenter.current().removePendingNotificationRequests(
            withIdentifiers: replaced.flatMap { old in leadDays.map { "\(old.id)-\($0)" } })
        reminders.removeAll { $0.title == title }
        reminders.append(reminder)
        save()
        schedule(reminder)
        return true
    }

    func remove(_ reminder: DocumentReminder) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: leadDays.map { "\(reminder.id)-\($0)" })
        reminders.removeAll { $0.id == reminder.id }
        save()
    }

    private func schedule(_ reminder: DocumentReminder) {
        let calendar = Calendar.current
        for days in leadDays {
            guard let day = calendar.date(byAdding: .day, value: -days, to: reminder.expiry), day > .now else { continue }
            var components = calendar.dateComponents([.year, .month, .day], from: day)
            components.hour = 10
            let content = UNMutableNotificationContent()
            content.title = appLocalized("Скоро истекает срок документа")
            content.body = "\(reminder.title): \(reminder.expiry.formatted(date: .long, time: .omitted))"
            content.sound = .default
            let request = UNNotificationRequest(identifier: "\(reminder.id)-\(days)", content: content,
                                                trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false))
            UNUserNotificationCenter.current().add(request)
        }
    }

    private func save() {
        if let data = try? JSONEncoder().encode(reminders) { UserDefaults.standard.set(data, forKey: key) }
    }
}

// MARK: - Text recognition and parsing

struct ScanResult {
    var kind: Kind
    var expiry: Date?
    var birthDate: Date?
    var nationality: String?
    var maskedNumber: String?
    var checksumValid: Bool
    var dates: [Date]

    enum Kind { case passport, other }
}

enum DocumentParser {
    /// Recognizes text on the device with Apple Vision (no network).
    static func recognize(_ image: UIImage) async -> [String] {
        guard let cgImage = image.cgImage else { return [] }
        let orientation = CGImagePropertyOrientation(image.imageOrientation)
        return await withCheckedContinuation { continuation in
            DispatchQueue.global(qos: .userInitiated).async {
                // perform(_:) is synchronous: read the results afterwards and resume exactly once. Resuming from the
                // completion handler and again from `catch` could resume the continuation twice (a crash) on failure.
                let request = VNRecognizeTextRequest()
                request.recognitionLevel = .accurate
                request.recognitionLanguages = ["ru-RU", "en-US"]
                request.usesLanguageCorrection = false
                try? VNImageRequestHandler(cgImage: cgImage, orientation: orientation).perform([request])
                let lines = request.results?.compactMap { $0.topCandidates(1).first?.string } ?? []
                continuation.resume(returning: lines)
            }
        }
    }

    static func parse(_ lines: [String]) -> ScanResult {
        if let mrz = parseMRZ(lines) { return mrz }
        let dates = findDates(lines.joined(separator: " "))
        let future = dates.filter { $0 > Calendar.current.date(byAdding: .year, value: -1, to: .now)! }
        return ScanResult(kind: .other, expiry: future.max(), birthDate: nil, nationality: nil, maskedNumber: nil, checksumValid: false, dates: dates)
    }

    /// ICAO 9303 TD3 (passport) machine-readable zone: second line holds number, nationality, birth and expiry dates.
    private static func parseMRZ(_ lines: [String]) -> ScanResult? {
        let candidates = lines.map { $0.uppercased().replacingOccurrences(of: " ", with: "") }
            .filter { $0.count >= 42 && $0.filter({ $0 == "<" }).count >= 2 }
        guard let line = candidates.first(where: { isMRZLine2($0) }) else { return nil }
        let chars = Array(line.prefix(44))
        func field(_ start: Int, _ length: Int) -> String { String(chars[start..<min(start + length, chars.count)]) }
        let number = field(0, 9).replacingOccurrences(of: "<", with: "")
        let expiryRaw = field(21, 6)
        let birthRaw = field(13, 6)
        let valid = checkDigit(field(0, 9)) == chars[9] && checkDigit(birthRaw) == chars[19] && checkDigit(expiryRaw) == chars[27]
        return ScanResult(kind: .passport,
                          expiry: mrzDate(expiryRaw, future: true),
                          birthDate: mrzDate(birthRaw, future: false),
                          nationality: field(10, 3).replacingOccurrences(of: "<", with: ""),
                          maskedNumber: number.count > 3 ? String(repeating: "•", count: number.count - 3) + number.suffix(3) : nil,
                          checksumValid: valid, dates: [])
    }

    private static func isMRZLine2(_ line: String) -> Bool {
        let chars = Array(line)
        guard chars.count >= 28 else { return false }
        let expiry = String(chars[21..<27]), birth = String(chars[13..<19])
        return expiry.allSatisfy(\.isNumber) && birth.allSatisfy(\.isNumber) && (chars[20] == "M" || chars[20] == "F" || chars[20] == "<")
    }

    private static func checkDigit(_ value: String) -> Character {
        let weights = [7, 3, 1]
        var sum = 0
        for (index, char) in value.enumerated() {
            let number: Int
            if let digit = char.wholeNumberValue { number = digit }
            else if let ascii = char.asciiValue, char.isLetter { number = Int(ascii) - 55 }
            else { number = 0 }
            sum += number * weights[index % 3]
        }
        return Character(String(sum % 10))
    }

    private static func mrzDate(_ raw: String, future: Bool) -> Date? {
        guard raw.count == 6, let yy = Int(raw.prefix(2)), let mm = Int(raw.dropFirst(2).prefix(2)), let dd = Int(raw.suffix(2)) else { return nil }
        let currentYY = Calendar.current.component(.year, from: .now) % 100
        let century = future ? 2000 : (yy > currentYY ? 1900 : 2000)
        return Calendar.current.date(from: DateComponents(year: century + yy, month: mm, day: dd))
    }

    private static func findDates(_ text: String) -> [Date] {
        let patterns = [#"\b(\d{2})[./-](\d{2})[./-](\d{4})\b"#, #"\b(\d{4})-(\d{2})-(\d{2})\b"#]
        var result: [Date] = []
        for (index, pattern) in patterns.enumerated() {
            guard let regex = try? NSRegularExpression(pattern: pattern) else { continue }
            for match in regex.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
                let parts = (1...3).compactMap { Range(match.range(at: $0), in: text).flatMap { Int(text[$0]) } }
                guard parts.count == 3 else { continue }
                let (day, month, year) = index == 0 ? (parts[0], parts[1], parts[2]) : (parts[2], parts[1], parts[0])
                if (1...31).contains(day), (1...12).contains(month), (1950...2100).contains(year),
                   let date = Calendar.current.date(from: DateComponents(year: year, month: month, day: day)) { result.append(date) }
            }
        }
        return Array(Set(result)).sorted()
    }
}

private extension CGImagePropertyOrientation {
    init(_ orientation: UIImage.Orientation) {
        switch orientation {
        case .up: self = .up
        case .down: self = .down
        case .left: self = .left
        case .right: self = .right
        case .upMirrored: self = .upMirrored
        case .downMirrored: self = .downMirrored
        case .leftMirrored: self = .leftMirrored
        case .rightMirrored: self = .rightMirrored
        @unknown default: self = .up
        }
    }
}
