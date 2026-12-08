export const GROUPS = [
  { key: "collect", name: { en: "Collectibles", ru: "Коллекционные" } },
  { key: "crime", name: { en: "Crime", ru: "Преступность" } },
  { key: "activity", name: { en: "Activities", ru: "Занятия" } },
  { key: "vehicle", name: { en: "Vehicles", ru: "Транспорт" } },
  { key: "places", name: { en: "Places & Services", ru: "Места и услуги" } },
];

// match.kinds: whole category of the source data; match.types: location id without its number (atm-012 -> atm).
// Kinds listed in KIND_FIRST win over types, so a card filed as hidden-package-001 stays a card.
export const CATEGORIES = [
  { key: "card", name: { en: "Collectible Cards", ru: "Коллекционные карточки" }, group: "collect", color: "#22d3ee", icon: "spade", match: { kinds: ["card"] } },
  { key: "flamingo", name: { en: "Cocaine Flamingos", ru: "Кокаиновые фламинго" }, group: "collect", color: "#ff6fae", icon: "bird", match: { kinds: ["flamingo"] } },
  { key: "package", name: { en: "Hidden Packages", ru: "Спрятанные посылки" }, group: "collect", color: "#b7791f", icon: "package", match: { kinds: ["package"] } },
  { key: "meteorite", name: { en: "Meteorites", ru: "Метеориты" }, group: "collect", color: "#d946ef", icon: "sparkles", match: { kinds: ["meteorite"] } },
  { key: "treasure", name: { en: "Treasures", ru: "Сокровища" }, group: "collect", color: "#fbbf24", icon: "gem", match: { kinds: ["treasure"] } },
  { key: "doubloon", name: { en: "Doubloons", ru: "Дублоны" }, group: "collect", color: "#eab308", icon: "circle-dollar-sign", match: { types: ["doubloon"] } },
  { key: "lootbox", name: { en: "Yellow Loot Boxes", ru: "Жёлтые ящики" }, group: "collect", color: "#ffd60a", icon: "box", match: { types: ["yellow-loot-box"] } },
  { key: "scoop", name: { en: "Scoop Containers", ru: "Контейнеры Scoop" }, group: "collect", color: "#f97316", icon: "container", match: { types: ["scoop-container"] } },
  { key: "watch", name: { en: "Luxury Watches", ru: "Эксклюзивные часы" }, group: "collect", color: "#d4af37", icon: "watch", match: { types: ["luxury-watch"] } },
  { key: "easter", name: { en: "Easter Eggs", ru: "Пасхалки" }, group: "collect", color: "#f0abfc", icon: "egg", match: { types: ["easter-egg"] } },
  { key: "waink", name: { en: "WAiNK Scans", ru: "Снимки WAiNK" }, group: "collect", color: "#4ade80", icon: "camera", match: { kinds: ["waink"], types: ["waink-noflusher"] } },
  { key: "magazine", name: { en: "Magazines, Books & Comics", ru: "Журналы, книги и комиксы" }, group: "collect", color: "#a78bfa", icon: "book-open", match: { kinds: ["magazine"] } },
  // Filled by reference.js from Magazines: the hairstyle and tattoo magazines that count as Discovered Styles.
  { key: "stylemag", name: { en: "Style Magazines (Hair)", ru: "Журналы стилей (причёски)" }, group: "collect", color: "#f472b6", icon: "scissors", match: {} },
  { key: "tattoomag", name: { en: "Tattoo Magazines", ru: "Тату-журналы" }, group: "collect", color: "#c084fc", icon: "pen-tool", match: {} },
  { key: "bookswap", name: { en: "Book Swaps", ru: "Обмен книгами" }, group: "collect", color: "#9d4edd", icon: "library", match: { kinds: ["bookswap"] } },
  { key: "streetart", name: { en: "AHOL Street Art", ru: "Стрит-арт Ahol" }, group: "collect", color: "#06d6a0", icon: "spray-can", match: { kinds: ["streetart"] } },
  { key: "mural", name: { en: "1010 Murals", ru: "Муралы 1010" }, group: "collect", color: "#ff5d8f", icon: "palette", match: { kinds: ["mural"] } },
  { key: "underwater", name: { en: "Underwater Discoveries", ru: "Подводные тайны" }, group: "collect", color: "#2a9df4", icon: "shell", match: { kinds: ["underwater"] } },
  { key: "shipwreck", name: { en: "Shipwrecks", ru: "Затонувшие корабли" }, group: "collect", color: "#3a7ca5", icon: "anchor", match: { types: ["shipwreck"] } },
  { key: "bottle", name: { en: "Messages in a Bottle", ru: "Послания в бутылках" }, group: "collect", color: "#48cae4", icon: "mail", match: { kinds: ["bottle"] } },
  { key: "playlist", name: { en: "Unique Playlists", ru: "Уникальные плейлисты" }, group: "collect", color: "#e76f51", icon: "music", match: { kinds: ["playlist"] } },
  { key: "clothespickup", name: { en: "Clothing Pickups", ru: "Одежда-находки" }, group: "collect", color: "#f15bb5", icon: "shirt", match: { types: ["clothing-pickups", "clothing-souvenir", "clothing-sportswear"] } },
  { key: "kenton", name: { en: "Kenton Sets", ru: "Наборы Кентона" }, group: "collect", color: "#f4a261", icon: "target", match: { kinds: ["kenton"] } },
  // Filled by reference.js, never by the source data: live pins of a checked collectible that no reference list has.
  { key: "unconfirmed", name: { en: "Unconfirmed Collectibles", ru: "Неподтверждённые находки" }, group: "collect", color: "#8d99ae", icon: "circle-alert", match: {} },

  { key: "gang", name: { en: "Illegal Operations", ru: "Притоны" }, group: "crime", color: "#e63946", icon: "skull", match: { kinds: ["gang"] } },
  { key: "bank", name: { en: "Banks & Vaults", ru: "Банки и хранилища" }, group: "crime", color: "#e9c46a", icon: "landmark", match: { kinds: ["bank"] } },
  { key: "store", name: { en: "Stores to Stick Up", ru: "Магазины для ограблений" }, group: "crime", color: "#8ecae6", icon: "store", match: { kinds: ["store"] } },
  { key: "smash", name: { en: "Smash 'n' Grabs", ru: "Ограбления заведений" }, group: "crime", color: "#f77f00", icon: "hammer", match: { kinds: ["smash"] } },
  { key: "safe", name: { en: "Safes", ru: "Сейфы" }, group: "crime", color: "#94a3b8", icon: "vault", match: { kinds: ["safe"] } },
  { key: "towatm", name: { en: "Towable ATMs", ru: "Буксируемые банкоматы" }, group: "crime", color: "#2ec4b6", icon: "banknote", match: { kinds: ["towatm"] } },
  { key: "payday", name: { en: "Payday Loans", ru: "Микрокредитные организации" }, group: "crime", color: "#bc6c25", icon: "hand-coins", match: { kinds: ["payday"] } },
  { key: "fence", name: { en: "Fences", ru: "Скупщики" }, group: "crime", color: "#9a8c98", icon: "handshake", match: { types: ["fence"] } },
  { key: "paynspray", name: { en: "Pay 'n' Spray", ru: "Pay'n'Spray" }, group: "crime", color: "#ff595e", icon: "paint-roller", match: { types: ["pay-n-spray"] } },
  { key: "kitty", name: { en: "Kitty Litter Labs", ru: "Нарколаборатории" }, group: "crime", color: "#9b4dff", icon: "flask-conical", match: { types: ["kitty-litter-lab"] } },
  { key: "ammunation", name: { en: "Ammu-Nation", ru: "Амму-Нация" }, group: "crime", color: "#d00000", icon: "crosshair", match: { types: ["ammu-nation"] } },
  { key: "uniqueweapon", name: { en: "Unique Weapons", ru: "Уникальное оружие" }, group: "crime", color: "#f43f5e", icon: "star", match: { types: ["unique-weapon"] } },
  { key: "weaponspawn", name: { en: "Weapon & Armor Pickups", ru: "Оружие и броня" }, group: "crime", color: "#8d99ae", icon: "swords", match: { types: ["weapon-spawn", "armor-spawn"] } },

  { key: "event", name: { en: "Random Events", ru: "Случайные события" }, group: "activity", color: "#3d8bff", icon: "circle-alert", match: { kinds: ["event"], types: ["strangers", "side-mission"] } },
  { key: "race", name: { en: "Races", ru: "Гонки" }, group: "activity", color: "#06d6a0", icon: "flag", match: { kinds: ["race"] } },
  { key: "drone", name: { en: "Drone Time Trials", ru: "Гонки дронов" }, group: "activity", color: "#90e0ef", icon: "drone", match: { kinds: ["drone"] } },
  { key: "stunt", name: { en: "Stunt Jumps", ru: "Каскадерские прыжки" }, group: "activity", color: "#ff6b6b", icon: "rocket", match: { kinds: ["stunt"] } },
  { key: "bridge", name: { en: "Under the Bridge", ru: "Пролет под мостом" }, group: "activity", color: "#818cf8", icon: "plane", match: { kinds: ["bridge"] } },
  { key: "knife", name: { en: "Knife Flights", ru: "Пролеты «на ноже»" }, group: "activity", color: "#38bdf8", icon: "plane-takeoff", match: { kinds: ["knife"] } },
  { key: "basejump", name: { en: "BASE Jumps & Parachuting", ru: "Бейсджампинг и парашют" }, group: "activity", color: "#3a86ff", icon: "wind", match: { kinds: ["basejump"] } },
  { key: "hoop", name: { en: "Basketball Hoops", ru: "Баскетбольные кольца" }, group: "activity", color: "#fb8500", icon: "basketball", match: { kinds: ["hoop"] } },
  { key: "meditation", name: { en: "Meditation Spots", ru: "Медитация" }, group: "activity", color: "#4cc9f0", icon: "flower-2", match: { kinds: ["meditation"] } },
  { key: "fishing", name: { en: "Fishing Spots", ru: "Места для рыбалки" }, group: "activity", color: "#00b4d8", icon: "fish", match: { kinds: ["fishing"] } },
  { key: "hunting", name: { en: "Hunting", ru: "Охота" }, group: "activity", color: "#6a994e", icon: "rabbit", match: { kinds: ["hunting"] } },
  { key: "bret", name: { en: "Bret's Target Decks", ru: "Списки целей Брета" }, group: "activity", color: "#a3b18a", icon: "target", match: { kinds: ["bret"] } },
  { key: "range", name: { en: "Shooting Ranges", ru: "Стрельбища" }, group: "activity", color: "#adb5bd", icon: "crosshair", match: { kinds: ["range"] } },
  { key: "arcade", name: { en: "Arcades", ru: "Игровые автоматы" }, group: "activity", color: "#b8c0ff", icon: "gamepad-2", match: { types: ["arcade"] } },
  { key: "pool", name: { en: "Pool", ru: "Бильярд" }, group: "activity", color: "#8e7dbe", icon: "circle-dot", match: { types: ["pool"] } },
  { key: "golf", name: { en: "Golf & Mini Golf", ru: "Гольф и мини-гольф" }, group: "activity", color: "#52b788", icon: "flag-triangle-right", match: { types: ["mini-golf", "golf"] } },
  { key: "gym", name: { en: "Gyms", ru: "Спортзалы" }, group: "activity", color: "#9b5de5", icon: "dumbbell", match: { types: ["gym"] } },
  { key: "cinema", name: { en: "Cinemas", ru: "Кинотеатры" }, group: "activity", color: "#f15bb5", icon: "clapperboard", match: { types: ["cinema"] } },
  { key: "carmeet", name: { en: "Car Meets", ru: "Автосходки" }, group: "activity", color: "#ff8fab", icon: "users", match: { types: ["car-meet"] } },

  { key: "standout", name: { en: "Standout Vehicles", ru: "Особые машины" }, group: "vehicle", color: "#f72585", icon: "car-front", match: { types: ["standout-vehicle"] } },
  { key: "wyman", name: { en: "Wyman's Untowables", ru: "Машины Ваймана" }, group: "vehicle", color: "#ff4d6d", icon: "car", match: { types: ["wyman-car"] } },
  { key: "vspawn", name: { en: "Vehicle Spawns", ru: "Где появляются машины" }, group: "vehicle", color: "#9aa5b8", icon: "car", match: { types: ["vehicle-spawn"] } },
  { key: "vrent", name: { en: "Vehicle Requests & Rentals", ru: "Заказ и аренда авто" }, group: "vehicle", color: "#4cc9f0", icon: "key-round", match: { types: ["vehicle-request", "vehicle-rental", "car-dealership"] } },
  { key: "modshop", name: { en: "Mod Shops", ru: "Мастерские" }, group: "vehicle", color: "#ff9f1c", icon: "wrench", match: { types: ["vehicle-mod-shop"] } },
  { key: "carwash", name: { en: "Car Washes", ru: "Автомойки" }, group: "vehicle", color: "#48cae4", icon: "droplets", match: { types: ["car-wash"] } },
  { key: "gas", name: { en: "Gas Stations", ru: "Автозаправки" }, group: "vehicle", color: "#ef476f", icon: "fuel", match: { types: ["gas-station"] } },
  { key: "ev", name: { en: "EV Chargers", ru: "Электрозарядки" }, group: "vehicle", color: "#80ed99", icon: "plug-zap", match: { types: ["ev-charger"] } },
  { key: "parking", name: { en: "Parking Garages", ru: "Паркинги" }, group: "vehicle", color: "#8d99ae", icon: "square-parking", match: { types: ["parking-garage"] } },
  { key: "helipad", name: { en: "Helipads", ru: "Вертолётные площадки" }, group: "vehicle", color: "#90e0ef", icon: "helicopter", match: { types: ["helipad"] } },
  { key: "bus", name: { en: "Bus Stops", ru: "Автобусные остановки" }, group: "vehicle", color: "#00bbf9", icon: "bus", match: { types: ["bus-stop"] } },
  { key: "transit", name: { en: "Public Transport", ru: "Общественный транспорт" }, group: "vehicle", color: "#00a6fb", icon: "train-front", match: { types: ["public-transport"] } },
  { key: "marina", name: { en: "Marinas", ru: "Пристани" }, group: "vehicle", color: "#0096c7", icon: "sailboat", match: { types: ["marina"] } },

  { key: "safehouse", name: { en: "Safehouses & Garages", ru: "Убежища и гаражи" }, group: "places", color: "#ffd60a", icon: "house", match: { kinds: ["safehouse"] } },
  { key: "atm", name: { en: "ATMs", ru: "Банкоматы" }, group: "places", color: "#2a9d8f", icon: "credit-card", match: { types: ["atm"] } },
  { key: "clothing", name: { en: "Clothes Shops", ru: "Магазины одежды" }, group: "places", color: "#f15bb5", icon: "shirt", match: { types: ["clothing"] } },
  { key: "footwear", name: { en: "Shoe Shops", ru: "Обувь" }, group: "places", color: "#ff99c8", icon: "footprints", match: { types: ["footwear"] } },
  { key: "haircut", name: { en: "Hair Salons", ru: "Парикмахерские" }, group: "places", color: "#cdb4db", icon: "scissors", match: { types: ["haircut"] } },
  { key: "tattoo", name: { en: "Tattoo Parlours", ru: "Тату-салоны" }, group: "places", color: "#b5179e", icon: "pen-tool", match: { types: ["tattoo"] } },
  { key: "electronics", name: { en: "Electronics & Phone Stores", ru: "Электроника и телефоны" }, group: "places", color: "#4cc9f0", icon: "smartphone", match: { types: ["electronics", "phone-store"] } },
  { key: "comicshop", name: { en: "Comic Shops", ru: "Магазины комиксов" }, group: "places", color: "#c77dff", icon: "book", match: { types: ["comics"] } },
  { key: "streetfood", name: { en: "Street Food", ru: "Уличная еда" }, group: "places", color: "#ff9f1c", icon: "sandwich", match: { types: ["street-food"] } },
  { key: "cafe", name: { en: "Cafés & Takeout", ru: "Кафе и еда навынос" }, group: "places", color: "#f4a261", icon: "coffee", match: { types: ["cafe-takeout", "food-and-drink"] } },
  { key: "bar", name: { en: "Bars", ru: "Бары" }, group: "places", color: "#e76f51", icon: "beer", match: { types: ["bar"] } },
  { key: "club", name: { en: "Nightclubs", ru: "Ночные клубы" }, group: "places", color: "#f72585", icon: "disc-3", match: { types: ["nightclub"] } },
  { key: "civic", name: { en: "Police, Fire & Hospitals", ru: "Полиция, больницы, пожарные" }, group: "places", color: "#577590", icon: "shield", match: { kinds: ["civic"] } },
  { key: "hotel", name: { en: "Hotels", ru: "Отели" }, group: "places", color: "#f15bb5", icon: "bed", match: { kinds: ["hotel"] } },
  { key: "landmark", name: { en: "Landmarks", ru: "Ориентиры" }, group: "places", color: "#ced4da", icon: "camera", match: { kinds: ["building"] } },
  { key: "nature", name: { en: "Natural Features", ru: "Природа" }, group: "places", color: "#52b788", icon: "trees", match: { kinds: ["nature"] } },
  { key: "portal", name: { en: "Vice City Portals", ru: "Порталы Vice City" }, group: "places", color: "#7b2cbf", icon: "door-open", match: { types: ["vice-city-portal"] } },
  { key: "misc", name: { en: "Other", ru: "Другое" }, group: "places", color: "#e9ecef", icon: "map-pin", match: {} },
];

