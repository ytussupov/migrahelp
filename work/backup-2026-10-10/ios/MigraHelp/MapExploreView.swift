import MapKit
import SwiftUI

private struct PlaceMapPin: Identifiable {
    let places: [MigraPlace]
    let coordinate: CLLocationCoordinate2D
    var id: String { places.map(\.id).sorted().joined(separator: ":") }
}

struct MapExploreView: View {
    @ObservedObject var store: MigraStore
    @StateObject private var backend = SupabaseService.shared
    @State private var category: PlaceCategory = .all
    @State private var query = ""
    @State private var region = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: 43.243, longitude: 76.950),
        span: MKCoordinateSpan(latitudeDelta: 0.22, longitudeDelta: 0.28)
    )
    @State private var selectedPlace: MigraPlace?
    @State private var showFilters = false
    @State private var isDiscoveringPlaces = false
    @State private var mapError: String?

    private var filtered: [MigraPlace] {
        return store.places.filter { place in
            (category == .all || place.category == category) &&
            (query.isEmpty || place.name.localizedCaseInsensitiveContains(query) || place.address.localizedCaseInsensitiveContains(query))
        }
    }
    private var pinGroups: [PlaceMapPin] {
        let bucket = max(0.0015, min(region.span.latitudeDelta / 3, 0.01))
        let groups = Dictionary(grouping: filtered) { place in
            "\(Int(floor(place.latitude / bucket))):\(Int(floor(place.longitude / bucket)))"
        }
        return groups.values.map { places in
            let latitude = places.map(\.latitude).reduce(0, +) / Double(places.count)
            let longitude = places.map(\.longitude).reduce(0, +) / Double(places.count)
            return PlaceMapPin(places: places, coordinate: CLLocationCoordinate2D(latitude: latitude, longitude: longitude))
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("ВАШ ГОРОД").font(.system(size: 10, weight: .bold)).tracking(1.1).foregroundStyle(Color.migraBlue)
                    HStack(spacing: 7) {
                        Text("Алматы").font(.system(size: 25, weight: .bold, design: .rounded))
                        Image(systemName: "chevron.down").font(.system(size: 12, weight: .bold)).foregroundStyle(.secondary)
                    }
                }
                Spacer()
                Button { showFilters = true } label: {
                    Image(systemName: "slider.horizontal.3").font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 44, height: 44).background(Color.migraBlue.opacity(0.08), in: Circle())
                }.accessibilityLabel("Фильтры карты")
            }.padding(.horizontal, 20).padding(.top, 8).padding(.bottom, 12)

            HStack(spacing: 9) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("Места, услуги, жильё…", text: $query).font(.system(size: 14))
                if !query.isEmpty { Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.tertiary) } }
            }.padding(.horizontal, 14).frame(height: 46).background(Color.card, in: RoundedRectangle(cornerRadius: 14)).padding(.horizontal, 18).padding(.bottom, 11)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(PlaceCategory.allCases) { item in
                        Button { withAnimation(.easeInOut(duration: 0.2)) { category = item } } label: {
                            Text(item.localizedTitle).font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(category == item ? .white : Color.ink)
                                .padding(.horizontal, 14).padding(.vertical, 9)
                                .background(category == item ? Color.migraBlue : Color.card, in: Capsule())
                        }.buttonStyle(.plain)
                    }
                }.padding(.horizontal, 18)
            }.padding(.bottom, 11)

            Map(coordinateRegion: $region, annotationItems: pinGroups) { pin in
                    MapAnnotation(coordinate: pin.coordinate) {
                        Button {
                            if pin.places.count == 1, let place = pin.places.first { selectedPlace = place }
                            else {
                                withAnimation(.spring(response: 0.4, dampingFraction: 0.78)) {
                                    region = MKCoordinateRegion(center: pin.coordinate, span: MKCoordinateSpan(latitudeDelta: max(region.span.latitudeDelta / 2.8, 0.003), longitudeDelta: max(region.span.longitudeDelta / 2.8, 0.003)))
                                }
                            }
                        } label: {
                            if pin.places.count > 1 {
                                Text("\(pin.places.count)").font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(.white)
                                    .frame(width: 38, height: 38).background(Color.indigo, in: Circle()).overlay(Circle().stroke(.white, lineWidth: 2))
                                    .shadow(color: .black.opacity(0.18), radius: 4, y: 2)
                            } else if let place = pin.places.first {
                                VStack(spacing: 0) {
                                    Image(systemName: place.symbol).font(.system(size: 14, weight: .bold)).foregroundStyle(.white)
                                        .frame(width: 35, height: 35).background(pinColor(place.category), in: Circle())
                                        .overlay(Circle().stroke(.white, lineWidth: 2))
                                    Image(systemName: "triangle.fill").font(.system(size: 7)).rotationEffect(.degrees(180)).foregroundStyle(pinColor(place.category)).offset(y: -1)
                                }.shadow(color: .black.opacity(0.18), radius: 4, y: 2)
                            }
                        }.buttonStyle(.plain)
                    }
            }
            .overlay(alignment: .topTrailing) {
                Button {
                    withAnimation(.easeInOut(duration: 0.25)) {
                        region = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 43.238, longitude: 76.945), span: MKCoordinateSpan(latitudeDelta: 0.22, longitudeDelta: 0.28))
                    }
                } label: {
                    Image(systemName: "location.north.fill").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 40, height: 40).background(Color.card, in: Circle()).shadow(color: .black.opacity(0.12), radius: 7, y: 3)
                }.padding(12).accessibilityLabel("Показать Алматы")
            }
            .frame(height: 305)
            .clipShape(RoundedRectangle(cornerRadius: 22))
            .padding(.horizontal, 12)

            HStack(spacing: 6) {
                if isDiscoveringPlaces { ProgressView().controlSize(.mini) }
                if isDiscoveringPlaces {
                    Text("Загрузка данных 2ГИС…").font(.system(size: 10)).foregroundStyle(.secondary)
                } else {
                    Text("Места:").font(.system(size: 10)).foregroundStyle(.secondary)
                    Text("\(filtered.count)").font(.system(size: 10, weight: .semibold)).foregroundStyle(.secondary)
                    Text("· Алматы ·").font(.system(size: 10)).foregroundStyle(.secondary)
                    Text(store.placeSource.localizedTitle).font(.system(size: 10)).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
            }.padding(.horizontal, 19).padding(.top, 8)
            if let mapError {
                HStack(spacing: 8) {
                    Text(LocalizedStringKey(mapError)).font(.system(size: 11)).foregroundStyle(.secondary)
                    Button("Повторить") {
                        store.hasLoadedAlmatyPlaces = false
                        Task { await loadAlmatyPlaces() }
                    }.font(.system(size: 11, weight: .semibold))
                }.padding(.horizontal, 20).padding(.top, 3)
            }

            HStack {
                SectionTitle(title: "Места Алматы", action: { category = .all }, actionTitle: "Сбросить")
            }.padding(.horizontal, 20).padding(.top, 17).padding(.bottom, 9)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(filtered) { place in
                        PlaceCard(place: place, isSelected: selectedPlace?.id == place.id) { selectedPlace = place }
                    }
                    if filtered.isEmpty {
                        Text("Ничего не найдено. Попробуйте изменить запрос или фильтр.")
                            .font(.system(size: 13)).foregroundStyle(.secondary).frame(width: 290, height: 118)
                    }
                }.padding(.horizontal, 16).padding(.bottom, 9)
            }
            Spacer(minLength: 0)
        }
        .background(Color.canvas.ignoresSafeArea())
        .sheet(isPresented: $showFilters) { MapFilterSheet(category: $category) }
        .sheet(item: $selectedPlace) { place in PlaceDetailSheet(place: place) }
        .onAppear { Task { await loadAlmatyPlaces() } }
        .onChange(of: backend.session?.userID) { userID in
            if userID != nil, store.placeSource != .twoGIS {
                store.hasLoadedAlmatyPlaces = false
                Task { await loadAlmatyPlaces() }
            }
        }
    }

    private func pinColor(_ category: PlaceCategory) -> Color {
        switch category {
        case .housing: return .emerald
        case .embassy: return .indigo
        default: return .migraBlue
        }
    }

    private func loadAlmatyPlaces() async {
        guard !isDiscoveringPlaces else { return }
        guard !store.hasLoadedAlmatyPlaces else { return }
        isDiscoveringPlaces = true
        defer { isDiscoveringPlaces = false }
        if backend.isConfigured, backend.session != nil {
            do {
                store.places = try await SupabaseService.shared.fetchAlmatyPlaces(category: .all)
                store.placeSource = .twoGIS
                store.hasLoadedAlmatyPlaces = true
                mapError = nil
                return
            } catch {
                mapError = "2ГИС пока недоступен. Показываем актуальные места из Apple Maps."
            }
        }

        let livePlaces = await searchAlmatyInAppleMaps()
        store.places = livePlaces
        store.placeSource = .appleMaps
        store.hasLoadedAlmatyPlaces = !livePlaces.isEmpty
        if livePlaces.isEmpty { mapError = "Не удалось загрузить места. Проверьте интернет и попробуйте снова." }
    }

    private func searchAlmatyInAppleMaps() async -> [MigraPlace] {
        let searches: [(String, PlaceCategory, String)] = [
            ("банки и банкоматы", .bank, "building.columns.fill"),
            ("ЦОН ХҚКО центр обслуживания населения", .service, "building.2.fill"),
            ("поликлиники и больницы", .health, "cross.case.fill"),
            ("отели гостиницы и хостелы", .housing, "bed.double.fill"),
            ("посольства и консульства", .embassy, "building.columns.fill"),
            ("нотариусы юристы и бюро переводов", .legal, "signature"),
            ("школы языковые школы и детские сады", .education, "book.closed.fill"),
            ("операторы связи и SIM-карты", .connection, "simcard.fill")
        ]
        let searchRegion = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 43.238, longitude: 76.945),
            span: MKCoordinateSpan(latitudeDelta: 0.48, longitudeDelta: 0.55)
        )
        var results: [MigraPlace] = []
        for (term, category, symbol) in searches {
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = "\(term) Алматы"
            request.region = searchRegion
            request.resultTypes = .pointOfInterest
            do {
                let response = try await MKLocalSearch(request: request).start()
                for item in response.mapItems.prefix(40) {
                    guard let name = item.name, !name.isEmpty else { continue }
                    let point = item.placemark.coordinate
                    guard CLLocationCoordinate2DIsValid(point), (43.0...43.55).contains(point.latitude), (76.55...77.2).contains(point.longitude) else { continue }
                    let addressParts = [item.placemark.thoroughfare, item.placemark.subThoroughfare, item.placemark.locality]
                        .compactMap { $0 }.filter { !$0.isEmpty }
                    let address = addressParts.isEmpty ? "Алматы" : addressParts.joined(separator: ", ")
                    let identifier = "apple-\(Int(point.latitude * 100_000))-\(Int(point.longitude * 100_000))"
                    let place = MigraPlace(id: identifier, name: name, category: category,
                        detail: "Apple Maps · актуальные данные каталога", address: address, rating: "—",
                        symbol: symbol, latitude: point.latitude, longitude: point.longitude, source: .appleMaps)
                    if !results.contains(where: { $0.id == place.id || CLLocation(latitude: $0.latitude, longitude: $0.longitude).distance(from: CLLocation(latitude: point.latitude, longitude: point.longitude)) < 45 }) {
                        results.append(place)
                    }
                }
            } catch {
                continue
            }
        }
        return results
    }
}

