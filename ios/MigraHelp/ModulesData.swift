import Foundation
import SwiftUI

// MARK: - Reference data from Supabase (public read-only tables)

struct Medicine: Decodable, Identifiable, Hashable {
    let id: UUID
    let inn: String
    let innRU: String
    let atcCode: String?
    let therapeuticGroup: String
    let brandNames: [String]
    let prescriptionUsually: Bool

    enum CodingKeys: String, CodingKey {
        case id, inn, innRU = "inn_ru", atcCode = "atc_code", therapeuticGroup = "therapeutic_group"
        case brandNames = "brand_names", prescriptionUsually = "prescription_usually"
    }

    var groupTitle: LocalizedStringKey {
        switch therapeuticGroup {
        case "pain_fever": return "Обезболивающие и жаропонижающие"
        case "allergy": return "Противоаллергические"
        case "digestion": return "Пищеварение"
        case "antibiotic": return "Антибиотики"
        case "antiviral": return "Противовирусные"
        case "cold_cough": return "Простуда и кашель"
        case "cardio": return "Сердце и давление"
        case "diabetes": return "Диабет"
        case "thyroid": return "Щитовидная железа"
        case "respiratory": return "Дыхательная система"
        case "mental_health": return "Психическое здоровье"
        default: return "Кровь и свёртываемость"
        }
    }
}

struct Phrase: Decodable, Identifiable {
    let id: UUID
    let category: String
    let position: Int
    let phraseRU: String
    let translitRU: String
    let phraseKK: String
    let translitKK: String
    let meaning: [String: String]

    enum CodingKeys: String, CodingKey {
        case id, category, position, meaning
        case phraseRU = "phrase_ru", translitRU = "translit_ru", phraseKK = "phrase_kk", translitKK = "translit_kk"
    }

    /// The phrase meaning in the app's interface language.
    func meaning(for language: String) -> String {
        switch language {
        case "ru": return phraseRU
        case "kk": return phraseKK
        default: return meaning[language] ?? meaning["en"] ?? phraseRU
        }
    }
}

struct EducationInstitution: Decodable, Identifiable {
    let id: UUID
    let kind: String
    let nameRU: String
    let nameEN: String
    let city: String
    let website: String

    enum CodingKeys: String, CodingKey {
        case id, kind, city, website, nameRU = "name_ru", nameEN = "name_en"
    }
}

struct PartnerOffer: Decodable, Identifiable {
    let id: UUID
    let module: String
    let partnerName: String
    let title: [String: String]
    let description: [String: String]
    let url: String

    enum CodingKeys: String, CodingKey {
        case id, module, title, description, url, partnerName = "partner_name"
    }

    func localized(_ values: [String: String], language: String) -> String {
        values[language] ?? values["en"] ?? values["ru"] ?? values.values.first ?? ""
    }
}

extension SupabaseService {
    func searchMedicines(_ query: String) async throws -> [Medicine] {
        let data = try await publicPost(path: "rest/v1/rpc/search_medicines", body: ["p_query": query])
        return try JSONDecoder().decode([Medicine].self, from: data)
    }

    func fetchPhrases() async throws -> [Phrase] {
        let data = try await publicRequest(path: "rest/v1/phrasebook_phrases?select=id,category,position,phrase_ru,translit_ru,phrase_kk,translit_kk,meaning&order=category.asc,position.asc")
        return try JSONDecoder().decode([Phrase].self, from: data)
    }

    func fetchInstitutions(kind: String) async throws -> [EducationInstitution] {
        let data = try await publicRequest(path: "rest/v1/education_institutions?select=id,kind,name_ru,name_en,city,website&kind=eq.\(kind)&order=city.asc,name_ru.asc")
        return try JSONDecoder().decode([EducationInstitution].self, from: data)
    }

    func fetchPartnerOffers(module: String) async throws -> [PartnerOffer] {
        let data = try await publicRequest(path: "rest/v1/partner_offers?select=id,module,partner_name,title,description,url&module=in.(\(module),general)&order=position.asc&limit=5")
        return try JSONDecoder().decode([PartnerOffer].self, from: data)
    }