// What the in-game 100% checklist asks for, per category: atlasgta.com/data/completion.json (PowerPyx and IGN,
// read 2026-11-19). Only lines whose items are this category's pins, or a share of them.
export const COMPLETION = {
  card: { en: "15 of 18 sets", ru: "15 наборов из 18" },
  flamingo: { en: "100 of 125", ru: "100 из 125" },
  waink: { en: "100 of 108", ru: "100 из 108" },
  watch: { en: "styles: 70 of 79 with hair and tattoos", ru: "стили: 70 из 79 вместе с причёсками и тату" },
  stylemag: { en: "styles: 70 of 79 with tattoos and watches", ru: "стили: 70 из 79 вместе с тату и часами" },
  tattoomag: { en: "styles: 70 of 79 with hair and watches", ru: "стили: 70 из 79 вместе с причёсками и часами" },
  underwater: { en: "all 33", ru: "все 33" },
  magazine: { en: "30 of 34 with book swaps", ru: "30 из 34 вместе с обменом книг" },
  bookswap: { en: "30 of 34 with magazines", ru: "30 из 34 вместе с журналами" },
  playlist: { en: "both playlists", ru: "оба плейлиста" },
  kenton: { en: "5 of 7 sets", ru: "5 наборов из 7" },
  treasure: { en: "Kenton: 5 of 7 sets", ru: "Кентон: 5 наборов из 7" },
  hoop: { en: "90 of 100", ru: "90 из 100" },
  meditation: { en: "15 of 18 sessions", ru: "15 сеансов из 18" },
  drone: { en: "all 42", ru: "все 42" },
  stunt: { en: "300 of 397 with bridges, knife flights, BASE jumps", ru: "300 из 397 вместе с мостами, «ножом», бейсджампингом" },
  bridge: { en: "300 of 397 with all stunts", ru: "300 из 397 вместе со всеми трюками" },
  knife: { en: "300 of 397 with all stunts", ru: "300 из 397 вместе со всеми трюками" },
  basejump: { en: "300 of 397 with all stunts", ru: "300 из 397 вместе со всеми трюками" },
  race: { en: "30 of 40 races won", ru: "победы в 30 гонках из 40" },
  range: { en: "42 of 42 gold medals", ru: "42 золотые медали из 42" },
  arcade: { en: "4 of 4 games", ru: "4 игры из 4" },
  pool: { en: "5 of 7 opponents", ru: "5 соперников из 7" },
  golf: { en: "2 of 3 courses", ru: "2 поля из 3" },
  bret: { en: "15 of 15 decks", ru: "15 мишеней из 15" },
  bank: { en: "22 robberies, 8 vaults", ru: "22 ограбления, 8 хранилищ" },
  payday: { en: "7 of 7 jobs", ru: "7 заданий из 7" },
  smash: { en: "34 of 35", ru: "34 из 35" },
  store: { en: "50 stick-ups", ru: "50 ограблений" },
};

