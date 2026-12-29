import MapKit
import SwiftUI

private struct PlaceMapPin: Identifiable {
    let places: [MigraPlace]
    let coordinate: CLLocationCoordinate2D
    var id: String { places.map(\.id).sorted().joined(separator: ":") }
}

enum MapCity: String, CaseIterable, Identifiable {
    case almaty, astana, paris, london, newYork, istanbul, dubai
    var id: String { rawValue }
    static func destination(countryCode: String, cityName: String) -> MapCity {
        switch countryCode.uppercased() {
        case "FR": return .paris
        case "US": return .newYork
        case "GB", "UK": return .london
        case "TR": return .istanbul
        case "AE": return .dubai
        default:
            return cityName.localizedCaseInsensitiveContains("almaty") || cityName.localizedCaseInsensitiveContains("алматы") ? .almaty : .astana
        }
    }
    var title: LocalizedStringKey {
        switch self {
        case .almaty: return "Алматы"
        case .astana: return "Астана"
        case .paris: return "Париж"
        case .london: return "Лондон"
        case .newYork: return "Нью-Йорк"
        case .istanbul: return "Стамбул"
        case .dubai: return "Дубай"
        }
    }
    var queryName: String {
        switch self {
        case .almaty: return "Almaty"
        case .astana: return "Astana"
        case .paris: return "Paris"
        case .london: return "London"
        case .newYork: return "New York"
        case .istanbul: return "Istanbul"
        case .dubai: return "Dubai"
        }
    }
    var center: CLLocationCoordinate2D {
        switch self {
        case .almaty: return CLLocationCoordinate2D(latitude: 43.238, longitude: 76.945)
        case .astana: return CLLocationCoordinate2D(latitude: 51.1694, longitude: 71.4491)
        case .paris: return CLLocationCoordinate2D(latitude: 48.8566, longitude: 2.3522)
        case .london: return CLLocationCoordinate2D(latitude: 51.5072, longitude: -0.1276)
        case .newYork: return CLLocationCoordinate2D(latitude: 40.7128, longitude: -74.0060)
        case .istanbul: return CLLocationCoordinate2D(latitude: 41.0082, longitude: 28.9784)
        case .dubai: return CLLocationCoordinate2D(latitude: 25.2048, longitude: 55.2708)
        }
    }
    var latitudeBounds: ClosedRange<Double> {
        switch self {
        case .almaty: return 43.0...43.55
        case .astana: return 50.9...51.45
        case .paris: return 48.65...49.05
        case .london: return 51.25...51.8
        case .newYork: return 40.45...41.0
        case .istanbul: return 40.8...41.35
        case .dubai: return 24.75...25.4
        }
    }
    var longitudeBounds: ClosedRange<Double> {
        switch self {
        case .almaty: return 76.55...77.2
        case .astana: return 71.1...71.85
        case .paris: return 2.05...2.65
        case .london: return -0.55...0.35
        case .newYork: return -74.35 ... -73.65
        case .istanbul: return 28.5...29.45
        case .dubai: return 54.9...55.65
        }
    }
    /// Sprawling metro areas open with a wider map span.
    var isLargeMetro: Bool { self == .newYork || self == .istanbul || self == .dubai }
    var searchTerms: [(String, PlaceCategory, String)] {
        let cityQueries: [(String, PlaceCategory, String)]
        switch self {
        case .almaty:
            cityQueries = [
                ("банки и банкоматы", .bank, "building.columns.fill"), ("ЦОН ХҚКО центр обслуживания населения", .service, "building.2.fill"),
                ("миграционная служба МВД", .service, "person.text.rectangle.fill"), ("поликлиники и больницы", .health, "cross.case.fill"),
                ("отели гостиницы и хостелы", .housing, "bed.double.fill"), ("посольства и консульства", .embassy, "building.columns.fill"),
                ("нотариусы юристы и бюро переводов", .legal, "signature"), ("школы и языковые школы", .education, "book.closed.fill"),
                ("центры адаптации кандасов", .kandas, "sun.max.fill"), ("операторы связи и SIM-карты", .connection, "simcard.fill"),
                ("аптеки", .health, "pills.fill"), ("Казпочта отделения", .service, "envelope.fill"),
                ("центр занятости населения", .service, "briefcase.fill"), ("библиотеки", .education, "books.vertical.fill"),
                ("агентства недвижимости аренда", .housing, "house.fill")
            ]
        case .astana:
            cityQueries = [
                ("банки и банкоматы", .bank, "building.columns.fill"), ("ЦОН центр обслуживания населения Астана", .service, "building.2.fill"),
                ("миграционная служба МВД Астана", .service, "person.text.rectangle.fill"), ("поликлиники и больницы", .health, "cross.case.fill"),
                ("отели и хостелы", .housing, "bed.double.fill"), ("посольства и консульства", .embassy, "building.columns.fill"),
                ("нотариусы юристы и бюро переводов", .legal, "signature"), ("школы и языковые школы", .education, "book.closed.fill"),
                ("центры адаптации кандасов", .kandas, "sun.max.fill"), ("операторы связи и SIM-карты", .connection, "simcard.fill"),
                ("аптеки", .health, "pills.fill"), ("Казпочта отделения", .service, "envelope.fill"),
                ("центр занятости населения", .service, "briefcase.fill"), ("библиотеки", .education, "books.vertical.fill"),
                ("агентства недвижимости аренда", .housing, "house.fill")
            ]
        case .paris:
            cityQueries = [("banques et distributeurs", .bank, "building.columns.fill"), ("préfecture titres de séjour étrangers", .service, "building.2.fill"),
                ("OFII immigration office", .service, "person.text.rectangle.fill"), ("hôpitaux et centres de santé", .health, "cross.case.fill"),
                ("hôtels et auberges", .housing, "bed.double.fill"), ("ambassades et consulats", .embassy, "building.columns.fill"),
                ("avocats immigration et notaires", .legal, "signature"), ("écoles et cours de français", .education, "book.closed.fill"),
                ("association aide aux migrants", .service, "person.2.fill"), ("boutiques téléphonie carte SIM", .connection, "simcard.fill"),
                ("pharmacies", .health, "pills.fill"), ("CPAM assurance maladie", .health, "heart.text.square.fill"),
                ("bureaux de poste La Poste", .service, "envelope.fill"), ("France Travail agence", .service, "briefcase.fill"),
                ("mairie d'arrondissement", .service, "building.2.fill"), ("bibliothèques", .education, "books.vertical.fill"),
                ("agences immobilières location", .housing, "house.fill")]
        case .london:
            cityQueries = [("banks and cash points", .bank, "building.columns.fill"), ("UKVI Home Office immigration service", .service, "building.2.fill"),
                ("Citizens Advice immigration support", .service, "person.2.fill"), ("NHS hospitals and GP surgeries", .health, "cross.case.fill"),
                ("hotels and hostels", .housing, "bed.double.fill"), ("embassies and consulates", .embassy, "building.columns.fill"),
                ("immigration solicitors and notaries", .legal, "signature"), ("schools and English language schools", .education, "book.closed.fill"),
                ("local council offices", .service, "building.2.fill"), ("mobile phone and SIM card shops", .connection, "simcard.fill"),
                ("pharmacies", .health, "pills.fill"), ("post offices", .service, "envelope.fill"),
                ("Jobcentre Plus", .service, "briefcase.fill"), ("public libraries", .education, "books.vertical.fill"),
                ("letting agents", .housing, "house.fill")]
        case .newYork:
            cityQueries = [("banks and ATMs", .bank, "building.columns.fill"), ("USCIS immigration field office", .service, "building.2.fill"),
                ("Social Security Administration office", .service, "person.text.rectangle.fill"), ("hospitals and community health clinics", .health, "cross.case.fill"),
                ("hotels and hostels", .housing, "bed.double.fill"), ("embassies and consulates", .embassy, "building.columns.fill"),
                ("immigration legal aid and attorneys", .legal, "signature"), ("schools and adult education", .education, "book.closed.fill"),
                ("NYC government service center", .service, "building.2.fill"), ("mobile phone and SIM card stores", .connection, "simcard.fill"),
                ("pharmacies", .health, "pills.fill"), ("USPS post offices", .service, "envelope.fill"),
                ("DMV offices", .service, "car.fill"), ("public libraries", .education, "books.vertical.fill"),
                ("apartment rental agencies", .housing, "house.fill")]
        case .istanbul:
            cityQueries = [("banka ve ATM", .bank, "building.columns.fill"), ("İl Göç İdaresi Müdürlüğü", .service, "building.2.fill"),
                ("nüfus müdürlüğü", .service, "person.text.rectangle.fill"), ("hastane ve sağlık merkezi", .health, "cross.case.fill"),
                ("otel ve hostel", .housing, "bed.double.fill"), ("konsolosluk ve büyükelçilik", .embassy, "building.columns.fill"),
                ("noter avukat ve yeminli tercüme bürosu", .legal, "signature"), ("okul ve Türkçe kursu TÖMER", .education, "book.closed.fill"),
                ("belediye hizmet binası", .service, "building.2.fill"), ("Turkcell Vodafone Türk Telekom mağazası", .connection, "simcard.fill"),
                ("eczane", .health, "pills.fill"), ("SGK sosyal güvenlik merkezi", .health, "heart.text.square.fill"),
                ("PTT şubesi", .service, "envelope.fill"), ("vergi dairesi", .service, "doc.text.fill"),
                ("İŞKUR hizmet merkezi", .service, "briefcase.fill"), ("kütüphane", .education, "books.vertical.fill"),
                ("emlak ofisi kiralık daire", .housing, "house.fill")]
        case .dubai:
            cityQueries = [("banks and ATMs", .bank, "building.columns.fill"), ("Amer centre visa services", .service, "building.2.fill"),
                ("GDRFA customer happiness centre", .service, "person.text.rectangle.fill"), ("Tasheel MOHRE service centre", .service, "briefcase.fill"),
                ("hospitals and clinics", .health, "cross.case.fill"), ("DHA medical fitness centre", .health, "heart.text.square.fill"),
                ("hotels and hostels", .housing, "bed.double.fill"), ("embassies and consulates", .embassy, "building.columns.fill"),
                ("legal translation and notary public", .legal, "signature"), ("schools and Arabic language courses", .education, "book.closed.fill"),
                ("du and e& mobile store", .connection, "simcard.fill"), ("pharmacies صيدلية", .health, "pills.fill"),
                ("Emirates Post office", .service, "envelope.fill"), ("RTA customer happiness centre", .service, "car.fill"),
                ("public libraries", .education, "books.vertical.fill"), ("real estate agents", .housing, "house.fill")]
        }
        return cityQueries.map { ("\($0.0) \(queryName)", $0.1, $0.2) }
    }
}

