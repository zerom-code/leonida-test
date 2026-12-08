// One spelling per object: copies of the same item ("Book: Help Me, Help You, Help Me", "\"Help me, help you,
// help me\"") come from different contributors to the source data. Only the shown name changes; ids, and so the
// found marks, stay as they are.

// Leading labels that only repeat what the type line already says.
const LABELS = { magazine: /^(book|magazine|comic):\s+/i };
const QUOTED = /^["“«](.+)["”»]$/;

// Different titles or misspellings of one item, both as name keys (see nameKey): the second is shown.
const SAME_ITEM = new Map([
  ["helpmehelpyouthepyramidofsuccess", "helpmehelpyouhelpme"],
  ["childrenofwizardzang", "childrenofwizardwang"],
]);

function clean(name, cat) {
  let text = name.trim();
  text = text.match(QUOTED)?.[1].trim() ?? text;
  const label = LABELS[cat];
  return label ? text.replace(label, "") : text;
}

// Case, accents, spacing, punctuation and "&" vs "and" don't make a different name.
export function nameKey(name) {
  const key = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
  return SAME_ITEM.get(key) ?? key;
}

// Books and magazines go by their title; contributors add copy numbers ("Foiled 2"), issues ("Pêche #69"),
// subtitles and taglines ("Remote Strike: A Modern Military Memoir"), labels ("(Book)") and where the copy lies
// ("The Cowboy's Prayer (bar)"). Each of these comes off only when what is left is itself a name in the category
// (or, for copy numbers, is left by two copies: "Endowed 1", "Endowed 2"), so a title that merely contains a colon
// or brackets stays whole.
const TITLE_CATEGORIES = new Set(["magazine"]);
const LABEL_SUFFIX = /\s*\((book|magazine|comic)\)$/i;
const COPY_NUMBER = /\s+(#\s*|number\s+)?\d+$/i;
const TITLE_TRIMS = [/\s*\([^()]*\)$/, /(:|\s-)\s+[^:]*$/, /\s+magazine$/i, COPY_NUMBER];

function titleCores(locations) {
  const titled = locations.filter((loc) => TITLE_CATEGORIES.has(loc.cat));
  for (const loc of titled) loc.name = loc.name.replace(LABEL_SUFFIX, "");
  const known = new Set(titled.map((loc) => nameKey(loc.name)));
  const numbered = new Map();
  for (const loc of titled) {
    const base = nameKey(loc.name.replace(COPY_NUMBER, ""));
    if (base !== nameKey(loc.name)) numbered.set(base, (numbered.get(base) ?? 0) + 1);
  }
  for (const [base, copies] of numbered) if (copies >= 2) known.add(base);
  const cores = new Map();
  for (const loc of titled) {
    let core = loc.name;
    for (let changed = true; changed; ) {
      changed = false;
      for (const trim of TITLE_TRIMS) {
        const shorter = core.replace(trim, "").trim();
        if (shorter && shorter !== core && known.has(nameKey(shorter))) {
          core = shorter;
          changed = true;
        }
      }
    }
    cores.set(loc, core);
  }
  return cores;
}

const allCaps = (text) => /[A-Z]/.test(text) && text === text.toUpperCase() && text.replace(/[^A-Za-z]/g, "").length > 3;
const capitalised = (text) => text.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).length;

// The spelling shown for each name key: not shouting in capitals, then the most used one, then the shorter one,
// then the one with more capitalised words (title case), then the first seen.
function preferred(variants) {
  return [...variants.entries()]
    .map(([text, { count, order }]) => ({ text, count, order }))
    .sort(
      (a, b) =>
        allCaps(a.text) - allCaps(b.text) || b.count - a.count || a.text.length - b.text.length || capitalised(b.text) - capitalised(a.text) || a.order - b.order,
    )[0].text;
}

export function unifyNames(locations) {
  for (const loc of locations) loc.name = clean(loc.name, loc.cat);
  const cores = titleCores(locations);
  for (const [loc, core] of cores) loc.name = core;
  const groups = new Map();
  let order = 0;
  for (const loc of locations) {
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
