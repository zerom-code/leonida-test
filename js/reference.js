// Applies data/reference.json (tools/sync-reference.mjs) to the live locations, so that every checked collectible is
// one pin in one category: a "reference" category ends up with exactly the in-game number of items, a "fill"
// category gains the items two other maps agree on.

// A live location and a reference item this close (map units, 1 unit = 32 m) are the same object. What is left
// unpaired after that is paired again within LINK_FAR: maps place one object up to ~150 m apart, and such a pair
// is far likelier one object than a missing one next to a duplicate.
const LINK = 1.5;
const LINK_FAR = 5;
// Two pins of one category this close (about 20 m) are one object whatever their names say.
const SAME_SPOT = 0.6;
// A word in at least this share of a list's names says nothing about which object it is ("Gold Doubloon 07").
const GENERIC_SHARE = 0.25;

export const UNCONFIRMED = "unconfirmed";

// One-to-one pairs of a and b within max, closest first, skipping indexes already in out and pairs allow(i, j)
// rejects: Map from a to b.
function pairWithin(a, b, max, out = new Map(), allow = () => true) {
  const taken = new Set(out.values());
  const candidates = [];
  for (let i = 0; i < a.length; i++) {
    if (out.has(i)) continue;
    for (let j = 0; j < b.length; j++) {
      if (taken.has(j)) continue;
      const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
      if (d <= max && allow(i, j)) candidates.push([d, i, j]);
    }
  }
  candidates.sort((p, q) => p[0] - q[0]);
  for (const [, i, j] of candidates) {
    if (out.has(i) || taken.has(j)) continue;
    out.set(i, j);
    taken.add(j);
  }
  return out;
}

const pair = (a, b) => pairWithin(a, b, LINK_FAR, pairWithin(a, b, LINK));

const words = (name) =>
  new Set(
    String(name ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .split(/[^a-z0-9]+/)
      .map((w) => w.replace(/s$/, ""))
      .filter((w) => w.length > 2 && !/^\d+$/.test(w)),
  );

function genericWords(names) {
  const counts = new Map();
  for (const name of names) for (const w of words(name)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return new Set([...counts].filter(([, n]) => n >= Math.max(2, names.length * GENERIC_SHARE)).map(([w]) => w));
}

// Two names may stand for one object unless both have words of their own and share none of them.
function namesAgree(a, b, generic) {
  const wa = [...words(a)].filter((w) => !generic.has(w));
  const wb = new Set([...words(b)].filter((w) => !generic.has(w)));
  return !wa.length || !wb.size || wa.some((w) => wb.has(w));
}

const nearest = (loc, list) => {
  let best = null;
  for (const o of list) {
    const d = Math.hypot(o.x - loc.x, o.y - loc.y);
    if (!best || d < best.d) best = { d, o };
  }
  return best;
};

// Returns { locations, aliases, subs }: reference items added where the live data lacks them, live pins a reference item
// claims moved into its category, second pins of one object dropped, and the rest of a reference category's pins
// moved to UNCONFIRMED. A live location keeps its id when it is claimed, so found marks stay; aliases maps the id of
// every dropped pin, and of every reference item a live pin stands for, to the pin kept for that object, so its found
// mark can move there; subs maps a category
// to its subcategories (card sets, gangs) in the order the reference lists them.
// makeLocation(item, cat, source) builds a location for a reference item.
export function applyReference(locations, reference, makeLocation) {
  const aliases = new Map();
  const subs = new Map();
  const categories = reference?.categories;
  if (!categories || typeof categories !== "object") return { locations, aliases, subs };
  const dropped = new Set();
  const added = [];
  for (const [cat, def] of Object.entries(categories)) {
    const items = (Array.isArray(def?.items) ? def.items : []).filter(
      (it) => it && typeof it.id === "string" && Number.isFinite(it.x) && Number.isFinite(it.y),
    );
    if (!items.length) continue;
    if (Array.isArray(def.subs) && def.subs.length) subs.set(cat, def.subs.filter((s) => typeof s === "string"));
    const claimFrom = new Set(Array.isArray(def.claim) ? def.claim : []);
    const ours = locations.filter((l) => l.cat === cat);
    const others = locations.filter((l) => claimFrom.has(l.cat));
    const links = pair(ours, items);
    // Pins of other categories may stand for an item only when their name agrees with it.
    const generic = genericWords(items.map((it) => it.name));
    const free = items.map((_, j) => j).filter((j) => ![...links.values()].includes(j));
    const otherLinks = pairWithin(
      others,
      free.map((j) => items[j]),
      LINK_FAR,
      new Map(),
      (i, k) => namesAgree(others[i].name, items[free[k]].name, generic),
    );
    const standsFor = new Map();
    for (const [i, j] of links) standsFor.set(j, ours[i]);
    for (const [i, k] of otherLinks) {
      others[i].cat = cat;
      standsFor.set(free[k], others[i]);
    }
    items.forEach((it, j) => {
      const loc = standsFor.get(j);
      if (loc) {
        if (it.sub) loc.sub = it.sub;
        // The item's own id (mg-… for Map Genie) leads to the pin, so progress kept by those ids carries over.
        aliases.set(it.id, loc.id);
        return;
      }
      const made = makeLocation(it, cat, def.source);
      standsFor.set(j, made);
      added.push(made);
    });

    // A second pin of the same category on an item another pin already stands for is that item twice.
    const kept = new Set(standsFor.values());
    const placed = [...standsFor].map(([j, loc]) => ({ x: items[j].x, y: items[j].y, name: items[j].name, loc }));
    // The pin's own type ("Luxury Watch") and a note on where it lies ("(safe)") don't name the object.
    const own = (loc) => String(loc.name ?? "").replace(/\s*\([^()]*\)\s*$/, "");
    const typeWords = (loc) => new Set([...generic, ...words(loc.type)]);
    const sameObject = (loc, near) =>
      near.d <= SAME_SPOT || (near.d <= LINK && [near.o.name, near.o.loc.name].some((name) => namesAgree(own(loc), name, typeWords(loc))));
    for (const loc of ours) {
      if (kept.has(loc)) continue;
      const near = nearest(loc, placed);
      if (near && sameObject(loc, near)) {
        aliases.set(loc.id, near.o.loc.id);
        dropped.add(loc);
      } else if (def.mode === "reference") {
        loc.unconfirmedFrom = cat;
        loc.cat = UNCONFIRMED;
      }
    }

    // Pins other categories keep for an object of this list (a wreck filed as both a shipwreck and a discovery).
    for (const rule of Array.isArray(def.absorb) ? def.absorb : []) {
      const name = rule.name ? new RegExp(rule.name, "i") : null;
      for (const loc of locations) {
        if (loc.cat !== rule.cat || dropped.has(loc) || (name && !name.test(loc.name))) continue;
        const near = nearest(loc, placed);
        if (!near || near.d > (rule.within ?? LINK)) continue;
        if (rule.sameName && words(loc.name).size && ![...words(loc.name)].every((w) => words(near.o.name).has(w))) continue;
        aliases.set(loc.id, near.o.loc.id);
        dropped.add(loc);
      }
    }
  }
  const out = locations.filter((l) => !dropped.has(l)).concat(added);
  return { locations: out, aliases, subs };
}