struct MapExploreView: View {
    @ObservedObject var store: MigraStore
    let initialCity: MapCity?
    @StateObject private var backend = SupabaseService.shared
    @State private var category: PlaceCategory = .all
    @State private var selectedCity: MapCity
    @AppStorage("migrahelp.destinationCountry") private var preferredCountry = "KZ"
    @AppStorage("migrahelp.destinationCity") private var preferredCity = "Astana"
    @AppStorage("migrahelp.destination.owner") private var destinationOverrideOwner = ""
    @State private var appliedPreferredCity = false
    @State private var showFullScreenMap = false
    // Cache and loading state are keyed by city, so a slow request for the previous
    // destination can never replace the newly selected city's results.
    @State private var placesByCity: [MapCity: [MigraPlace]] = [:]
    @State private var sourceByCity: [MapCity: PlaceDataSource] = [:]
    @State private var loadedCities: Set<MapCity> = []
    @State private var loadingCities: Set<MapCity> = []
    @State private var errorsByCity: [MapCity: String] = [:]
    @State private var query = ""
    @State private var region = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: 43.243, longitude: 76.950),
        span: MKCoordinateSpan(latitudeDelta: 0.22, longitudeDelta: 0.28)
    )
    @State private var selectedPlace: MigraPlace?
    @State private var showFilters = false

    init(store: MigraStore, initialCity: MapCity? = nil) {
        self.store = store
        self.initialCity = initialCity
        let savedCountry = UserDefaults.standard.string(forKey: "migrahelp.destinationCountry") ?? "KZ"
        let savedCity = UserDefaults.standard.string(forKey: "migrahelp.destinationCity") ?? "Astana"
        let startingCity = initialCity ?? MapCity.destination(countryCode: savedCountry, cityName: savedCity)
        _selectedCity = State(initialValue: startingCity)
        let center = startingCity.center
        let span: CLLocationDegrees = startingCity.isLargeMetro ? 0.32 : 0.22
        _region = State(initialValue: MKCoordinateRegion(
            center: center,
            span: MKCoordinateSpan(latitudeDelta: span, longitudeDelta: span * 1.25)
        ))
    }

    private var cityPlaces: [MigraPlace] { placesByCity[selectedCity] ?? [] }
    private var isDiscoveringPlaces: Bool { loadingCities.contains(selectedCity) }
    private var mapError: String? { errorsByCity[selectedCity] }
    private var placeSource: PlaceDataSource { sourceByCity[selectedCity] ?? .appleMaps }

    private var filtered: [MigraPlace] {
        return cityPlaces.filter { place in
            (category == .all || place.category == category) &&
            (query.isEmpty || place.name.localizedCaseInsensitiveContains(query) || place.address.localizedCaseInsensitiveContains(query))
        }
    }
    private var visibleCategories: [PlaceCategory] {
        selectedCity == .almaty || selectedCity == .astana ? PlaceCategory.allCases : PlaceCategory.allCases.filter { $0 != .kandas }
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

    /// Taller map on bigger screens; the full-screen button shows it edge to edge.
    private var mapHeight: CGFloat { min(max(UIScreen.main.bounds.height * 0.46, 360), 560) }

    private var cityMap: some View {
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
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("ВАШ ГОРОД").font(.system(size: 10, weight: .bold)).tracking(1.1).foregroundStyle(Color.migraBlue)
                    HStack(spacing: 7) {
                        Text(selectedCity.title).font(.system(size: 25, weight: .bold, design: .rounded))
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
                if !query.isEmpty { Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.tertiary) }.accessibilityLabel("Очистить") }
            }.padding(.horizontal, 14).frame(height: 46).background(Color.card, in: RoundedRectangle(cornerRadius: 14)).padding(.horizontal, 18).padding(.bottom, 11)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(visibleCategories) { item in
                        Button { withAnimation(.easeInOut(duration: 0.2)) { category = item } } label: {
                        Text(categoryTitle(item, city: selectedCity)).font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(category == item ? .white : Color.ink)
                                .padding(.horizontal, 14).padding(.vertical, 9)
                                .background(category == item ? Color.migraBlue : Color.card, in: Capsule())
                        }.buttonStyle(.plain)
                    }
                }.padding(.horizontal, 18)
            }.padding(.bottom, 11)

            cityMap
            .overlay(alignment: .topTrailing) {
                Button {
                    withAnimation(.easeInOut(duration: 0.25)) {
                        region = mapRegion(for: selectedCity)
                    }
                } label: {
                    Image(systemName: "location.north.fill").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 40, height: 40).background(Color.card, in: Circle()).shadow(color: .black.opacity(0.12), radius: 7, y: 3)
                }.padding(12).accessibilityLabel(Text("Показать выбранный город"))
            }
            .overlay(alignment: .topLeading) {
                Button { showFullScreenMap = true } label: {
                    Image(systemName: "arrow.up.left.and.arrow.down.right").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 40, height: 40).background(Color.card, in: Circle()).shadow(color: .black.opacity(0.12), radius: 7, y: 3)
                }.padding(12).accessibilityLabel(Text("Открыть карту на весь экран"))
            }
            .frame(height: mapHeight)
            .clipShape(RoundedRectangle(cornerRadius: 22))
            .padding(.horizontal, 12)

            HStack(spacing: 6) {
                if isDiscoveringPlaces { ProgressView().controlSize(.mini) }
                if isDiscoveringPlaces {
                    Text("Загрузка мест…").font(.system(size: 10)).foregroundStyle(.secondary)
                } else {
                    Text("Места:").font(.system(size: 10)).foregroundStyle(.secondary)
                    Text("\(filtered.count)").font(.system(size: 10, weight: .semibold)).foregroundStyle(.secondary)
                Text("·").font(.system(size: 10)).foregroundStyle(.secondary)
                Text(selectedCity.title).font(.system(size: 10)).foregroundStyle(.secondary)
                    Text(placeSource.localizedTitle).font(.system(size: 10)).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
            }.padding(.horizontal, 19).padding(.top, 8)
            if let mapError {
                HStack(spacing: 8) {
                    Text(LocalizedStringKey(mapError)).font(.system(size: 11)).foregroundStyle(.secondary)
                    Button("Повторить") {
                        loadedCities.remove(selectedCity)
                        placesByCity.removeValue(forKey: selectedCity)
                        errorsByCity.removeValue(forKey: selectedCity)
                        if selectedCity == .almaty { store.hasLoadedAlmatyPlaces = false }
                        Task { await loadCityPlaces(selectedCity) }
                    }.font(.system(size: 11, weight: .semibold))
                }.padding(.horizontal, 20).padding(.top, 3)
            }

            HStack {
                SectionTitle(title: "Места на карте", action: { category = .all }, actionTitle: "Сбросить")
            }.padding(.horizontal, 20).padding(.top, 17).padding(.bottom, 9)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(filtered) { place in
                        PlaceCard(place: place, city: selectedCity, isSelected: selectedPlace?.id == place.id) { selectedPlace = place }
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
        .fullScreenCover(isPresented: $showFullScreenMap) {
            cityMap
                .ignoresSafeArea(edges: .bottom)
                .overlay(alignment: .topTrailing) {
                    Button { showFullScreenMap = false } label: {
                        Image(systemName: "xmark").font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink)
                            .frame(width: 44, height: 44).background(Color.card, in: Circle()).shadow(color: .black.opacity(0.15), radius: 8, y: 3)
                    }.padding(16).accessibilityLabel(Text("Закрыть"))
                }
                .sheet(item: $selectedPlace) { place in PlaceDetailSheet(place: place) }
        }
        .sheet(isPresented: $showFilters) { MapFilterSheet(category: $category, city: selectedCity, categories: visibleCategories) }
        .sheet(item: $selectedPlace) { place in PlaceDetailSheet(place: place) }
        .onAppear {
            guard !appliedPreferredCity else { return }
            appliedPreferredCity = true
            Task {
                if let initialCity {
                    selectCity(initialCity)
                    return
                }
                if let userID = backend.session?.userID {
                    let hasLocalDestination = MigraHelpLocalPreferences.adoptLegacyDestination(for: userID)
                    if hasLocalDestination { destinationOverrideOwner = userID.uuidString }
                    if !hasLocalDestination, let remote = try? await backend.fetchProfile() {
                        preferredCountry = remote.destinationCountry ?? preferredCountry
                        preferredCity = remote.city ?? preferredCity
                    }
                }
                let city = MapCity.destination(countryCode: preferredCountry, cityName: preferredCity)
                if city != selectedCity { selectCity(city) }
                else { await loadCityPlaces(city) }
            }
        }
        .onChange(of: preferredCountry) { country in
            guard initialCity == nil else { return }
            let city = MapCity.destination(countryCode: country, cityName: preferredCity)
            selectCity(city)
        }
        .onChange(of: preferredCity) { cityName in
            guard initialCity == nil else { return }
            let city = MapCity.destination(countryCode: preferredCountry, cityName: cityName)
            selectCity(city)
        }
        .onChange(of: backend.session?.userID) { userID in
            if userID != nil, sourceByCity[.almaty] != .twoGIS {
                loadedCities.remove(.almaty)
                placesByCity.removeValue(forKey: .almaty)
                if selectedCity == .almaty { store.hasLoadedAlmatyPlaces = false }
                if selectedCity == .almaty { Task { await loadCityPlaces(.almaty) } }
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

    private func categoryTitle(_ category: PlaceCategory, city: MapCity) -> LocalizedStringKey {
        if category == .service && city != .almaty && city != .astana { return "Миграционные и госслужбы" }
        return category.localizedTitle
    }

    private func mapRegion(for city: MapCity) -> MKCoordinateRegion {
        let span: CLLocationDegrees = city.isLargeMetro ? 0.32 : 0.22
        return MKCoordinateRegion(center: city.center, span: MKCoordinateSpan(latitudeDelta: span, longitudeDelta: span * 1.25))
    }

    private func selectCity(_ city: MapCity) {
        guard city != selectedCity else {
            if !loadedCities.contains(city) { Task { await loadCityPlaces(city) } }
            return
        }
        selectedCity = city
        selectedPlace = nil
        category = .all
        query = ""
        withAnimation(.easeInOut(duration: 0.25)) { region = mapRegion(for: city) }
        Task { await loadCityPlaces(city) }
    }

    private func loadCityPlaces(_ city: MapCity) async {
        guard !loadingCities.contains(city), !loadedCities.contains(city) else { return }
        loadingCities.insert(city)
        defer { loadingCities.remove(city) }
        if city == .almaty, backend.isConfigured, backend.session != nil {
            do {
                placesByCity[city] = try await SupabaseService.shared.fetchAlmatyPlaces(category: .all)
                sourceByCity[city] = .twoGIS
                store.hasLoadedAlmatyPlaces = true
                loadedCities.insert(city)
                errorsByCity.removeValue(forKey: city)
                return
            } catch {
                errorsByCity[city] = "2ГИС пока недоступен. Показываем актуальные места из Apple Maps."
            }
        }

        let livePlaces = await searchCityInAppleMaps(city)
        placesByCity[city] = livePlaces
        sourceByCity[city] = .appleMaps
        if !livePlaces.isEmpty { loadedCities.insert(city) }
        if city == .almaty { store.hasLoadedAlmatyPlaces = !livePlaces.isEmpty }
        if livePlaces.isEmpty { errorsByCity[city] = "Не удалось загрузить места. Проверьте интернет и попробуйте снова." }
        else if city != .almaty || sourceByCity[city] == .appleMaps {
            if !(city == .almaty && errorsByCity[city]?.contains("2ГИС") == true) {
                errorsByCity.removeValue(forKey: city)
            }
        }
    }

    private func searchCityInAppleMaps(_ city: MapCity) async -> [MigraPlace] {
        let searches = city.searchTerms
        let searchRegion = MKCoordinateRegion(center: city.center, span: MKCoordinateSpan(latitudeDelta: 0.5, longitudeDelta: 0.6))
        var results: [MigraPlace] = []
        for (term, category, symbol) in searches {
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = "\(term) \(city.queryName)"
            request.region = searchRegion
            request.resultTypes = .pointOfInterest
            do {
                let response = try await MKLocalSearch(request: request).start()
                for item in response.mapItems.prefix(40) {
                    guard let name = item.name, !name.isEmpty else { continue }
                    let point = item.placemark.coordinate
                    guard CLLocationCoordinate2DIsValid(point), city.latitudeBounds.contains(point.latitude), city.longitudeBounds.contains(point.longitude) else { continue }
                    let addressParts = [item.placemark.thoroughfare, item.placemark.subThoroughfare, item.placemark.locality]
                        .compactMap { $0 }.filter { !$0.isEmpty }
                    let address = addressParts.isEmpty ? city.queryName : addressParts.joined(separator: ", ")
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
    let city: MapCity
    let isSelected: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    Image(systemName: place.symbol).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.migraBlue)
                        .frame(width: 31, height: 31).background(Color.migraBlue.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
                    Text(place.category == .service && city != .almaty && city != .astana ? LocalizedStringKey("Миграционные и госслужбы") : place.category.localizedTitle).font(.system(size: 10, weight: .semibold)).foregroundStyle(.secondary)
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
    let city: MapCity
    let categories: [PlaceCategory]
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section("Категории мест") {
                    ForEach(categories) { item in
                        Button { category = item; dismiss() } label: {
                            HStack { Text(item == .service && city != .almaty && city != .astana ? LocalizedStringKey("Миграционные и госслужбы") : item.localizedTitle).foregroundStyle(Color.ink); Spacer(); if category == item { Image(systemName: "checkmark").foregroundStyle(Color.migraBlue) } }
                        }
                    }
                }
                Section { Label("Результаты поиска карты могут быть неполными. Перед визитом проверьте адрес и часы работы у организации.", systemImage: "info.circle").font(.footnote).foregroundStyle(.secondary) }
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
            ScrollView {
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
                Divider()
                PlaceReviewsSection(placeKey: place.id, placeName: place.name)
            }.padding(20)
            }
            .navigationTitle("Место на карте").navigationBarTitleDisplayMode(.inline)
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
