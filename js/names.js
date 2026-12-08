// One spelling per object: copies of the same item ("Book: Help Me, Help You, Help Me", "\"Help me, help you,
// help me\"") come from different contributors to the source data. Only the shown name changes; ids, and so the
// found marks, stay as they are.

// Leading labels that only repeat what the type line already says.
const LABELS = { magazine: /^(book|magazine|comic):\s+/i };
const QUOTED = /^["“«](.+)["”»]$/;

// Different titles of one item, both as name keys (see nameKey): the second is shown.
const SAME_ITEM = new Map([["help me help you the pyramid of success", "help me help you help me"]]);

function clean(name, cat) {
  let text = name.trim();
  text = text.match(QUOTED)?.[1].trim() ?? text;
  const label = LABELS[cat];
  return label ? text.replace(label, "") : text;
}

// Case, accents, punctuation and "&" vs "and" don't make a different name.
export function nameKey(name) {
  const key = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return SAME_ITEM.get(key) ?? key;
}

const allCaps = (text) => /[A-Z]/.test(text) && text === text.toUpperCase() && text.replace(/[^A-Za-z]/g, "").length > 3;
const capitalised = (text) => text.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).length;

// The spelling shown for each name key: not shouting in capitals, then the most used one, then the one with more
// capitalised words (title case), then the first seen.
function preferred(variants) {
  return [...variants.entries()]
    .map(([text, { count, order }]) => ({ text, count, order }))
    .sort((a, b) => allCaps(a.text) - allCaps(b.text) || b.count - a.count || capitalised(b.text) - capitalised(a.text) || a.order - b.order)[0].text;
}

export function unifyNames(locations) {
  const groups = new Map();
  let order = 0;
  for (const loc of locations) {
    loc.name = clean(loc.name, loc.cat);
    const key = nameKey(loc.name);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, new Map());
    const variants = groups.get(key);
    const seen = variants.get(loc.name) ?? { count: 0, order: order++ };
    seen.count++;
    variants.set(loc.name, seen);
  }
  const shown = new Map([...groups].map(([key, variants]) => [key, preferred(variants)]));
  for (const loc of locations) {
    const key = nameKey(loc.name);
    if (shown.has(key)) loc.name = shown.get(key);
  }
}
