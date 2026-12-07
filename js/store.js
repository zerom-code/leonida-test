const KEY = "leonida-map:v1";
export const THEMES = ["current", "bay", "field", "atlas"];

// High-volume services stay off until turned on in Filters, so the first view isn't a wall of pins.
const DEFAULT_HIDDEN = ["vspawn", "weaponspawn", "bus", "transit", "parking", "helipad", "ev", "gas", "carwash", "atm", "clothing", "footwear", "haircut", "tattoo", "electronics", "comicshop", "streetfood", "cafe", "bar", "club", "civic"];

// Categories added hidden after launch: hidden once for existing users too, then left to their choice.
const NEW_HIDDEN = ["unconfirmed"];

const strings = (value, fallback) => (Array.isArray(value) ? value.filter((v) => typeof v === "string") : fallback);
const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);

function validView(view) {
  const c = view?.center;
  return Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Number.isFinite(view.zoom) ? { center: [c[0], c[1]], zoom: view.zoom, frame: view.frame } : null;
}

// Saved values are checked one by one, so a corrupt or outdated entry falls back to its default.
function load() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {}
  if (!saved || typeof saved !== "object") saved = {};
  return {
    hiddenCats: [
      ...strings(saved.hiddenCats, DEFAULT_HIDDEN),
      ...NEW_HIDDEN.filter((k) => !strings(saved.knownHidden, []).includes(k)),
    ],
    found: strings(saved.found, []),
    // "category|subcategory" of subcategories turned off while their category stays on.
    hiddenSubs: strings(saved.hiddenSubs, []),
    hideFound: bool(saved.hideFound, true),
    style: saved.style === "day" ? "day" : "night",
    view: validView(saved.view),
    installHintDismissed: bool(saved.installHintDismissed, false),
    lang: saved.lang === "ru" ? "ru" : "en",
    theme: THEMES.includes(saved.theme) ? saved.theme : "current",
  };
}

const saved = load();

export const state = {
  ...saved,
  hiddenCats: new Set(saved.hiddenCats),
  hiddenSubs: new Set(saved.hiddenSubs),
  found: new Set(saved.found),
};

export function save() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        hiddenCats: [...state.hiddenCats],
        hiddenSubs: [...state.hiddenSubs],
        found: [...state.found],
        hideFound: state.hideFound,
        style: state.style,
        view: state.view,
        installHintDismissed: state.installHintDismissed,
        lang: state.lang,
        theme: state.theme,
        knownHidden: NEW_HIDDEN,
      }),
    );
  } catch {}
}

// Home Screen web apps on iOS are exempt from Safari's 7-day storage eviction, but asking costs nothing.
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}

/* Progress link: Safari and the Home Screen app keep separate storage, so found ids travel in a URL hash. */

const HASH_KEY = "found";
const MAX_IDS = 50000;
// A full progress link compresses to ~30k chars; the caps stop a crafted link from inflating into hundreds of MB.
const MAX_ENCODED = 100_000;
const MAX_BYTES = 2_000_000;

const toBase64Url = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

// Reads the inflated stream chunk by chunk and gives up as soon as it grows past MAX_BYTES.
async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      reader.cancel().catch(() => {});
      throw new Error("progress payload too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

// "z." marks deflate-compressed ids, "p." plain ones for browsers without CompressionStream.
export async function progressLink(ids) {
  const bytes = new TextEncoder().encode([...ids].join(","));
  const payload = "CompressionStream" in window ? `z.${toBase64Url(await pipe(bytes, new CompressionStream("deflate-raw")))}` : `p.${toBase64Url(bytes)}`;
  return `${location.origin}${location.pathname}#${HASH_KEY}=${payload}`;
}

// Returns the ids from a progress link or hash, or null when there are none or the text is malformed.
export async function parseProgress(text) {
  const match = /[#&]found=([zp])\.([\w-]+)/.exec(text ?? "");
  if (!match) return null;
  const [, kind, payload] = match;
  // Plain payloads decode to 3/4 of their length, so they get the decoded-size cap instead.
  if (payload.length > (kind === "z" ? MAX_ENCODED : (MAX_BYTES * 4) / 3)) return null;
  try {
    let bytes = fromBase64Url(payload);
    if (kind === "z") bytes = await inflate(bytes);
    const ids = new TextDecoder().decode(bytes).split(",").filter((id) => id && id.length <= 200);
    return ids.length && ids.length <= MAX_IDS ? ids : null;
  } catch {
    return null;
  }
}
