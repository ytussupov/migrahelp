import Foundation
import CoreLocation
import SwiftUI

enum PlaceCategory: String, CaseIterable, Identifiable {
    case all = "Все"
    case service = "ЦОН и госорганы"
    case housing = "Жильё"
    case bank = "Банки"
    case health = "Медицина"
    case connection = "Связь"
    case embassy = "Посольства"
    case legal = "Юристы и нотариусы"
    case education = "Школы"
    case kandas = "Центры адаптации кандасов"

    var id: String { rawValue }

    var localizedTitle: LocalizedStringKey {
        switch self {
        case .all: return "Все"
        case .service: return "ЦОН и госорганы"
        case .housing: return "Жильё"
        case .bank: return "Банки"
        case .health: return "Медицина"
        case .connection: return "Связь"
        case .embassy: return "Посольства"
        case .legal: return "Юристы и нотариусы"
        case .education: return "Школы"
        case .kandas: return "Центры адаптации кандасов"
        }
    }

    var databaseCategory: String? {
        switch self {
        case .all: return nil
        case .service: return "government"
        case .housing: return "housing"
        case .bank: return "bank"
        case .health: return "healthcare"
        case .connection: return "connectivity"
        case .embassy: return "embassy"
        case .legal: return "legal"
        case .education: return "education"
        case .kandas: return "kandas"
        }
    }
}

enum PlaceDataSource: Equatable {
    case twoGIS
    case appleMaps

    var localizedTitle: LocalizedStringKey {
        switch self {
        case .twoGIS: return "2ГИС"
        case .appleMaps: return "Apple Maps"
        }
    }
}

struct MigraPlace: Identifiable, Hashable {
    let id: String
    let name: String
    let category: PlaceCategory
    let detail: String
    let address: String
    let rating: String
    let symbol: String
    let latitude: Double
    let longitude: Double
    var registrationAvailable = false
    var source: PlaceDataSource = .twoGIS

    var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: latitude, longitude: longitude) }
    static func == (lhs: Self, rhs: Self) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

struct VaultDocument: Identifiable {
    let id: UUID
    let name: String
    let kind: String
    let dateAdded: Date
    var expiry: Date? = nil
    var symbol: String = "doc.text.fill"
    var storagePath: String? = nil

    init(id: UUID = UUID(), name: String, kind: String, dateAdded: Date, expiry: Date? = nil,
         symbol: String = "doc.text.fill", storagePath: String? = nil) {
        self.id = id
        self.name = name
        self.kind = kind
        self.dateAdded = dateAdded
        self.expiry = expiry
        self.symbol = symbol
        self.storagePath = storagePath
    }
}

struct ProcedureStep: Identifiable {
    let id: Int
    let title: String
    let detail: String
    let symbol: String
    var status: StepStatus
    var remoteID: UUID? = nil
    var sourceURLs: [String] = []
}

enum StepStatus: String, CaseIterable {
    case notStarted = "Не начато"
    case inProgress = "В процессе"
    case review = "На проверке"
    case done = "Готово"

    init(databaseValue: String) {
        switch databaseValue {
        case "in_progress": self = .inProgress
        case "under_review": self = .review
        case "completed": self = .done
        default: self = .notStarted
        }
    }

    var databaseValue: String {
        switch self {
        case .notStarted: return "not_started"
        case .inProgress: return "in_progress"
        case .review: return "under_review"
        case .done: return "completed"
        }
    }

    var color: Color {
        switch self {
        case .notStarted: return .secondary
        case .inProgress: return .migraBlue
        case .review: return .amber
        case .done: return .mint
        }
    }

    var symbol: String {
        switch self {
        case .notStarted: return "circle"
        case .inProgress: return "clock.fill"
        case .review: return "eye.fill"
        case .done: return "checkmark.circle.fill"
        }
    }
}

final class MigraStore: ObservableObject {
    @Published var documents: [VaultDocument] = []

    @Published var steps: [ProcedureStep] = [
        ProcedureStep(id: 1, title: "Уточнить уведомление о прибытии", detail: "Принимающая сторона уведомляет полицию в течение 3 рабочих дней после прибытия — проверьте, что уведомление подано", symbol: "bell.badge", status: .notStarted, sourceURLs: ["https://vmp.gov.kz/ru/services/notice-service"]),
        ProcedureStep(id: 2, title: "Уточнить регистрацию по адресу", detail: "Безвизовый срок обычно 30 дней (для ЕАЭС — 90); чтобы остаться дольше, нужно РВП", symbol: "house", status: .notStarted, sourceURLs: ["https://adilet.zan.kz/rus/docs/P1200000148", "https://egov.kz/ru/services/presale/P4107"]),
        ProcedureStep(id: 3, title: "Уточнить порядок получения ИИН", detail: "Бесплатно за 1 рабочий день в ЦОН; онлайн — пилот в приложении QazETA", symbol: "number", status: .notStarted, sourceURLs: ["https://egov.kz/ru/services/presale/for_foreigners_pass011_mvd"]),
        ProcedureStep(id: 4, title: "Открыть счёт в банке", detail: "Уточните требования для нерезидентов", symbol: "creditcard", status: .notStarted),
        ProcedureStep(id: 5, title: "Оформить страховку", detail: "Проверьте, участвуете ли вы в ОСМС, или оформите ДМС", symbol: "cross.case", status: .notStarted, sourceURLs: ["https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/"])
    ]
    @Published var places: [MigraPlace] = []
    @Published var hasLoadedAlmatyPlaces = false
    @Published var placeSource: PlaceDataSource = .appleMaps

    var completedSteps: Int { steps.filter { $0.status == .done }.count }

    func advance(_ step: ProcedureStep) {
        guard let index = steps.firstIndex(where: { $0.id == step.id }) else { return }
        let order = StepStatus.allCases
        let nextIndex = (order.firstIndex(of: steps[index].status)! + 1) % order.count
        steps[index].status = order[nextIndex]
        if let remoteID = steps[index].remoteID {
            let newStatus = steps[index].status.databaseValue
            Task { try? await SupabaseService.shared.updateProcedureStep(id: remoteID, status: newStatus) }
        }
    }

    func refreshProcedure() async {
        guard SupabaseService.shared.session != nil else { return }
        if let remoteSteps = try? await SupabaseService.shared.fetchProcedureSteps(), !remoteSteps.isEmpty {
            steps = remoteSteps
        }
    }

    func refreshNearby(latitude: Double, longitude: Double, category: PlaceCategory) async {
    }
}