private struct PlaceCard: View {
    let place: MigraPlace
    let isSelected: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    Image(systemName: place.symbol).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 31, height: 31).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
                    Text(place.category.localizedTitle).font(.system(size: 10, weight: .semibold)).foregroundStyle(.secondary)
                    Spacer(minLength: 4)
                    if place.rating != "—" {
                        Image(systemName: "star.fill").font(.system(size: 10)).foregroundStyle(Color.amber)
                        Text(place.rating).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.ink)
                    }
                }
                Text(place.name).font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink).lineLimit(1)
                Text(LocalizedStringKey(place.detail)).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1)
                if place.registrationAvailable {
                    Label("Регистрация гостей", systemImage: "checkmark.circle.fill").font(.system(size: 10, weight: .semibold)).foregroundStyle(Color.migraMint)
                }
            }
            .padding(13).frame(width: 255, height: place.registrationAvailable ? 122 : 106, alignment: .leading)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 17))
            .overlay(RoundedRectangle(cornerRadius: 17).stroke(isSelected ? Color.migraBlue : .clear, lineWidth: 1.5))
        }.buttonStyle(.plain)
    }
}

private struct MapFilterSheet: View {
    @Binding var category: PlaceCategory
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section("Категории мест") {
                    ForEach(PlaceCategory.allCases) { item in
                        Button { category = item; dismiss() } label: {
                            HStack { Text(item.localizedTitle).foregroundStyle(Color.ink); Spacer(); if category == item { Image(systemName: "checkmark").foregroundStyle(Color.migraBlue) } }
                        }
                    }
                }
                Section { Label("Показываются реальные места Алматы. Источник данных указан над списком.", systemImage: "info.circle").font(.footnote).foregroundStyle(.secondary) }
            }
            .navigationTitle("Фильтры карты")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Готово") { dismiss() } } }
        }.presentationDetents([.medium])
    }
}

