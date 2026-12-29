import SwiftUI

struct ChecklistView: View {
    @ObservedObject var store: MigraStore
    @StateObject private var backend = SupabaseService.shared
    private var progress: Double { store.steps.isEmpty ? 0 : Double(store.completedSteps) / Double(store.steps.count) }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 21) {
                    PageHeader(eyebrow: "Пошаговый маршрут", title: "Легализация")
                    HStack(spacing: 15) {
                        ZStack {
                            Circle().stroke(.white.opacity(0.28), lineWidth: 7)
                            Circle().trim(from: 0, to: progress).stroke(.white, style: StrokeStyle(lineWidth: 7, lineCap: .round)).rotationEffect(.degrees(-90))
                            Text("\(Int(progress * 100))%").font(.system(size: 14, weight: .bold, design: .rounded)).foregroundStyle(.white)
                        }.frame(width: 57, height: 57)
                        VStack(alignment: .leading, spacing: 5) {
                            Text("Переезд в Казахстан").font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                            Text("\(store.completedSteps) из \(store.steps.count) шагов завершено").font(.system(size: 11)).foregroundStyle(.white.opacity(0.86))
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(17).background(LinearGradient(colors: [Color.migraBlue, Color(red: 0.24, green: 0.52, blue: 0.91)], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 21))

                    HStack(spacing: 8) {
                        Image(systemName: "arrow.triangle.2.circlepath").foregroundStyle(Color.migraBlue)
                        Text("Трекер: регистрация и базовые документы").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                        Spacer()
                        Image(systemName: "chevron.down").font(.system(size: 11, weight: .bold)).foregroundStyle(.secondary)
                    }.padding(14).background(Color.card, in: RoundedRectangle(cornerRadius: 14))

                    SectionTitle(title: "Ваши шаги")
                    VStack(spacing: 0) {
                        ForEach(store.steps.indices, id: \.self) { index in
                            ProcedureStepCard(step: store.steps[index], number: index + 1, isLast: index == store.steps.count - 1) {
                                withAnimation(.spring(response: 0.38, dampingFraction: 0.78)) {
                                    store.advance(store.steps[index])
                                }
                            }
                        }
                    }.padding(.horizontal, 14).background(Color.card, in: RoundedRectangle(cornerRadius: 18))

                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: "exclamationmark.shield.fill").foregroundStyle(Color.amber)
                        Text("Сроки и перечень документов могут зависеть от гражданства и основания пребывания. Сверяйте требования с официальными источниками.")
                            .font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                    }.padding(13).background(Color.card, in: RoundedRectangle(cornerRadius: 14))
                }.padding(20).readableContent()
            }
            .background(Color.canvas)
            .toolbar(.hidden, for: .navigationBar)
            .onAppear { Task { await store.refreshProcedure() } }
            .onChange(of: backend.session?.userID) { _ in Task { await store.refreshProcedure() } }
        }
    }
}

private struct ProcedureStepCard: View {
    let step: ProcedureStep
    let number: Int
    let isLast: Bool
    let advance: () -> Void
    @State private var expanded = false

    private var statusDetail: String {
        switch step.id {
        case 1: return "Паспорт · подтверждение въезда · данные принимающей стороны"
        case 2: return "Паспорт · медстраховка · согласие собственника жилья · основание для РВП"
        case 3: return "Паспорт · адрес проживания в Казахстане"
        case 4: return "Паспорт · ИИН · подтверждение статуса (уточните в банке)"
        default: return "Паспорт · сведения о статусе · условия выбранной страховой"
        }
    }

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(spacing: 0) {
                ZStack {
                    Circle().fill(step.status.color.opacity(0.12)).frame(width: 34, height: 34)
                    if step.status == .done {
                        Image(systemName: "checkmark").font(.system(size: 13, weight: .bold)).foregroundStyle(step.status.color)
                    } else {
                        Text("\(number)").font(.system(size: 12, weight: .bold)).foregroundStyle(step.status.color)
                    }
                }
                if !isLast { Rectangle().fill(Color.gray.opacity(0.18)).frame(width: 2, height: expanded ? 123 : 69) }
            }.frame(width: 34)

            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .top, spacing: 8) {
                    Image(systemName: step.symbol).font(.system(size: 13)).foregroundStyle(Color.migraBlue).padding(.top, 2)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(LocalizedStringKey(step.title)).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.ink)
                        Text(LocalizedStringKey(step.detail)).font(.system(size: 11)).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 0)
                }
                HStack {
                    Label(LocalizedStringKey(step.status.rawValue), systemImage: step.status.symbol).font(.system(size: 10, weight: .semibold)).foregroundStyle(step.status.color)
                    Spacer()
                    Button { withAnimation(.easeInOut(duration: 0.18)) { expanded.toggle() } } label: {
                        Image(systemName: expanded ? "chevron.up" : "doc.text.magnifyingglass").font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.migraBlue)
                    }.accessibilityLabel(expanded ? "Скрыть документы" : "Показать документы")
                    Button(action: advance) {
                        Text("Изменить").font(.system(size: 10, weight: .semibold)).foregroundStyle(Color.migraBlue)
                            .padding(.horizontal, 9).padding(.vertical, 6).background(Color.migraBlue.opacity(0.08), in: Capsule())
                    }
                }
                if expanded {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("ЧТО ПОДГОТОВИТЬ").font(.system(size: 9, weight: .bold)).tracking(0.8).foregroundStyle(.secondary)
                        Text(LocalizedStringKey(statusDetail)).font(.system(size: 11)).foregroundStyle(Color.ink)
                        ForEach(Array(step.sourceURLs.enumerated()), id: \.offset) { item in
                            if let url = URL(string: item.element) {
                                Link("Официальный источник \(item.offset + 1)", destination: url).font(.system(size: 11, weight: .medium))
                            }
                        }
                        Text("Госпошлины и сроки уточняйте в официальной службе.").font(.system(size: 10)).foregroundStyle(.secondary)
                    }.padding(10).frame(maxWidth: .infinity, alignment: .leading).background(Color.canvas, in: RoundedRectangle(cornerRadius: 11))
                        .transition(.opacity.combined(with: .move(edge: .top)))
                }
                Divider().padding(.top, 4)
            }.padding(.bottom, isLast ? 3 : 13)
        }
        .padding(.top, 13)
    }
}
