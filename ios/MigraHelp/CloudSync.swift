import Combine
import CryptoKit
import Foundation

/// One synced UserDefaults entry as stored in the `user_sync` table.
struct SyncValue: Codable {
    let key: String
    let kind: String   // "string" or "data" (base64)
    let value: String
    let updatedAt: Date

    enum CodingKeys: String, CodingKey { case key, kind, value, updatedAt = "updated_at" }
}

extension Notification.Name {
    /// Posted after server values were written into UserDefaults, so in-memory stores reload.
    static let migraCloudSyncDidApply = Notification.Name("migrahelp.cloudSync.didApply")
}

/// Keeps on-device state (guide progress, deadline calendar, reminders, saved places, stay periods)
/// in sync with the signed-in account. Newest write wins per key. Without an account nothing leaves the device.
@MainActor
final class CloudSync {
    static let shared = CloudSync()

    /// UserDefaults keys that belong to the user and should follow them to a new device.
    static let syncedKeys = [
        "migrahelp.guides.progress",
        "migrahelp.migration-path.progress",
        "migrahelp.city-guide.progress.new-york",
        "migrahelp.city-guide.progress.paris",
        "migrahelp.city-guide.progress.london",
        "migrahelp.city-guide.progress.istanbul",
        "migrahelp.city-guide.progress.dubai",
        "migrahelp.legalization.deadlines.v1",
        "migrahelp.document.reminders",
        "migrahelp.saved_map_place_ids",
        "migrahelp.kz.presence.periods",
        "migrahelp.expenses.v1",
    ]

    private let defaults = UserDefaults.standard
    private let timestampsKey = "migrahelp.sync.updated-at"   // [key: Date] of the last local change
    private let pushedHashesKey = "migrahelp.sync.pushed-hash" // [key: hash] of the value last pushed or pulled
    private let ownerKey = "migrahelp.sync.owner"              // account whose data is currently on the device
    private var cancellables = Set<AnyCancellable>()
    private var pushTask: Task<Void, Never>?
    private var isApplying = false
    private var started = false

    func start() {
        guard !started else { return }
        started = true
        SupabaseService.shared.$session
            .map { $0?.userID }
            .removeDuplicates()
            .sink { [weak self] userID in
                guard userID != nil else { return }
                Task { await self?.syncNow() }
            }
            .store(in: &cancellables)
        NotificationCenter.default.publisher(for: UserDefaults.didChangeNotification)
            .sink { [weak self] _ in self?.schedulePush() }
            .store(in: &cancellables)
    }

    /// Pulls the account's values, then pushes anything that is newer on this device.
    func syncNow() async {
        guard let userID = SupabaseService.shared.session?.userID else { return }
        guard let remote = try? await SupabaseService.shared.fetchSyncValues() else { return }
        let remoteByKey = Dictionary(remote.map { ($0.key, $0) }, uniquingKeysWith: { $1 })
        let previousOwner = defaults.string(forKey: ownerKey) ?? ""
        // Data left by another account must not be merged into this one.
        let deviceBelongsToOtherAccount = !previousOwner.isEmpty && previousOwner != userID.uuidString
        var timestamps = storedTimestamps
        var hashes = storedHashes
        var applied = false
        var toPush: [SyncValue] = []

        isApplying = true
        for key in Self.syncedKeys {
            let local = localValue(for: key)
            if let server = remoteByKey[key] {
                let localDate = timestamps[key] ?? .distantPast
                if deviceBelongsToOtherAccount || local == nil || server.updatedAt >= localDate {
                    if local?.kind != server.kind || local?.value != server.value {
                        write(server, to: key)
                        applied = true
                    }
                    timestamps[key] = server.updatedAt
                    hashes[key] = hash(server.value)
                } else if let local, local.value != server.value {
                    toPush.append(SyncValue(key: key, kind: local.kind, value: local.value, updatedAt: localDate))
                }
            } else if deviceBelongsToOtherAccount {
                if local != nil { defaults.removeObject(forKey: key); applied = true }
                timestamps[key] = nil
                hashes[key] = nil
            } else if let local {
                toPush.append(SyncValue(key: key, kind: local.kind, value: local.value, updatedAt: timestamps[key] ?? .now))
            }
        }
        defaults.set(userID.uuidString, forKey: ownerKey)
        storedTimestamps = timestamps
        storedHashes = hashes
        isApplying = false

        if applied { NotificationCenter.default.post(name: .migraCloudSyncDidApply, object: nil) }
        await push(toPush)
    }

    // MARK: Pushing local changes

    private func schedulePush() {
        guard !isApplying, SupabaseService.shared.session != nil else { return }
        pushTask?.cancel()
        pushTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            guard !Task.isCancelled else { return }
            await self?.pushChangedValues()
        }
    }

    private func pushChangedValues() async {
        guard let userID = SupabaseService.shared.session?.userID,
              defaults.string(forKey: ownerKey) == userID.uuidString else { return } // wait for the first pull
        var timestamps = storedTimestamps
        let hashes = storedHashes
        var changed: [SyncValue] = []
        for key in Self.syncedKeys {
            guard let local = localValue(for: key), hashes[key] != hash(local.value) else { continue }
            timestamps[key] = .now
            changed.append(SyncValue(key: key, kind: local.kind, value: local.value, updatedAt: .now))
        }
        guard !changed.isEmpty else { return } // writing defaults here would re-trigger this observer
        // Writing defaults posts didChangeNotification synchronously; without the guard schedulePush()
        // cancels this very task, the upload fails as cancelled and the push repeats every 2 s forever.
        isApplying = true
        storedTimestamps = timestamps
        isApplying = false
        await push(changed)
    }

    private func push(_ values: [SyncValue]) async {
        guard !values.isEmpty else { return }
        do {
            try await SupabaseService.shared.upsertSyncValues(values)
            var hashes = storedHashes
            for value in values { hashes[value.key] = hash(value.value) }
            isApplying = true
            storedHashes = hashes
            isApplying = false
        } catch {
            // Offline or server error: the hash stays stale, so the next change or launch retries.
        }
    }

    // MARK: UserDefaults helpers

    private func localValue(for key: String) -> (kind: String, value: String)? {
        switch defaults.object(forKey: key) {
        case let data as Data: return ("data", data.base64EncodedString())
        case let string as String: return ("string", string)
        default: return nil
        }
    }

    private func write(_ value: SyncValue, to key: String) {
        if value.kind == "data" {
            guard let data = Data(base64Encoded: value.value) else { return }
            defaults.set(data, forKey: key)
        } else {
            defaults.set(value.value, forKey: key)
        }
    }

    private func hash(_ value: String) -> String {
        SHA256.hash(data: Data(value.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    private var storedTimestamps: [String: Date] {
        get { (defaults.dictionary(forKey: timestampsKey) as? [String: Date]) ?? [:] }
        set { defaults.set(newValue, forKey: timestampsKey) }
    }

    private var storedHashes: [String: String] {
        get { (defaults.dictionary(forKey: pushedHashesKey) as? [String: String]) ?? [:] }
        set { defaults.set(newValue, forKey: pushedHashesKey) }
    }
}