const KIND_FIRST = new Set(["card", "flamingo", "magazine", "bank", "building", "package", "meteorite", "treasure", "waink", "safehouse"]);

const byKind = new Map();
const byType = new Map();
for (const cat of CATEGORIES) {
  for (const kind of cat.match.kinds ?? []) byKind.set(kind, cat.key);
  for (const type of cat.match.types ?? []) byType.set(type, cat.key);
}

export const typeOf = (id) => id.replace(/-\d+[a-z]?$/, "");

// The source files many cocaine flamingos as hidden packages and some of the 99 gold doubloons as treasures; the
// game counts them as flamingos and doubloons. Kenton's named doubloons ("Rusty Doubloon (...)") stay treasures.
// Two of its shipwrecks are Kenton's dive sites rather than underwater discoveries, so they join his treasures.
const NAME_RULES = [
  { kind: "package", name: /\bcocaine flamingos?\b/i, cat: "flamingo" },
  { kind: "treasure", name: /^gold doubloon$/i, cat: "doubloon" },
  { type: "shipwreck", name: /dive site|strait/i, cat: "treasure" },
  // A copy of the book at the Starlet Motel, filed as a WAiNK curiosity; Map Genie has it as a book.
  { type: "waink-curiosity", name: /^"?help me,? help you,? help me"?$/i, cat: "magazine" },
];

// Categories whose subcategories have icons of their own (one per gang): icons/blips/<category>--<slug>.webp.
export const SUB_ICONS = new Set(["gang"]);

export const subSlug = (sub) =>
  String(sub)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Kenton's treasures by the wreck or dive site they belong to: "Golden Llama (Nuestra Señora Lujuriosa)",
// "Urca de Cinco Torres Treasure", "Bobcat Dive Site". The reference lists give other categories theirs (reference.js).
export function subOf(location) {
  if (location.cat !== "treasure") return "";
  const name = location.name ?? "";
  return name.match(/\(([^)]+)\)/)?.[1] ?? name.match(/^(.+?) Treasure\b/)?.[1] ?? (typeOf(location.id) === "shipwreck" ? name : "");
}

export function categoryOf(location) {
  for (const rule of NAME_RULES) {
    const fits = rule.kind ? location.kind === rule.kind : typeOf(location.id) === rule.type;
    if (fits && rule.name.test(location.name ?? "")) return rule.cat;
  }
  const kindCat = byKind.get(location.kind);
  if (kindCat && KIND_FIRST.has(location.kind)) return kindCat;
  return byType.get(typeOf(location.id)) ?? kindCat ?? "misc";
}
