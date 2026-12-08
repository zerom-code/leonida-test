export const normalize = (text) =>
  (text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ё/g, "е")
    .replace(/[’'`´]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// categoryNames(key) returns the category name in every UI language, so either language matches;
// translation(loc) adds a translated description and names(loc) translated names, so they are found in either language.
export function indexLocations(locations, categoryNames, translation = () => "", names = () => "") {
  for (const loc of locations) {
    loc.searchDesc = descriptionText(loc, translation);
    loc.searchName = normalize(loc.name);
  }
  reindexNames(locations, categoryNames, names);
}

export function reindexNames(locations, categoryNames, names) {
  for (const loc of locations) {
    loc.searchMain = normalize([loc.name, loc.type, loc.sub, ...categoryNames(loc.cat), loc.area, loc.district, names(loc)].join(" "));
  }
}

const descriptionText = (loc, translation) => normalize([loc.description, ...(loc.mgDescriptions ?? []), translation(loc)].join(" "));

// Rebuilds only the description field, a chunk per idle slot, so a late translation doesn't block the page.
export function reindexDescriptions(locations, translation, chunk = 250) {
  const schedule = globalThis.requestIdleCallback ? (cb) => requestIdleCallback(cb, { timeout: 500 }) : (cb) => setTimeout(cb, 0);
  let i = 0;
  return new Promise((resolve) => {
    const step = () => {
      for (const end = Math.min(i + chunk, locations.length); i < end; i++) {
        locations[i].searchDesc = descriptionText(locations[i], translation);
      }
      if (i < locations.length) schedule(step);
      else resolve();
    };
    schedule(step);
  });
}

// Russian words change their endings ("маяк", "маяки", "в Геллхорне"): a longer Cyrillic query word is matched by its
// stem, so any form finds the name.
const RU_ENDING = /(ами|ями|ого|его|ому|ему|ах|ях|ам|ям|ов|ев|ей|ой|ий|ый|ая|яя|ое|ее|ом|ем|[аеиоуыьйяю])$/;
function stem(word) {
  if (word.length < 5 || !/[а-я]/.test(word)) return word;
  const cut = word.replace(RU_ENDING, "");
  return cut.length >= 4 ? cut : word;
}

// Matches every word of the query against name, type, category and district;
// descriptions are searched only when that finds nothing.
export function search(locations, query) {
  const words = normalize(query).split(" ").filter(Boolean).map(stem);
  if (!words.length) return null;
  const hit = (text) => words.every((w) => text.includes(w));
  let matches = locations.filter((l) => hit(l.searchMain));
  let inDescriptions = false;
  if (!matches.length) {
    matches = locations.filter((l) => hit(l.searchDesc));
    inDescriptions = matches.length > 0;
  }
  return { words, matches, inDescriptions };
}

// Groups matches by name and category so a card and its variants show as one row with a count.
export function groupResults({ words, matches }, locale = "en") {
  const groups = new Map();
  for (const loc of matches) {
    const key = `${loc.cat}:${loc.searchName}`;
    const group = groups.get(key) ?? { name: loc.name, cat: loc.cat, items: [] };
    group.items.push(loc);
    groups.set(key, group);
  }
  const first = words[0];
  const score = (g) => {
    const name = g.items[0].searchName;
    if (name.startsWith(first)) return 0;
    if (name.split(" ").some((w) => w.startsWith(first))) return 1;
    return 2;
  };
  return [...groups.values()].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, locale));
}
