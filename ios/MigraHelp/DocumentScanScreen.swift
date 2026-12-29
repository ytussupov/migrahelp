import PhotosUI
import SwiftUI
import UIKit

/// Premium: photograph a passport or migration card; dates are read on the device and turned into reminders.
struct DocumentScanView: View {
    @ObservedObject var store: MigraStore
    @ObservedObject private var premium = PremiumAccess.shared
    @ObservedObject private var subscriptions = SubscriptionStore.shared
    @ObservedObject private var reminders = ReminderScheduler.shared
    @State private var pickerItem: PhotosPickerItem?
    @State private var showCamera = false
    @State private var image: UIImage?
    @State private var result: ScanResult?
    @State private var isProcessing = false
    @State private var documentTitle = "Паспорт"
    @State private var chosenExpiry: Date?
    @State private var notice: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ModuleHero(theme: .work, eyebrow: "Premium", title: "Проверка документов по фото",
                           subtitle: "Сфотографируйте паспорт или миграционную карту — покажем, что и когда истекает.")
                if premium.isLocked(.photoCheck) {
                    PremiumLockedCard(feature: .photoCheck)
                } else {
                    captureButtons
                    if isProcessing { ProgressView("Распознаём текст…").frame(maxWidth: .infinity).padding() }
                    if let result { resultCard(result) }
                    NoticeCard(text: "Фото обрабатывается только на этом iPhone и никуда не отправляется. Распознавание может ошибаться — сверяйте даты с документом.",
                               symbol: "lock.shield.fill", tint: .emerald)
                }
                missingDocuments
                if !reminders.reminders.isEmpty { remindersList }
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Проверка документов").navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showCamera) { CameraPicker(image: $image).ignoresSafeArea() }
        .onChange(of: pickerItem) { item in
            Task { if let data = try? await item?.loadTransferable(type: Data.self), let picked = UIImage(data: data) { image = picked } }
        }
        .onChange(of: image) { picked in if let picked { Task { await analyze(picked) } } }
        .alert("Напоминания", isPresented: Binding(get: { notice != nil }, set: { if !$0 { notice = nil } })) {
            Button("Понятно", role: .cancel) { notice = nil }
        } message: { Text(LocalizedStringKey(notice ?? "")) }
    }

    private var captureButtons: some View {
        HStack(spacing: 10) {
            if UIImagePickerController.isSourceTypeAvailable(.camera) {
                Button { showCamera = true } label: {
                    Label("Сфотографировать", systemImage: "camera.fill").font(.system(size: 15, weight: .bold))
                        .frame(maxWidth: .infinity).frame(height: 52).foregroundStyle(.white)
                        .background(Color.indigo, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                }
            }
            PhotosPicker(selection: $pickerItem, matching: .images) {
                Label("Выбрать фото", systemImage: "photo.on.rectangle").font(.system(size: 15, weight: .bold))
                    .frame(maxWidth: .infinity).frame(height: 52).foregroundStyle(Color.indigo)
                    .background(Color.indigo.opacity(0.12), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
            }
        }
    }

    private func resultCard(_ result: ScanResult) -> some View {
        let expiry = chosenExpiry ?? result.expiry
        return VStack(alignment: .leading, spacing: 12) {
            Text(result.kind == .passport ? "Паспорт (машиночитаемая зона)" : "Документ")
                .font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            if let expiry { statusRow(expiry) }
            else { Label("Срок действия не найден — сфотографируйте страницу с датами крупнее", systemImage: "questionmark.circle.fill").font(.system(size: 13)).foregroundStyle(Color.amber) }
            if result.kind == .passport {
                if let number = result.maskedNumber { infoRow("Номер", number) }
                if let nationality = result.nationality, !nationality.isEmpty { infoRow("Гражданство (код)", nationality) }
                if !result.checksumValid {
                    Label("Контрольные цифры не сошлись — текст мог распознаться с ошибками", systemImage: "exclamationmark.triangle.fill")
                        .font(.system(size: 12)).foregroundStyle(Color.amber)
                }
            } else if result.dates.count > 1 {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Найденные даты — выберите дату окончания:").font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.slate)
                    ForEach(result.dates, id: \.self) { date in
                        Button { chosenExpiry = date } label: {
                            HStack {
                                Image(systemName: (chosenExpiry ?? result.expiry) == date ? "largecircle.fill.circle" : "circle")
                                Text(date.formatted(date: .long, time: .omitted))
                            }.font(.system(size: 13)).foregroundStyle(Color.ink)
                        }.buttonStyle(.plain)
                    }
                }
            }
            if let expiry, expiry > .now {
                TextField("Название документа", text: $documentTitle)
                    .padding(12).background(Color.canvas, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Button { addReminder(expiry) } label: {
                    Label("Напомнить заранее", systemImage: "bell.badge.fill").font(.system(size: 15, weight: .bold))
                        .frame(maxWidth: .infinity).frame(height: 48).foregroundStyle(.white)
                        .background(Color.emerald, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                Text("Напомним за 30, 7 и 1 день до окончания срока.").font(.system(size: 11)).foregroundStyle(Color.slate)
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func statusRow(_ expiry: Date) -> some View {
        let days = Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: .now), to: expiry).day ?? 0
        let tint: Color = days < 0 ? .red : days <= 180 ? .amber : .emerald
        return HStack(spacing: 12) {
            Image(systemName: days < 0 ? "xmark.octagon.fill" : days <= 180 ? "exclamationmark.triangle.fill" : "checkmark.seal.fill")
                .font(.system(size: 22)).foregroundStyle(tint)
            VStack(alignment: .leading, spacing: 2) {
                Text("Действует до \(expiry.formatted(date: .long, time: .omitted))").font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                if days < 0 { Text("Срок истёк").font(.system(size: 12, weight: .semibold)).foregroundStyle(.red) }
                else if days <= 180 { Text("Осталось дней: \(days). Для многих процедур документ должен действовать ещё несколько месяцев — уточните требования.").font(.system(size: 12)).foregroundStyle(Color.amber) }
                else { Text("Осталось дней: \(days)").font(.system(size: 12)).foregroundStyle(Color.slate) }
            }
        }
    }

    private func infoRow(_ title: LocalizedStringKey, _ value: String) -> some View {
        HStack { Text(title).foregroundStyle(Color.slate); Spacer(); Text(value).foregroundStyle(Color.ink) }.font(.system(size: 13))
    }

    /// Typical documents for a foreigner in Kazakhstan, matched against names in the Document Vault.
    private var missingDocuments: some View {
        let names = store.documents.map { ($0.name + " " + $0.kind).lowercased() }
        let checklist: [(LocalizedStringKey, [String])] = [
            ("Паспорт", ["паспорт", "passport"]),
            ("Миграционная карта", ["миграц", "migration"]),
            ("Уведомление о прибытии / регистрация", ["регистрац", "уведомлен", "registration"]),
            ("ИИН", ["иин", "iin"]),
            ("Медицинская страховка", ["страхов", "insurance", "полис"]),
        ]
        return VStack(alignment: .leading, spacing: 10) {
            Text("Чего не хватает в сейфе").font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            ForEach(Array(checklist.enumerated()), id: \.offset) { item in
                let present = names.contains { name in item.element.1.contains { name.contains($0) } }
                HStack(spacing: 10) {
                    Image(systemName: present ? "checkmark.circle.fill" : "circle.dashed").foregroundStyle(present ? Color.emerald : Color.slate)
                    Text(item.element.0).font(.system(size: 14)).foregroundStyle(Color.ink)
                    Spacer()
                    if !present { Text("Добавьте").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.amber) }
                }
            }
            Text("Проверка по названиям файлов в сейфе. Нужный набор документов зависит от вашего статуса.").font(.system(size: 11)).foregroundStyle(Color.slate)
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private var remindersList: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Мои напоминания").font(.system(size: 16, weight: .bold, design: .rounded)).foregroundStyle(Color.ink)
            ForEach(reminders.reminders) { reminder in
                HStack {
                    Image(systemName: "bell.fill").foregroundStyle(Color.indigo)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(reminder.title).font(.system(size: 14, weight: .semibold))
                        Text(reminder.expiry.formatted(date: .long, time: .omitted)).font(.system(size: 12)).foregroundStyle(Color.slate)
                    }
                    Spacer()
                    Button(role: .destructive) { reminders.remove(reminder) } label: { Image(systemName: "trash") }
                        .accessibilityLabel("Удалить напоминание")
                }
            }
        }
        .padding(16).background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    @MainActor private func analyze(_ picked: UIImage) async {
        isProcessing = true
        chosenExpiry = nil
        defer { isProcessing = false }
        let parsed = DocumentParser.parse(await DocumentParser.recognize(picked))
        result = parsed
        documentTitle = appLocalized(parsed.kind == .passport ? "Паспорт" : "Миграционная карта")
    }

    private func addReminder(_ expiry: Date) {
        if premium.isLocked(.reminders) { notice = "Напоминания о сроках доступны в Premium."; return }
        let title = documentTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? appLocalized("Документ") : documentTitle
        Task {
            let ok = await reminders.add(title: title, expiry: expiry)
            notice = ok ? "Готово! Напомним за 30, 7 и 1 день." : "Разрешите уведомления для MigraHelp в Настройках iPhone, чтобы получать напоминания."
        }
    }
}

/// Minimal camera wrapper (system camera UI).
struct CameraPicker: UIViewControllerRepresentable {
    @Binding var image: UIImage?
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ parent: CameraPicker) { self.parent = parent }
        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            parent.image = info[.originalImage] as? UIImage
            parent.dismiss()
        }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { parent.dismiss() }
    }
}