private struct PlaceDetailSheet: View {
    let place: MigraPlace
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @AppStorage("migrahelp.saved_map_place_ids") private var savedMapPlaceIDs = "[]"
    @State private var isSaved = false
    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 18) {
                HStack(spacing: 12) {
                    Image(systemName: place.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(Color.migraBlue).frame(width: 52, height: 52).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 15))
                    VStack(alignment: .leading, spacing: 5) { Text(place.name).font(.system(size: 19, weight: .bold)); Text(LocalizedStringKey(place.detail)).font(.system(size: 12)).foregroundStyle(.secondary) }
                }
                Label(place.address, systemImage: "mappin.and.ellipse").font(.system(size: 14)).foregroundStyle(Color.ink)
                Label("Проверьте часы работы перед визитом", systemImage: "clock").font(.system(size: 13)).foregroundStyle(.secondary)
                Label(LocalizedStringKey(place.source == .twoGIS ? "Данные каталога 2ГИС. Уточните часы работы перед визитом." : "Результат поиска Apple Maps. Проверьте часы работы перед визитом."), systemImage: "info.circle")
                    .font(.system(size: 12)).foregroundStyle(.secondary)
                if place.source == .twoGIS, let url = URL(string: "https://2gis.kz/almaty/firm/\(place.id)") {
                    Link("Открыть карточку в 2ГИС", destination: url).font(.system(size: 13, weight: .semibold))
                } else if let url = URL(string: "https://maps.apple.com/?ll=\(place.latitude),\(place.longitude)&q=\(place.name.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "Almaty")") {
                    Link("Открыть место в Картах", destination: url).font(.system(size: 13, weight: .semibold))
                }
                if place.registrationAvailable { Label("Место указывает регистрацию гостей — подтвердите условия напрямую.", systemImage: "checkmark.shield").font(.system(size: 13)).foregroundStyle(Color.migraMint) }
                HStack(spacing: 10) {
                    Button(action: openDirections) { Label("Маршрут", systemImage: "arrow.triangle.turn.up.right.diamond.fill").frame(maxWidth: .infinity).padding(14).background(Color.migraBlue, in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(.white).font(.system(size: 14, weight: .semibold)) }
                    Button(action: toggleSaved) {
                        Image(systemName: isSaved ? "bookmark.fill" : "bookmark")
                            .frame(width: 48, height: 48).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(Color.migraBlue)
                    }.accessibilityLabel(isSaved ? "Убрать из сохранённых" : "Сохранить место")
                }
                Spacer()
            }.padding(20).navigationTitle("Место на карте").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
                .onAppear { loadSavedState() }
        }.presentationDetents([.medium, .large])
    }

    private func loadSavedState() {
        isSaved = savedIDs.contains(place.id)
    }

    private func toggleSaved() {
        var ids = savedIDs
        if ids.contains(place.id) { ids.remove(place.id) } else { ids.insert(place.id) }
        savedMapPlaceIDs = String(data: (try? JSONEncoder().encode(ids.sorted())) ?? Data("[]".utf8), encoding: .utf8) ?? "[]"
        isSaved = ids.contains(place.id)
    }

    private var savedIDs: Set<String> {
        guard let data = savedMapPlaceIDs.data(using: .utf8),
              let ids = try? JSONDecoder().decode([String].self, from: data) else { return [] }
        return Set(ids)
    }

    private func openDirections() {
        let url = URL(string: "https://maps.apple.com/?daddr=\(place.latitude),\(place.longitude)&q=\(place.name.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "MigraHelp")")
        if let url { openURL(url) }
    }
}
