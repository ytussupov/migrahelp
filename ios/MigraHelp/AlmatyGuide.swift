import MapKit
import SwiftUI

extension ModuleTheme {
    static let city = ModuleTheme(tint: Color(red: 0.93, green: 0.42, blue: 0.16), secondary: Color(red: 0.98, green: 0.70, blue: 0.24), symbol: "building.2.fill")
}

/// A curated, well-known Almaty sight. Coordinates are resolved from Apple Maps at runtime.
private struct Sight: Identifiable {
    enum Kind: String { case city, culture, nature, trip }
    let id: String
    let name: String
    let query: String
    let kind: Kind
    let symbol: String
    let summary: String
    let tip: String
}

private let sights: [Sight] = [
    Sight(id: "medeu", name: "Медеу", query: "Медеу каток Алматы", kind: .nature, symbol: "figure.skating",
          summary: "Знаменитый высокогорный каток в ущелье Медеу на высоте 1 691 м над уровнем моря.",
          tip: "Зимой работает каток, летом — прогулки в горах. Возьмите тёплую одежду: в горах прохладнее, чем в городе."),
    Sight(id: "shymbulak", name: "Шымбулак", query: "Шымбулак горнолыжный курорт", kind: .nature, symbol: "mountain.2.fill",
          summary: "Горнолыжный курорт выше Медеу, куда поднимается канатная дорога.",
          tip: "Даже летом стоит подняться ради видов. Билеты на канатную дорогу удобнее купить онлайн."),
    Sight(id: "koktobe", name: "Кок-Тобе", query: "Кок-Тобе Алматы", kind: .city, symbol: "cablecar.fill",
          summary: "Гора с телебашней, смотровой площадкой и видом на весь город.",
          tip: "Подняться можно по канатной дороге из центра. Красивее всего на закате."),
    Sight(id: "panfilov", name: "Парк 28 гвардейцев-панфиловцев", query: "Парк 28 гвардейцев-панфиловцев Алматы", kind: .culture, symbol: "tree.fill",
          summary: "Старинный парк в центре с Вознесенским собором 1907 года — деревянным храмом высотой 56 м.",
          tip: "Рядом — Музей народных музыкальных инструментов и Зелёный базар."),
    Sight(id: "zelenybazar", name: "Зелёный базар", query: "Зелёный базар Алматы", kind: .city, symbol: "basket.fill",
          summary: "Главный рынок города: фрукты, сухофрукты, мясо, молочные продукты и сладости.",
          tip: "Пробовать товар здесь принято. Наличные пригодятся, но многие продавцы принимают перевод."),
    Sight(id: "arbat", name: "Улица Жибек Жолы (Арбат)", query: "Арбат Жибек Жолы Алматы", kind: .city, symbol: "figure.walk",
          summary: "Пешеходная улица в центре с уличными музыкантами, кафе и магазинами.",
          tip: "Удобно совместить с прогулкой до Зелёного базара."),
    Sight(id: "republic", name: "Площадь Республики", query: "Площадь Республики Алматы", kind: .city, symbol: "building.columns.fill",
          summary: "Главная площадь города с монументом Независимости.",
          tip: "Рядом — Музей истории Алматы и проспект Абая."),
    Sight(id: "museum", name: "Центральный государственный музей", query: "Центральный государственный музей Республики Казахстан Алматы", kind: .culture, symbol: "building.columns",
          summary: "Крупнейший музей Алматы и один из крупнейших музеев Центральной Азии: история, археология и культура Казахстана.",
          tip: "Закладывайте 2–3 часа. Проверьте часы работы и выходной день на сайте музея."),
    Sight(id: "kasteev", name: "Музей искусств им. Кастеева", query: "Музей искусств имени Кастеева Алматы", kind: .culture, symbol: "paintpalette.fill",
          summary: "Крупнейший художественный музей Казахстана: более 23 000 произведений казахстанского и мирового искусства.",
          tip: "Хорошее место для дождливого дня."),
    Sight(id: "opera", name: "Театр оперы и балета им. Абая", query: "Театр оперы и балета имени Абая Алматы", kind: .culture, symbol: "theatermasks.fill",
          summary: "Главный оперный театр города в историческом здании.",
          tip: "Билеты лучше покупать заранее на официальном сайте театра."),
    Sight(id: "mosque", name: "Центральная мечеть", query: "Центральная мечеть Алматы", kind: .culture, symbol: "moon.stars.fill",
          summary: "Одна из крупнейших мечетей Казахстана.",
          tip: "Соблюдайте дресс-код: закрытые плечи и колени, женщинам — платок."),
    Sight(id: "firstpark", name: "Парк Первого Президента", query: "Парк Первого Президента Алматы", kind: .city, symbol: "leaf.fill",
          summary: "Большой парк с фонтанами и видом на горы на юге города.",
          tip: "Лучшее время — вечер, когда работают фонтаны."),
    Sight(id: "botanic", name: "Ботанический сад", query: "Главный ботанический сад Алматы", kind: .nature, symbol: "camera.macro",
          summary: "Зелёная зона в городе с коллекцией растений и прогулочными аллеями.",
          tip: "Вход платный; часы работы зависят от сезона."),
    Sight(id: "bao", name: "Большое Алматинское озеро", query: "Большое Алматинское озеро", kind: .trip, symbol: "water.waves",
          summary: "Бирюзовое горное озеро на высоте 2 511 м, примерно в 15 км к югу от центра.",
          tip: "Озеро находится в Иле-Алатауском национальном парке: въезд платный, купаться запрещено — это источник питьевой воды для города. Перед поездкой проверьте, открыт ли въезд."),
    Sight(id: "charyn", name: "Чарынский каньон", query: "Чарынский каньон", kind: .trip, symbol: "sun.max.fill",
          summary: "Каньон около 200 км от Алматы, который часто сравнивают с Гранд-Каньоном.",
          tip: "Поездка на целый день. Возьмите воду, головной убор и удобную обувь."),
    Sight(id: "kolsai", name: "Кольсайские озёра", query: "Кольсайские озёра", kind: .trip, symbol: "tent.fill",
          summary: "Цепочка горных озёр в национальном парке, примерно в 300 км от города.",
          tip: "Лучше ехать с ночёвкой или с организованным туром."),
]

