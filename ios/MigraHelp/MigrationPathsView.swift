import SwiftUI

private struct MigrationPathStep: Identifiable {
    let id: String
    let title: String
    let detail: String
    let url: URL
}

private enum KazakhstanMigrationPath {
    static let storageKey = "kazakhstan"
    static let progressPrefix = "kz."
    static let steps: [MigrationPathStep] = [
        .init(id: "kz.entry", title: "Проверьте условия въезда по гражданству и цели поездки", detail: "Визовый режим, разрешённая длительность и право на работу различаются. Без визы по общему правилу можно находиться 30 дней с даты въезда (гражданам ЕАЭС — 90 дней), если договором не установлено иное. Проверьте свою страну в таблице МИД до покупки билетов.", url: URL(string: "https://www.gov.kz/org/mfa/activities/34747?parentId=3053&lang=ru")!),
        .init(id: "kz.host", title: "Согласуйте уведомление о прибытии с принимающей стороной", detail: "В Казахстане уведомление подаёт принимающее лицо, обычно в течение трёх рабочих дней после прибытия. Это не действие самого мигранта; подтвердите, что отель или хозяин его подал.", url: URL(string: "https://vmp.gov.kz/ru/services/notice-service")!),
        .init(id: "kz.status", title: "Уточните, нужно ли вам разрешение на временное проживание (РВП)", detail: "Потребность зависит от гражданства, основания и длительности пребывания. Проверьте перечень документов и ответственное лицо на официальном портале или в миграционной службе.", url: URL(string: "https://egov.kz/ru/services/presale/P4107")!),
        .init(id: "kz.iin", title: "Проверьте, требуется ли ИИН для вашей процедуры", detail: "ИИН может понадобиться для конкретных государственных, банковских или налоговых услуг. Требования и способы оформления подтверждайте перед визитом.", url: URL(string: "https://egov.kz/ru/services/presale/for_foreigners_pass011_mvd")!),
        .init(id: "kz.work", title: "Проверьте право на работу", detail: "Граждане ЕАЭС работают по трудовому договору без разрешения на работу. Гражданам других безвизовых стран для работы у физических лиц нужно разрешение трудовому иммигранту на eGov.kz; для работы в компании действуют другие основания.", url: URL(string: "https://egov.kz/ru/services/presale/P4044")!),
        .init(id: "kz.health", title: "Разберитесь с медицинским страхованием и услугами", detail: "Доступ к медпомощи зависит от статуса и страхового покрытия. Проверьте условия у Фонда социального медицинского страхования или страховщика.", url: URL(string: "https://msqory.kz/ru/osms-gid/inostrantsy/voprosy-polucheniya-statusa/")!)
    ]
    static let disclaimer: LocalizedStringKey = "Это общий маршрут, а не юридическая консультация. Обязательные шаги, сроки и документы определяются вашим гражданством, основанием и видом статуса. Проверяйте официальные ссылки перед действием."
}

extension MigrationPathsView {
    /// Number of steps in the Kazakhstan route (the home screen shows "N of M steps" for it).
    static var kazakhstanStepCount: Int { KazakhstanMigrationPath.steps.count }
}

