export const LANGS = ["en", "ru"];
export const DEFAULT_LANG = "en";

// Russian noun form for a count: 1 метка, 2 метки, 5 меток, 21 метка, 11 меток.
export function pluralRu(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const pluralEn = (n, one, other) => (n === 1 ? one : other);

// Values are plain strings, or functions of params for text with numbers or names in it.
const STRINGS = {
  en: {
    "doc.title": "Leonida Map",
    "meta.description": "GTA 6 map: collectibles, activities and places of Leonida with filters, search and found markers.",
    "map.label": "Map of Leonida",
    "loading": "Loading map…",
    "loading.error": "Couldn't load the map. Check your connection and open the app again.",

    "search.placeholder": "Search: card, safe, bar…",
    "search.label": "Search the map",
    "search.clear": "Clear search",
    "search.results": "Search results",
    "search.empty": "Nothing found. Try another word, such as “card”, “safe” or a district name.",
    "search.showAll": ({ n }) => `Show all ${n} matches on the map`,
    "search.inDescriptions": "(found in descriptions)",
    "search.items": ({ n }) => `${n} ${pluralEn(n, "location", "locations")}`,
    "search.more": ({ n }) => `And ${n} more. Try a narrower search.`,

    "chip.onMap": ({ n }) => `On map: ${n}`,
    "chip.hiddenFound": ({ n }) => `(${n} found and hidden)`,
    "chip.hiddenFilters": ({ n }) => `(${n} hidden by filters)`,
    "chip.show": "Show them",
    "chip.reset": "Reset",
    "chip.left": ({ name, n }) => `${name}: ${n} left`,
    "chip.allFound": ({ name }) => `${name}: all found`,

    "dock.label": "Map controls",
    "dock.filters": "Filters",
    "dock.progress": "Progress",
    "dock.found": "Found",
    "dock.night": "Night",
    "dock.day": "Day",
    "dock.reset": "Whole map",
    "found.hiddenAria": "Found items hidden. Show found items",
    "found.shownAria": "Found items shown. Hide found items",
    "filters.allAria": "Filters: all categories shown",
    "filters.someAria": ({ shown, total }) => `Filters: ${shown} of ${total} categories shown`,

    "details.close": "Close",
    "details.openShot": "Open full screenshot",
    "details.shotAlt": ({ name }) => `Screenshot: ${name}`,
    "details.noDesc": "No description yet.",
    "details.markFound": "Mark as found",
    "details.found": "Found",
    "details.hideCat": "Hide category",
    "details.nextNear": "Next nearby",
    "details.nextCat": "Next in category",
    "details.original": "Original",
    "details.translation": "Translation",
    "details.mgSource": "From Map Genie",

    "toast.catComplete": ({ name }) => `${name}: all found`,
    "toast.undo": "Undo",
    "toast.foundHiddenAll": "Found items hidden",
    "toast.foundShownAll": "Found items shown",
    "toast.catHidden": ({ name }) => `Hidden: ${name}`,
    "toast.catsShown": ({ n }) => `Turned on ${n} ${pluralEn(n, "category", "categories")}`,
    "toast.allFound": "All found!",
    "toast.noneNear": "No more unfound locations on the map",
    "toast.noneInCat": ({ name }) => `Everything in ${name} is found`,
    "toast.catShown": ({ name }) => `Turned on: ${name}`,
    "toast.searchReset": "Search reset",
    "toast.focusReset": "Category view reset",
    "toast.lastOne": "This is the last one left",
    "toast.foundInView": "The category view always hides found items",

    "stats.title": "Progress",
    "stats.close": "Close",
    "stats.hint": "Tap a category to see what's left of it on the map.",
    "stats.overall": ({ found, total, pct }) => `Found ${found} of ${total} · ${pct}%`,
    "stats.groupCount": ({ found, total, pct }) => `${found}/${total} · ${pct}%`,
    "stats.rowAria": ({ name, found, total, done }) => `${name}: ${found} of ${total} found${done ? ", complete" : ""}`,

    "filters.title": "Filters",
    "filters.close": "Close",
    "filters.showAll": "Show all",
    "filters.hideAll": "Hide all",
    "filters.hideFound": "Hide found",
    "filters.progress": ({ found, total }) => `Found ${found} of ${total}`,
    "filters.groupCount": ({ shown, total }) => `${shown} of ${total}`,
    "filters.hideGroup": "Hide group",
    "filters.showGroup": "Show group",
    "lang.label": "Language",
    "theme.title": "Look",
    "theme.current": "Sunset",
    "theme.bay": "Bay",
    "theme.field": "Instrument",
    "theme.atlas": "Atlas",

    "progress.hint": "Safari and the Home Screen app keep progress separately. Copy the link in one and paste it in the other.",
    "progress.copy": "Copy progress link",
    "progress.paste": "Paste link",
    "progress.none": "Nothing is marked as found yet",
    "progress.copied": "Progress link copied",
    "progress.copyManual": "Copy this link:",
    "progress.pastePrompt": "Paste a progress link:",
    "progress.invalid": "This link has no progress in it",
    "progress.nothingNew": "Everything from the link is already marked",
    "progress.confirm": ({ n }) => `The link has ${n} found ${pluralEn(n, "location", "locations")} not marked here yet. Add them to your progress?`,
    "progress.imported": ({ n }) => `Added ${n} found ${pluralEn(n, "location", "locations")}`,

    "sync.title": "Together",
    "sync.off": "Clear the map with someone: marks from both phones merge and show up on the other one at once.",
    "sync.start": "Start shared progress",
    "sync.join": "Join by link",
    "sync.invite": "Invite",
    "sync.leave": "Leave",
    "sync.connecting": "Shared progress is on · connecting…",
    "sync.alone": "Shared progress is on · the other phone is offline",
    "sync.together": ({ n }) => `Shared progress is on · ${n} phones online`,
    "sync.offline": "Shared progress is on · no connection, marks will go out once it's back",
    "sync.created": "Shared progress is on. Send the invite to the other phone.",
    "sync.joinPrompt": "Paste the invite link:",
    "sync.invalid": "This isn't an invite link",
    "sync.joinConfirm": "Join shared progress? Your marks will be merged with the other phone's, and from then on every mark shows on both.",
    "sync.switchConfirm": "This phone already shares progress with someone. Leave that and join this one?",
    "sync.joined": "Shared progress is on",
    "sync.leaveConfirm": "Stop sharing progress? Your marks stay on this phone.",
    "sync.left": "Shared progress is off",
    "sync.inviteText": "Join my Leonida Map progress",
    "sync.inviteCopied": "Invite link copied",
    "sync.partnerFound": ({ name }) => `Marked on the other phone: ${name}`,
    "sync.merged": ({ n }) => `Synced ${n} ${pluralEn(n, "mark", "marks")}`,

    "credits.data": "Data and screenshots:",
    "credits.map": "Map:",
    "credits.ingame": "the game's own map",
    "credits.community": ", by the player community.",
    "credits.names": "Category names follow the source data.",
    "credits.icons": "Icons:",
    "credits.ground": "Loading ground:",
    "credits.reference": "Collectible counts checked against",
    "credits.via": "via",
    "credits.and": "and",
    "details.unconfirmed": ({ name }) => `Not on Map Genie's or GTAVIMap's list of ${name}, which matches the game's count: likely a duplicate or a misplaced pin.`,
    "stats.need": ({ text }) => `100%: ${text}`,
    "stats.subsDone": ({ done, total }) => `${done} of ${total} complete`,
    "filters.subsAria": ({ name }) => `${name}: subcategories`,
    "credits.unofficial": "Unofficial fan-made map, not affiliated with Rockstar Games.",
    "data.info": ({ n, live }) =>
      `${n} ${pluralEn(n, "pin", "pins")}. ${live ? "Fresh data loaded from the network." : "Offline: showing the saved data snapshot."}`,

    "viewer.label": "Screenshot",
    "viewer.close": "Close",
    "viewer.zoomIn": "Zoom in",
    "viewer.zoomOut": "Fit to screen",

    "install.title": "Install as an app.",
    "install.lead": "In Safari tap",
    "install.share": "Share",
    "install.addHome": "Add to Home Screen",
    "install.close": "Hide hint",
    "install.progress": "Progress marked in Safari doesn't carry over by itself: move it with Filters → Copy progress link.",
  },

  ru: {
    "doc.title": "Карта Леониды",
    "meta.description": "Карта GTA 6: коллекционные предметы, активности и места Леониды с фильтрами, поиском и отметками найденного.",
    "map.label": "Карта Леониды",
    "loading": "Загружаю карту…",
    "loading.error": "Не удалось загрузить карту. Проверьте интернет и откройте приложение ещё раз.",

    "search.placeholder": "Поиск: карточки, сейф, бар…",
    "search.label": "Поиск по карте",
    "search.clear": "Очистить поиск",
    "search.results": "Результаты поиска",
    "search.empty": "Ничего не нашлось. Попробуйте другое слово, например «card», «safe» или название района.",
    "search.showAll": ({ n }) => `Показать все совпадения на карте · ${n}`,
    "search.inDescriptions": "(найдено в описаниях)",
    "search.items": ({ n }) => `${n} ${pluralRu(n, "метка", "метки", "меток")}`,
    "search.more": ({ n }) => `И ещё ${n}. Уточните запрос.`,

    "chip.onMap": ({ n }) => `На карте: ${n}`,
    "chip.hiddenFound": ({ n }) => `(${n} найдено и скрыто)`,
    "chip.hiddenFilters": ({ n }) => `(${n} скрыто фильтрами)`,
    "chip.show": "Показать",
    "chip.reset": "Сбросить",
    "chip.left": ({ name, n }) => `${name}: осталось ${n}`,
    "chip.allFound": ({ name }) => `${name}: всё найдено`,

    "dock.label": "Управление картой",
    "dock.filters": "Фильтры",
    "dock.progress": "Прогресс",
    "dock.found": "Найденное",
    "dock.night": "Ночь",
    "dock.day": "День",
    "dock.reset": "Вся карта",
    "found.hiddenAria": "Найденное скрыто. Показать найденное",
    "found.shownAria": "Найденное видно. Скрыть найденное",
    "filters.allAria": "Фильтры: показаны все категории",
    "filters.someAria": ({ shown, total }) =>
      `Фильтры: показано ${shown} из ${total} ${pluralRu(total, "категории", "категорий", "категорий")}`,

    "details.close": "Закрыть",
    "details.openShot": "Открыть скриншот целиком",
    "details.shotAlt": ({ name }) => `Скриншот: ${name}`,
    "details.noDesc": "Описания пока нет.",
    "details.markFound": "Отметить найденным",
    "details.found": "Найдено",
    "details.hideCat": "Скрыть категорию",
    "details.nextNear": "Ближайшая рядом",
    "details.nextCat": "Следующая в категории",
    "details.original": "Оригинал",
    "details.translation": "Перевод",
    "details.mgSource": "Из Map Genie",

    "toast.catComplete": ({ name }) => `${name}: всё найдено`,
    "toast.undo": "Отменить",
    "toast.foundHiddenAll": "Найденное скрыто",
    "toast.foundShownAll": "Найденное показано",
    "toast.catHidden": ({ name }) => `Скрыто: ${name}`,
    "toast.catsShown": ({ n }) => `Включено категорий: ${n}`,
    "toast.allFound": "Всё найдено!",
    "toast.noneNear": "На карте больше нет ненайденных меток",
    "toast.noneInCat": ({ name }) => `В категории «${name}» всё найдено`,
    "toast.catShown": ({ name }) => `Включена категория: ${name}`,
    "toast.searchReset": "Поиск сброшен",
    "toast.focusReset": "Показ категории сброшен",
    "toast.lastOne": "Это последняя ненайденная",
    "toast.foundInView": "В показе категории найденное всегда скрыто",

    "stats.title": "Прогресс",
    "stats.close": "Закрыть",
    "stats.hint": "Нажмите на категорию, чтобы увидеть на карте, что осталось найти.",
    "stats.overall": ({ found, total, pct }) => `Найдено ${found} из ${total} · ${pct}%`,
    "stats.groupCount": ({ found, total, pct }) => `${found}/${total} · ${pct}%`,
    "stats.rowAria": ({ name, found, total, done }) => `${name}: найдено ${found} из ${total}${done ? ", всё найдено" : ""}`,

    "filters.title": "Фильтры",
    "filters.close": "Закрыть",
    "filters.showAll": "Показать все",
    "filters.hideAll": "Скрыть все",
    "filters.hideFound": "Скрывать найденное",
    "filters.progress": ({ found, total }) => `Найдено ${found} из ${total}`,
    "filters.groupCount": ({ shown, total }) => `${shown} из ${total}`,
    "filters.hideGroup": "Скрыть группу",
    "filters.showGroup": "Показать группу",
    "lang.label": "Язык",
    "theme.title": "Оформление",
    "theme.current": "Закат",
    "theme.bay": "Залив",
    "theme.field": "Прибор",
    "theme.atlas": "Атлас",

    "progress.hint": "Safari и приложение на экране «Домой» хранят прогресс отдельно. Скопируйте ссылку в одном и вставьте в другом.",
    "progress.copy": "Копировать ссылку",
    "progress.paste": "Вставить ссылку",
    "progress.none": "Пока ничего не отмечено найденным",
    "progress.copied": "Ссылка с прогрессом скопирована",
    "progress.copyManual": "Скопируйте ссылку:",
    "progress.pastePrompt": "Вставьте ссылку с прогрессом:",
    "progress.invalid": "В ссылке нет данных о прогрессе",
    "progress.nothingNew": "Всё из ссылки уже отмечено",
    "progress.confirm": ({ n }) =>
      `В ссылке ${n} ${pluralRu(n, "найденная метка", "найденные метки", "найденных меток")}, которых здесь ещё нет. Добавить их к вашему прогрессу?`,
    "progress.imported": ({ n }) => `Добавлено к прогрессу: ${n}`,

    "sync.title": "Вдвоём",
    "sync.off": "Закрывайте карту вместе: отметки с двух телефонов сливаются и сразу появляются на другом.",
    "sync.start": "Включить общий прогресс",
    "sync.join": "Войти по ссылке",
    "sync.invite": "Пригласить",
    "sync.leave": "Выйти",
    "sync.connecting": "Общий прогресс включён · подключение…",
    "sync.alone": "Общий прогресс включён · второй телефон не в сети",
    "sync.together": ({ n }) => `Общий прогресс включён · на связи ${n} ${pluralRu(n, "телефон", "телефона", "телефонов")}`,
    "sync.offline": "Общий прогресс включён · нет связи, отметки уйдут, когда она появится",
    "sync.created": "Общий прогресс включён. Отправьте приглашение на второй телефон.",
    "sync.joinPrompt": "Вставьте ссылку-приглашение:",
    "sync.invalid": "Это не ссылка-приглашение",
    "sync.joinConfirm": "Подключиться к общему прогрессу? Ваши отметки сольются с отметками второго телефона, и дальше каждая отметка будет видна на обоих.",
    "sync.switchConfirm": "Этот телефон уже делит прогресс с кем-то. Выйти оттуда и подключиться сюда?",
    "sync.joined": "Общий прогресс включён",
    "sync.leaveConfirm": "Отключить общий прогресс? Ваши отметки останутся на этом телефоне.",
    "sync.left": "Общий прогресс выключен",
    "sync.inviteText": "Присоединяйся к моему прогрессу в Leonida Map",
    "sync.inviteCopied": "Ссылка-приглашение скопирована",
    "sync.partnerFound": ({ name }) => `Отмечено на другом телефоне: ${name}`,
    "sync.merged": ({ n }) => `Синхронизировано: ${n} ${pluralRu(n, "отметка", "отметки", "отметок")}`,

    "credits.data": "Данные и скриншоты:",
    "credits.map": "Карта:",
    "credits.ingame": "карта из самой игры",
    "credits.community": ", сообщество игроков.",
    "credits.names": "Названия категорий переведены.",
    "credits.icons": "Иконки:",
    "credits.ground": "Фон загрузки:",
    "credits.reference": "Количество коллекционных предметов сверено с",
    "credits.via": "через",
    "credits.and": "и",
    "details.unconfirmed": ({ name }) => `Нет в списке «${name}» у Map Genie и GTAVIMap, а он совпадает с игровым счётом: скорее всего, это дубль или метка не на месте.`,
    "stats.need": ({ text }) => `Для 100%: ${text}`,
    "stats.subsDone": ({ done, total }) => `Собрано ${done} из ${total}`,
    "filters.subsAria": ({ name }) => `${name}: подкатегории`,
    "credits.unofficial": "Неофициальная фанатская карта, не связана с Rockstar Games.",
    "data.info": ({ n, live }) =>
      `${n} ${pluralRu(n, "метка", "метки", "меток")}. ${live ? "Данные свежие, загружены из сети." : "Нет сети: показан сохранённый снимок данных."}`,

    "viewer.label": "Скриншот",
    "viewer.close": "Закрыть",
    "viewer.zoomIn": "Увеличить",
    "viewer.zoomOut": "Вписать в экран",

    "install.title": "Установите как приложение.",
    "install.lead": "В Safari нажмите",
    "install.share": "Поделиться",
    "install.addHome": "На экран «Домой»",
    "install.close": "Скрыть подсказку",
    "install.progress": "Прогресс из Safari не переносится сам: используйте «Фильтры» → «Копировать ссылку».",
  },
};

let current = DEFAULT_LANG;

export const getLang = () => current;

export function setLang(lang) {
  current = LANGS.includes(lang) ? lang : DEFAULT_LANG;
  return current;
}

export function t(key, params = {}) {
  const value = STRINGS[current][key] ?? STRINGS[DEFAULT_LANG][key] ?? key;
  return typeof value === "function" ? value(params) : value;
}

// Picks the current language from a { en, ru } name.
export const localized = (name) => name?.[current] ?? name?.[DEFAULT_LANG] ?? "";

// Russian names of the location types in the source data, keyed in lower case; brand names stay as they are.
const TYPES_RU = {
  "1010 mural": "Мурал 1010",
  atm: "Банкомат",
  "ahol street art": "Стрит-арт Ahol",
  airport: "Аэропорт",
  "ammu-nation": "Амму-Нация",
  arcade: "Аркада",
  "armor spawn": "Бронежилет",
  "base jump": "Прыжок с парашютом",
  bank: "Банк",
  bar: "Бар",
  "basketball hoop": "Баскетбольное кольцо",
  "book swap": "Обмен книгами",
  "bus stop": "Автобусная остановка",
  "cafe takeout": "Кафе навынос",
  "café and takeout": "Кафе и еда навынос",
  "car dealership": "Автосалон",
  "car meet": "Автосходка",
  "car wash": "Автомойка",
  cinema: "Кинотеатр",
  "city / town": "Город",
  "clothes shop": "Магазин одежды",
  "clothing pickups": "Одежда-находка",
  "clothing souvenir": "Одежда-сувенир",
  "clothing sportswear": "Спортивная одежда",
  "cocaine flamingo": "Кокаиновый фламинго",
  "collectible card": "Коллекционная карточка",
  comic: "Комикс",
  comics: "Комиксы",
  "convenience store": "Продуктовый магазин",
  doubloon: "Дублон",
  "drone race": "Гонка дронов",
  "ev charger": "Зарядка для электромобилей",
  "easter egg": "Пасхалка",
  electronics: "Электроника",
  fence: "Скупщик",
  ferry: "Паром",
  "fire station": "Пожарная часть",
  "fishing spot": "Рыбное место",
  "food and drink": "Еда и напитки",
  "gang operation": "Притон",
  "gang compound": "База банды",
  garage: "Гараж",
  "gas station": "Автозаправка",
  golf: "Гольф",
  gym: "Спортзал",
  "hair salon": "Парикмахерская",
  helipad: "Вертолетная площадка",
  "hidden package": "Тайник",
  hospital: "Больница",
  hunting: "Охота",
  "kitty litter lab": "Лаборатория Kitty Litter",
  "knife flight": "Пролет «на ноже»",
  landmark: "Достопримечательность",
  "liquor store": "Алкомаркет",
  "luxury watch": "Часы класса люкс",
  magazine: "Журнал",
  marina: "Пристань",
  "meditation spot": "Место для медитации",
  "message in a bottle": "Послание в бутылке",
  meteorite: "Метеорит",
  "mini golf": "Мини-гольф",
  "mod shop": "Автомастерская",
  nightclub: "Ночной клуб",
  parachuting: "Прыжок с парашютом",
  "parking garage": "Крытая парковка",
  "pay 'n' spray": "Pay 'n' Spray",
  "payday loan": "Микрозаймы",
  "phone store": "Салон связи",
  "police station": "Полицейский участок",
  pool: "Бильярд",
  race: "Гонка",
  "random event": "Случайное событие",
  safe: "Сейф",
  safehouse: "Убежище",
  "scoop container": "Контейнер SCOOP",
  shipwreck: "Обломки корабля",
  "shoe shop": "Обувной магазин",
  "shooting range": "Стрельбище",
  "side mission": "Побочное задание",
  "smash 'n' grab": "Smash 'n' Grab",
  "standout vehicle": "Особый транспорт",
  station: "Станция",
  "street food": "Уличная еда",
  "stunt jump": "Каскадерский прыжок",
  "style magazine": "Журнал о стиле",
  "tattoo parlour": "Тату-салон",
  "towable atm": "Банкомат на буксир",
  treasure: "Сокровище",
  "under the bridge": "Пролет под мостом",
  "underwater discovery": "Подводная находка",
  "unique weapon": "Уникальное оружие",
  "unique playlist": "Уникальный плейлист",
  "vehicle rental": "Аренда транспорта",
  "vehicle request": "Заказ транспорта",
  "vehicle spawn": "Транспорт",
  "vice city portal": "Портал Vice City",
  "waink curiosity": "Диковинка WAiNK",
  "waink landmark": "Ориентир WAiNK",
  "waink sculpture": "Скульптура WAiNK",
  "waink noflusher": "WAiNK Noflusher",
  "weapon pickup": "Оружие",
  "wyman car": "Машина Wyman",
  "yellow loot box": "Жёлтый ящик с добычей",
};

// Leonida's place names, as the Russian text of the game writes them.
const PLACES_RU = {
  "vice city": "Вайс-Сити",
  "vice beach": "Вайс-Бич",
  "port gellhorn": "Порт-Геллхорн",
  ambrosia: "Амброзия",
  capri: "Капри",
  "gloriana key": "Глориана-Ки",
  hamlet: "Хэмлет",
  "key lento": "Ки-Ленто",
  "watson bay": "Уотсон-Бэй",
  "waning sands": "Уэйнинг-Сэндс",
};

export const russianPlace = (name) => PLACES_RU[name?.toLowerCase()] ?? "";

export function localizedPlace(name) {
  return (current === "ru" && russianPlace(name)) || (name ?? "");
}

// Subcategory labels that are words rather than names (gangs, card sets and wrecks stay as they are);
// the game's own wording where it has one.
const SUBS_RU = {
  landmark: "Ориентиры",
  curiosity: "Диковинки",
  sculpture: "Скульптуры",
  "peewee billboard": "Рекламные щиты Peewees",
  "noflusher tag": "Метки несмывателей",
  "jason's magazine style": "Стили из журналов для Джейсона",
  "lucia's magazine style": "Стили из журналов для Лусии",
  criminals: "Преступники",
  armchair: "Кресло",
  bucket: "Ведро",
  chair: "Стул",
  cone: "Конус",
  container: "Контейнер",
  fridge: "Холодильник",
  mattress: "Матрас",
  pallet: "Поддон",
  tire: "Шина",
  tv: "Телевизор",
  wheel: "Колесо",
};

export const russianSub = (sub) => SUBS_RU[sub?.toLowerCase()] ?? "";

export function localizedSub(sub) {
  return (current === "ru" && russianSub(sub)) || (sub ?? "");
}

// A location type from the source data in the current language; card sets read "Карточка <set>" in Russian.
export function russianType(type) {
  if (!type) return "";
  const known = TYPES_RU[type.toLowerCase()];
  if (known) return known;
  const card = /^(.+) card$/i.exec(type);
  return card ? `Карточка ${card[1]}` : "";
}

export function localizedType(type) {
  return (current === "ru" && russianType(type)) || (type ?? "");
}

const ATTRS = ["aria-label", "placeholder", "title", "alt", "content"];

// Fills elements marked with data-i18n (text) and data-i18n-<attr> (attribute) from the current language.
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const attr of ATTRS) {
    for (const el of root.querySelectorAll(`[data-i18n-${attr}]`)) el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
  }
  document.documentElement.lang = current;
  document.title = t("doc.title");
}