/// Places found live in Apple Maps for a category.
private struct GuidePlace: Identifiable, Hashable {
    let id: String
    let name: String
    let address: String
    let coordinate: CLLocationCoordinate2D
    let phone: String?
    let url: URL?
    var rating: Double? = nil
    var reviewCount = 0
    var rubric: String? = nil
    var twoGISID: String? = nil
    static func == (lhs: Self, rhs: Self) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

struct AlmatyGuideView: View {
    private enum Section: String, CaseIterable, Identifiable {
        case sights, food, hotels, golden, trips
        var id: String { rawValue }
        var title: LocalizedStringKey {
            switch self {
            case .sights: return "Достопримечательности"
            case .food: return "Где поесть"
            case .hotels: return "Отели"
            case .golden: return "Золотой квадрат"
            case .trips: return "За город"
            }
        }
        var symbol: String {
            switch self {
            case .sights: return "star.fill"
            case .food: return "fork.knife"
            case .hotels: return "bed.double.fill"
            case .golden: return "square.grid.3x3.fill"
            case .trips: return "car.fill"
            }
        }
    }

    @State private var section: Section = .sights
    @State private var places: [GuidePlace] = []
    @State private var sightCoordinates: [String: CLLocationCoordinate2D] = [:]
    @State private var isLoading = false
    @State private var selectedSight: Sight?
    @State private var selectedPlace: GuidePlace?
    @State private var usesTwoGIS = false

