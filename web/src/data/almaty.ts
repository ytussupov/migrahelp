import type { IconName } from "@/components/services/icons";

/**
 * Almaty city guide (iOS AlmatyGuide.swift). iOS resolves sight coordinates through Apple Maps at runtime;
 * the web keeps approximate coordinates for the map pins, and directions still search by `query`.
 */
export type SightKind = "city" | "culture" | "nature" | "trip";
export type Sight = { id: string; name: string; query: string; kind: SightKind; icon: IconName; summary: string; tip: string; position: [number, number] };

export const ALMATY_SIGHTS: Sight[] = [
  { id: "medeu", name: "Медеу", query: "Медеу каток Алматы", kind: "nature", icon: "Snowflake", position: [43.1575, 77.059],
    summary: "Знаменитый высокогорный каток в ущелье Медеу на высоте 1 691 м над уровнем моря.",
    tip: "Зимой работает каток, летом — прогулки в горах. Возьмите тёплую одежду: в горах прохладнее, чем в городе." },
  { id: "shymbulak", name: "Шымбулак", query: "Шымбулак горнолыжный курорт", kind: "nature", icon: "MountainSnow", position: [43.1283, 77.0806],
    summary: "Горнолыжный курорт выше Медеу, куда поднимается канатная дорога.",
    tip: "Даже летом стоит подняться ради видов. Билеты на канатную дорогу удобнее купить онлайн." },
  { id: "koktobe", name: "Кок-Тобе", query: "Кок-Тобе Алматы", kind: "city", icon: "CableCar", position: [43.2333, 76.9767],
    summary: "Гора с телебашней, смотровой площадкой и видом на весь город.",
    tip: "Подняться можно по канатной дороге из центра. Красивее всего на закате." },
  { id: "panfilov", name: "Парк 28 гвардейцев-панфиловцев", query: "Парк 28 гвардейцев-панфиловцев Алматы", kind: "culture", icon: "TreeDeciduous", position: [43.2585, 76.9535],
    summary: "Старинный парк в центре с Вознесенским собором 1907 года — деревянным храмом высотой 56 м.",
    tip: "Рядом — Музей народных музыкальных инструментов и Зелёный базар." },
  { id: "zelenybazar", name: "Зелёный базар", query: "Зелёный базар Алматы", kind: "city", icon: "ShoppingBasket", position: [43.2627, 76.953],
    summary: "Главный рынок города: фрукты, сухофрукты, мясо, молочные продукты и сладости.",
    tip: "Пробовать товар здесь принято. Наличные пригодятся, но многие продавцы принимают перевод." },
  { id: "arbat", name: "Улица Жибек Жолы (Арбат)", query: "Арбат Жибек Жолы Алматы", kind: "city", icon: "Footprints", position: [43.261, 76.944],
    summary: "Пешеходная улица в центре с уличными музыкантами, кафе и магазинами.",
    tip: "Удобно совместить с прогулкой до Зелёного базара." },
  { id: "republic", name: "Площадь Республики", query: "Площадь Республики Алматы", kind: "city", icon: "Landmark", position: [43.2383, 76.9453],
    summary: "Главная площадь города с монументом Независимости.",
    tip: "Рядом — Музей истории Алматы и проспект Абая." },
  { id: "museum", name: "Центральный государственный музей", query: "Центральный государственный музей Республики Казахстан Алматы", kind: "culture", icon: "Landmark", position: [43.2337, 76.9556],
    summary: "Крупнейший музей Алматы и один из крупнейших музеев Центральной Азии: история, археология и культура Казахстана.",
    tip: "Закладывайте 2–3 часа. Проверьте часы работы и выходной день на сайте музея." },
  { id: "kasteev", name: "Музей искусств им. Кастеева", query: "Музей искусств имени Кастеева Алматы", kind: "culture", icon: "Palette", position: [43.2335, 76.922],
    summary: "Крупнейший художественный музей Казахстана: более 23 000 произведений казахстанского и мирового искусства.",
    tip: "Хорошее место для дождливого дня." },
  { id: "opera", name: "Театр оперы и балета им. Абая", query: "Театр оперы и балета имени Абая Алматы", kind: "culture", icon: "Theater", position: [43.2496, 76.9443],
    summary: "Главный оперный театр города в историческом здании.",
    tip: "Билеты лучше покупать заранее на официальном сайте театра." },
  { id: "mosque", name: "Центральная мечеть", query: "Центральная мечеть Алматы", kind: "culture", icon: "MoonStar", position: [43.2694, 76.9515],
    summary: "Одна из крупнейших мечетей Казахстана.",
    tip: "Соблюдайте дресс-код: закрытые плечи и колени, женщинам — платок." },
  { id: "firstpark", name: "Парк Первого Президента", query: "Парк Первого Президента Алматы", kind: "city", icon: "Leaf", position: [43.188, 76.884],
    summary: "Большой парк с фонтанами и видом на горы на юге города.",
    tip: "Лучшее время — вечер, когда работают фонтаны." },
  { id: "botanic", name: "Ботанический сад", query: "Главный ботанический сад Алматы", kind: "nature", icon: "Flower2", position: [43.222, 76.9118],
    summary: "Зелёная зона в городе с коллекцией растений и прогулочными аллеями.",
    tip: "Вход платный; часы работы зависят от сезона." },
  { id: "bao", name: "Большое Алматинское озеро", query: "Большое Алматинское озеро", kind: "trip", icon: "Waves", position: [43.051, 76.985],
    summary: "Бирюзовое горное озеро на высоте 2 511 м, примерно в 15 км к югу от центра.",
    tip: "Озеро находится в Иле-Алатауском национальном парке: въезд платный, купаться запрещено — это источник питьевой воды для города. Перед поездкой проверьте, открыт ли въезд." },
  { id: "charyn", name: "Чарынский каньон", query: "Чарынский каньон", kind: "trip", icon: "Sun", position: [43.353, 79.08],
    summary: "Каньон около 200 км от Алматы, который часто сравнивают с Гранд-Каньоном.",
    tip: "Поездка на целый день. Возьмите воду, головной убор и удобную обувь." },
  { id: "kolsai", name: "Кольсайские озёра", query: "Кольсайские озёра", kind: "trip", icon: "Tent", position: [42.9375, 78.3247],
    summary: "Цепочка горных озёр в национальном парке, примерно в 300 км от города.",
    tip: "Лучше ехать с ночёвкой или с организованным туром." },
];

export const ALMATY_SECTIONS = [
  { id: "sights", title: "Достопримечательности", icon: "Star" },
  { id: "food", title: "Где поесть", icon: "UtensilsCrossed" },
  { id: "hotels", title: "Отели", icon: "BedDouble" },
  { id: "golden", title: "Золотой квадрат", icon: "Grid3x3" },
  { id: "trips", title: "За город", icon: "Car" },
] as const satisfies readonly { id: string; title: string; icon: IconName }[];
export type AlmatySectionID = (typeof ALMATY_SECTIONS)[number]["id"];

/** Map viewport per section: [center, zoom] (iOS regions: city, Golden Square, mountain trips). */
export const ALMATY_VIEWPORT: Record<AlmatySectionID, { center: [number, number]; zoom: number }> = {
  sights: { center: [43.238, 76.945], zoom: 11 },
  food: { center: [43.238, 76.945], zoom: 11 },
  hotels: { center: [43.238, 76.945], zoom: 11 },
  golden: { center: [43.2255, 76.952], zoom: 14 },
  trips: { center: [43.2, 78.0], zoom: 7 },
};