struct MigrationPathsView: View {
    // Keep each country's checklist independent. Older builds stored one flat Set;
    // migrate its already-prefixed IDs once so existing progress is preserved.
    @AppStorage("migrahelp.migration-path.progress") private var progressData = "{}"
    @AppStorage("migrahelp.destinationCountry") private var destinationCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var preferredCity = "Astana"
    private var completed: Set<String> {
        guard let data = progressData.data(using: .utf8) else { return [] }
        if let value = try? JSONDecoder().decode([String: [String]].self, from: data) {
            return Set(value[KazakhstanMigrationPath.storageKey] ?? [])
        }
        // One-time migration from the previous shared checklist format.
        guard let oldIDs = try? JSONDecoder().decode(Set<String>.self, from: data) else { return [] }
        return Set(oldIDs.filter { $0.hasPrefix(KazakhstanMigrationPath.progressPrefix) })
    }
    private var doneCount: Int { KazakhstanMigrationPath.steps.filter { completed.contains($0.id) }.count }
    private var activeCityTitle: LocalizedStringKey {
        return preferredCity.localizedCaseInsensitiveContains("almaty") || preferredCity.localizedCaseInsensitiveContains("алматы") ? "Алматы" : "Астана"
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 17) {
                    if destinationCountry.uppercased() == "KZ" {
                        PageHeader(eyebrow: "Переезд и адаптация", title: "Маршрут миграции")
                        Text("Шаги и источники показаны только для выбранного пункта назначения. Проверьте требования для своей ситуации на официальных сайтах.")
                            .font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                        HStack(spacing: 10) {
                            Image(systemName: "mappin.and.ellipse").foregroundStyle(Color.migraBlue)
                            Text(activeCityTitle).font(.system(size: 16, weight: .semibold, design: .rounded)).foregroundStyle(Color.ink)
                            Spacer()
                            Text("\(doneCount)/\(KazakhstanMigrationPath.steps.count)").font(.system(size: 12, weight: .bold)).foregroundStyle(Color.migraBlue)
                        }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                        ProgressView(value: Double(doneCount), total: Double(KazakhstanMigrationPath.steps.count)).tint(Color.emerald)
                        ForEach(KazakhstanMigrationPath.steps.indices, id: \.self) { index in
                            let step = KazakhstanMigrationPath.steps[index]
                            HStack(alignment: .top, spacing: 12) {
                                Button { toggle(step.id) } label: {
                                    Image(systemName: completed.contains(step.id) ? "checkmark.circle.fill" : "circle")
                                        .font(.system(size: 22)).foregroundStyle(completed.contains(step.id) ? Color.emerald : Color.migraBlue)
                                }.buttonStyle(.plain).accessibilityLabel(completed.contains(step.id) ? "Отметить незавершённым" : "Отметить выполненным")
                                VStack(alignment: .leading, spacing: 7) {
                                    HStack(alignment: .firstTextBaseline, spacing: 5) {
                                        Text("\(index + 1).")
                                        Text(LocalizedStringKey(step.title))
                                    }.font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.ink)
                                    Text(LocalizedStringKey(step.detail)).font(.system(size: 12)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                                    Link(destination: step.url) { Label("Официальная инструкция", systemImage: "arrow.up.right.square").font(.system(size: 11, weight: .semibold)) }
                                }
                            }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 16))
                            }
                        Text(KazakhstanMigrationPath.disclaimer).font(.system(size: 11)).foregroundStyle(Color.slate).padding(13).background(Color.amber.opacity(0.1), in: RoundedRectangle(cornerRadius: 14))
                    } else {
                        PageHeader(eyebrow: "Пункт назначения", title: "Маршрут миграции")
                        Text("Откройте маршрут выбранного города в разделе «Сервисы». Здесь показывается только маршрут Казахстана.")
                            .font(.system(size: 13)).foregroundStyle(Color.slate).fixedSize(horizontal: false, vertical: true)
                            .padding(15).background(Color.card, in: RoundedRectangle(cornerRadius: 15))
                    }
                }.padding(20).readableContent()
            }
            .background(Color.canvas.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private func toggle(_ id: String) {
        var allProgress: [String: [String]] = [:]
        if let data = progressData.data(using: .utf8),
           let decoded = try? JSONDecoder().decode([String: [String]].self, from: data) {
            allProgress = decoded
        } else if let data = progressData.data(using: .utf8),
                  let oldIDs = try? JSONDecoder().decode(Set<String>.self, from: data) {
            allProgress[KazakhstanMigrationPath.storageKey] = oldIDs.filter { $0.hasPrefix(KazakhstanMigrationPath.progressPrefix) }.sorted()
        }
        var next = Set(allProgress[KazakhstanMigrationPath.storageKey] ?? [])
        if next.contains(id) { next.remove(id) } else { next.insert(id) }
        allProgress[KazakhstanMigrationPath.storageKey] = next.sorted()
        if let data = try? JSONEncoder().encode(allProgress), let value = String(data: data, encoding: .utf8) { progressData = value }
    }
}