    private static let almaty = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 43.238, longitude: 76.945),
                                                   span: MKCoordinateSpan(latitudeDelta: 0.20, longitudeDelta: 0.24))
    /// The "Golden Square" is usually the central district between Abay, Al-Farabi, Nazarbayev and Dostyk avenues.
    private static let goldenSquare = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 43.2255, longitude: 76.952),
                                                         span: MKCoordinateSpan(latitudeDelta: 0.022, longitudeDelta: 0.024))

    private var visibleSights: [Sight] {
        sights.filter { section == .trips ? $0.kind == .trip : $0.kind != .trip }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ModuleHero(theme: .city, eyebrow: "Онлайн-гид", title: "Алматы",
                           subtitle: "Достопримечательности, где поесть, отели, Золотой квадрат и поездки в горы.")
                chips
                map
                if section == .golden {
                    NoticeCard(text: "Золотым квадратом обычно называют престижный центральный район между проспектами Абая, Аль-Фараби, Назарбаева и Достык: старые кварталы, кафе, бутики и парки.",
                               symbol: "info.circle.fill", tint: ModuleTheme.city.tint)
                }
                if section == .sights || section == .trips {
                    ForEach(visibleSights) { sight in
                        Button { selectedSight = sight } label: {
                            ModuleRow(symbol: sight.symbol, tint: ModuleTheme.city.tint, title: LocalizedStringKey(sight.name), detail: LocalizedStringKey(sight.summary))
                        }.buttonStyle(.plain)
                    }
                } else {
                    if isLoading { ProgressView().frame(maxWidth: .infinity).padding() }
                    ForEach(places) { place in
                        Button { selectedPlace = place } label: {
                            ModuleRow(symbol: section.symbol, tint: ModuleTheme.city.tint, title: LocalizedStringKey(place.name),
                                      detail: LocalizedStringKey([place.rubric, place.address].compactMap { $0 }.joined(separator: " · ")),
                                      badge: place.rating.map { String(format: "★ %.1f", $0) })
                        }.buttonStyle(.plain)
                    }
                    if !isLoading && places.isEmpty {
                        Text("Не удалось загрузить места. Проверьте интернет.").font(.system(size: 13)).foregroundStyle(Color.slate)
                    }
                    Text(usesTwoGIS ? "Данные и рейтинги 2ГИС, отсортировано по рейтингу. Мы не получаем плату за размещение." : "Результаты Apple Maps. Мы не получаем плату за размещение; отзывы пишут пользователи MigraHelp.")
                        .font(.system(size: 11)).foregroundStyle(Color.slate)
                }
                PartnerOffersSection(module: "general", tint: ModuleTheme.city.tint)
                NoticeCard(text: "Часы работы, цены и доступ к горным локациям меняются. Перед поездкой проверьте актуальную информацию.")
            }
            .padding(20).readableContent()
        }
        .background(Color.canvas.ignoresSafeArea())
        .navigationTitle("Гид по Алматы").navigationBarTitleDisplayMode(.inline)
        .task { await resolveSights() }
        .task(id: section) { await loadPlaces() }
        .sheet(item: $selectedSight) { sight in SightSheet(sight: sight, coordinate: sightCoordinates[sight.id]) }
        .sheet(item: $selectedPlace) { place in GuidePlaceSheet(place: place) }
    }

    private var chips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(Section.allCases) { item in
                    let selected = section == item
                    Button { withAnimation(.easeInOut(duration: 0.2)) { section = item } } label: {
                        Label(item.title, systemImage: item.symbol).font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(selected ? Color.white : Color.ink)
                            .padding(.horizontal, 14).padding(.vertical, 10)
                            .background(selected ? ModuleTheme.city.tint : Color.card, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }
    }

    private var map: some View {
        let pins: [MapPin] = (section == .sights || section == .trips)
            ? visibleSights.compactMap { sight in sightCoordinates[sight.id].map { MapPin(id: sight.id, coordinate: $0) } }
            : places.map { MapPin(id: $0.id, coordinate: $0.coordinate) }
        let region = section == .golden ? Self.goldenSquare : section == .trips
            ? MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 43.20, longitude: 78.0), span: MKCoordinateSpan(latitudeDelta: 2.2, longitudeDelta: 3.8))
            : Self.almaty
        return Map(coordinateRegion: .constant(region), annotationItems: pins) { pin in
            MapAnnotation(coordinate: pin.coordinate) {
                Image(systemName: section.symbol).font(.system(size: 11, weight: .bold)).foregroundStyle(.white)
                    .frame(width: 28, height: 28).background(ModuleTheme.city.tint, in: Circle()).overlay(Circle().stroke(.white, lineWidth: 2))
            }
        }
        .id(section)
        .frame(height: 220)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private struct MapPin: Identifiable { let id: String; let coordinate: CLLocationCoordinate2D }

    @MainActor private func resolveSights() async {
        guard sightCoordinates.isEmpty else { return }
        let wide = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: 43.4, longitude: 77.6), span: MKCoordinateSpan(latitudeDelta: 3, longitudeDelta: 4))
        for sight in sights {
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = sight.query
            request.region = wide
            if let item = try? await MKLocalSearch(request: request).start().mapItems.first {
                sightCoordinates[sight.id] = item.placemark.coordinate
            }
        }
    }

    private struct TwoGISResponse: Decodable {
        struct Item: Decodable {
            let id: String, name: String, address: String, latitude: Double, longitude: Double
            let rating: Double?, reviewCount: Int?, rubric: String?, phone: String?
            enum CodingKeys: String, CodingKey {
                case id, name, address, latitude, longitude, rating, rubric, phone, reviewCount = "review_count"
            }
        }
        let places: [Item]
    }

    /// 2GIS (with ratings) when configured on the server; Apple Maps otherwise.
    @MainActor private func loadPlaces() async {
        guard section == .food || section == .hotels || section == .golden else { places = []; return }
        if AppConfig.shared.features.places2GIS,
           let data = try? await SupabaseService.shared.publicPost(path: "functions/v1/city-guide", body: ["section": section.rawValue]),
           let response = try? JSONDecoder().decode(TwoGISResponse.self, from: data), !response.places.isEmpty {
            places = response.places.map {
                GuidePlace(id: $0.id, name: $0.name, address: $0.address, coordinate: CLLocationCoordinate2D(latitude: $0.latitude, longitude: $0.longitude),
                           phone: $0.phone, url: URL(string: "https://2gis.kz/almaty/firm/\($0.id)"),
                           rating: $0.rating, reviewCount: $0.reviewCount ?? 0, rubric: $0.rubric, twoGISID: $0.id)
            }
            usesTwoGIS = true
            return
        }
        usesTwoGIS = false
        await loadApplePlaces()
    }

    @MainActor private func loadApplePlaces() async {
        let filter: (MKPointOfInterestFilter, MKCoordinateRegion)?
        switch section {
        case .food: filter = (MKPointOfInterestFilter(including: [.restaurant, .cafe, .bakery]), Self.almaty)
        case .hotels: filter = (MKPointOfInterestFilter(including: [.hotel]), Self.almaty)
        case .golden: filter = (MKPointOfInterestFilter(including: [.restaurant, .cafe, .hotel, .museum, .park]), Self.goldenSquare)
        default: filter = nil
        }
        guard let filter else { places = []; return }
        isLoading = true
        defer { isLoading = false }
        // Points-of-interest search is limited to the region (a text query may return places in other cities).
        // Each request returns places near its center, so the region is split into a 3×3 grid to cover the city.
        let region = filter.1
        var items: [MKMapItem] = []
        for row in 0..<3 {
            for column in 0..<3 {
                let cell = MKCoordinateRegion(
                    center: CLLocationCoordinate2D(latitude: region.center.latitude + (Double(row) - 1) * region.span.latitudeDelta / 3,
                                                   longitude: region.center.longitude + (Double(column) - 1) * region.span.longitudeDelta / 3),
                    span: MKCoordinateSpan(latitudeDelta: region.span.latitudeDelta / 3, longitudeDelta: region.span.longitudeDelta / 3))
                let request = MKLocalPointsOfInterestRequest(coordinateRegion: cell)
                request.pointOfInterestFilter = filter.0
                items += (try? await MKLocalSearch(request: request).start().mapItems.prefix(6)) ?? []
                if Task.isCancelled { return }
            }
        }
        var seenNames = Set<String>()
        items = items.filter { seenNames.insert(($0.name ?? "").lowercased()).inserted }
        places = items.compactMap { item in
            guard let name = item.name else { return nil }
            let point = item.placemark.coordinate
            guard abs(point.latitude - region.center.latitude) <= region.span.latitudeDelta,
                  abs(point.longitude - region.center.longitude) <= region.span.longitudeDelta else { return nil }
            let address = [item.placemark.thoroughfare, item.placemark.subThoroughfare].compactMap { $0 }.joined(separator: ", ")
            // Same key format as the main map, so reviews are shared between both screens.
            return GuidePlace(id: "apple-\(Int(point.latitude * 100_000))-\(Int(point.longitude * 100_000))", name: name,
                              address: address.isEmpty ? appLocalized("Алматы") : address, coordinate: point, phone: item.phoneNumber, url: item.url)
        }
    }
}