    /// Anonymous click count for partner reporting (no user or device identifiers).
    func logPartnerClick(offerID: UUID) async {
        _ = try? await publicPost(path: "rest/v1/partner_offer_clicks", body: ["offer_id": offerID.uuidString], prefer: "return=minimal")
    }
}

// MARK: - Kazakhstan payroll (2026)

/// 2026 rates: Tax Code of the Republic of Kazakhstan (2026: arts. 363, 402–403, 556–557) and the Social Code. Simplified monthly estimate.
enum KZPayroll2026 {
    static let mrp = 4_325.0
    static let mzp = 85_000.0
    static let standardDeduction = 30 * mrp           // monthly, on employee's application
    static let incomeTaxRate = 0.10
    static let incomeTaxHighRate = 0.15
    static let incomeTaxThresholdYear = 8_500 * mrp    // annual taxable income taxed at 10%
    static let pensionRate = 0.10, pensionCap = 50 * mzp            // ОПВ
    static let medicalRate = 0.02, medicalCap = 20 * mzp            // ВОСМС
    static let employerPensionRate = 0.035, employerPensionCap = 50 * mzp   // ОПВР
    static let socialContributionRate = 0.05, socialMin = mzp, socialMax = 7 * mzp // СО
    static let employerMedicalRate = 0.03, employerMedicalCap = 40 * mzp    // ООСМС
    static let socialTaxRate = 0.06, socialTaxMin = 14 * mrp                // СН: (доход − ОПВ − ВОСМС), ст. 556–557 НК

    struct Result {
        var gross = 0.0, pension = 0.0, medical = 0.0, incomeTax = 0.0, net = 0.0
        var employerPension = 0.0, socialContribution = 0.0, employerMedical = 0.0, socialTax = 0.0
        var employerCost: Double { gross + employerPension + socialContribution + employerMedical + socialTax }
        var employeeDeductions: Double { pension + medical + incomeTax }
    }

    /// - Parameters:
    ///   - contributions: ОПВ/ВОСМС and employer contributions apply (citizens, permanent residents, EAEU workers).
    ///   - deduction: standard 30 MRP deduction applied by the employer.
    static func calculate(gross: Double, contributions: Bool, deduction: Bool) -> Result {
        var result = Result()
        let gross = max(0, gross)
        result.gross = gross
        if contributions {
            result.pension = pensionRate * min(gross, pensionCap)
            result.medical = medicalRate * min(gross, medicalCap)
            result.employerPension = employerPensionRate * min(gross, employerPensionCap)
            let socialBase = min(max(gross - result.pension, socialMin), socialMax)
            result.socialContribution = gross > 0 ? socialContributionRate * socialBase : 0
            result.employerMedical = employerMedicalRate * min(gross, employerMedicalCap)
        }
        let taxable = max(0, gross - result.pension - result.medical - (deduction ? standardDeduction : 0))
        let monthlyThreshold = incomeTaxThresholdYear / 12
        result.incomeTax = incomeTaxRate * min(taxable, monthlyThreshold) + incomeTaxHighRate * max(0, taxable - monthlyThreshold)
        result.net = gross - result.pension - result.medical - result.incomeTax
        let socialTaxBase = gross - result.pension - result.medical
        result.socialTax = socialTaxBase > 0 ? socialTaxRate * max(socialTaxBase, socialTaxMin) : 0
        return result
    }

    /// Gross salary that yields the requested net amount (net is monotonic in gross, so bisection converges).
    static func grossFor(net target: Double, contributions: Bool, deduction: Bool) -> Double {
        guard target > 0 else { return 0 }
        var low = target, high = target * 2 + 1_000_000
        for _ in 0..<80 {
            let mid = (low + high) / 2
            if calculate(gross: mid, contributions: contributions, deduction: deduction).net < target { low = mid } else { high = mid }
        }
        return (high * 100).rounded() / 100
    }
}