private struct SightSheet: View {
    let sight: Sight
    let coordinate: CLLocationCoordinate2D?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 12) {
                        Image(systemName: sight.symbol).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                            .frame(width: 50, height: 50).background(ModuleTheme.city.gradient, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                        Text(LocalizedStringKey(sight.name)).font(.system(size: 22, weight: .bold, design: .rounded))
                    }
                    Text(LocalizedStringKey(sight.summary)).font(.system(size: 15)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                    NoticeCard(text: LocalizedStringKey(sight.tip), symbol: "lightbulb.fill", tint: ModuleTheme.city.tint)
                    DirectionsButton(name: sight.name, coordinate: coordinate, query: sight.query)
                    Divider()
                    PlaceReviewsSection(placeKey: "guide.\(sight.id)", placeName: sight.name)
                }
                .padding(20)
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

private struct GuidePlaceSheet: View {
    let place: GuidePlace
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text(place.name).font(.system(size: 22, weight: .bold, design: .rounded))
                    if let rating = place.rating {
                        Label("\(String(format: "%.1f", rating)) · отзывов в 2ГИС: \(place.reviewCount)", systemImage: "star.fill")
                            .font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.amber)
                    }
                    if let rubric = place.rubric { Text(rubric).font(.system(size: 13)).foregroundStyle(Color.slate) }
                    Label(place.address, systemImage: "mappin.and.ellipse").font(.system(size: 14))
                    if let phone = place.phone, let url = URL(string: "tel:\(phone.filter { $0.isNumber || $0 == "+" })") {
                        Link(destination: url) { Label(phone, systemImage: "phone.fill").font(.system(size: 14, weight: .semibold)) }
                    }
                    if let url = place.url {
                        Link(destination: url) {
                            Label(place.twoGISID == nil ? "Сайт" : "Открыть в 2ГИС", systemImage: place.twoGISID == nil ? "safari.fill" : "map.fill")
                                .font(.system(size: 14, weight: .semibold))
                        }
                    }
                    DirectionsButton(name: place.name, coordinate: place.coordinate, query: place.name)
                    Text(place.twoGISID == nil ? "Данные Apple Maps. Часы работы и цены уточняйте у заведения." : "Данные 2ГИС. Часы работы и цены уточняйте у заведения.")
                        .font(.system(size: 11)).foregroundStyle(Color.slate)
                    Divider()
                    PlaceReviewsSection(placeKey: place.id, placeName: place.name)
                }
                .padding(20)
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .navigationBarTrailing) { Button("Закрыть") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

private struct DirectionsButton: View {
    let name: String
    let coordinate: CLLocationCoordinate2D?
    let query: String
    @Environment(\.openURL) private var openURL

    var body: some View {
        Button {
            var components = URLComponents(string: "https://maps.apple.com/")!
            if let coordinate {
                components.queryItems = [URLQueryItem(name: "daddr", value: "\(coordinate.latitude),\(coordinate.longitude)"), URLQueryItem(name: "q", value: name)]
            } else {
                components.queryItems = [URLQueryItem(name: "q", value: query)]
            }
            if let url = components.url { openURL(url) }
        } label: {
            Label("Маршрут", systemImage: "arrow.triangle.turn.up.right.diamond.fill").font(.system(size: 15, weight: .bold))
                .frame(maxWidth: .infinity).frame(height: 50).foregroundStyle(.white)
                .background(ModuleTheme.city.tint, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
    }
}
