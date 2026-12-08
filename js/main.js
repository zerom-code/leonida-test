import * as maplibregl from "../vendor/maplibre/maplibre-gl.mjs";
import { CATEGORIES, COMPLETION, GROUPS, SUB_ICONS, categoryOf, subOf, subSlug } from "./categories.js";
import { applyReference, UNCONFIRMED } from "./reference.js";
import { unifyNames } from "./names.js";
import { ISLAND_BOUNDS, PAN_BOUNDS, TILE_ARCHIVES, TILE_BOUNDS, TILE_MAX_ZOOM, TILE_MIN_ZOOM, VIEW_FRAME, pointInArea, prepareArea, toLngLat } from "./coords.js";
import { archiveTile } from "./pmtiles.js";
import { blipImage, blipSvg, fillIcons, uiIcon } from "./icons.js";
import { applyStatic, getLang, localized, localizedPlace, localizedSub, localizedType, russianPlace, russianSub, russianType, setLang, t } from "./i18n.js";
import { renderMarkdown } from "./markdown.js";
import { groupResults, indexLocations, reindexDescriptions, reindexNames, search } from "./search.js";
import { parseProgress, progressLink, requestPersistence, save, state, THEMES } from "./store.js";
import { inRoom, inviteLink, joinRoom, leaveRoom, recordMark, roomFromText, startSync, syncStatus } from "./sync.js";
import { countUp, endLoadingGround, foundRing, hasIsland, hideHalo, irisSwitch, mountLoadingGround, reducedMotion, replay, showHalo } from "./motion.js";

const SOURCE = "https://fbritoferreira.github.io/gta6/";
// Open sea around the tiles, as GTAVIMap paints it.
const BACKGROUND = { night: "#272962", day: "#549cb4" };
const GROUP_ORDER = ["places", "vehicle", "activity", "crime", "collect"];
// Below this zoom pins are drawn as coloured dots: icons would only pile up into a solid blob.
const ICON_ZOOM = 9.6;
const SPARSE_PINS = 400;

const $ = (id) => document.getElementById(id);
// Wide screens put the dock on the left and the details on the right instead of bottom sheets (see app.css).
const sideLayout = () => matchMedia("(min-width: 1024px)").matches;
// The side panel's 420px plus its 16px margin, as set in app.css.
const DETAILS_SIDE_WIDTH = 436;
const catByKey = new Map(CATEGORIES.map((c) => [c.key, c]));
const categoryName = (key) => localized(catByKey.get(key)?.name);
const categoryNames = (key) => Object.values(catByKey.get(key)?.name ?? {});

let locations = [];
let byId = new Map();
// Ids of pins dropped as a second copy of one object -> the pin kept for it (reference.js).
let aliases = new Map();
// Category key -> its subcategories in display order (card sets, gangs, WAiNK groups, Kenton's wrecks).
let subsByCat = new Map();
const subKey = (cat, sub) => `${cat}|${sub}`;
// The subcategory whose own icon a pin of this category and subcategory shows, if its category has them.
const iconSub = (cat, sub) => (sub && SUB_ICONS.has(cat) ? sub : undefined);
// Narrows the map: { kind: "search", items, query, picked? } or { kind: "progress", cat, sub? } for what's left in one
// category or one of its subcategories.
// picked marks a single result chosen from the list rather than all matches of the typed query.
let focus = null;
let selectedId = null;
let map;
let dataInfo = null;
let searchTimer = null;
let pendingOpen = null;
let descriptionsRu = null;
let descriptionsRuLoad = null;
let showOriginal = false;

async function fetchJson(url, timeout = 12000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function fetchArray(url, timeout) {
  const data = await fetchJson(url, timeout);
  if (!Array.isArray(data)) throw new Error(`${url}: not an array`);
  return data;
}

const str = (value) => (typeof value === "string" ? value : "");

async function loadLocations() {
  try {
    return { raw: await fetchArray(`${SOURCE}data/locations.json`), live: true };
  } catch {
    return { raw: await fetchArray("data/locations.json"), live: false };
  }
}

async function loadDistricts() {
  const raw = await fetchArray(`${SOURCE}data/districts.json`, 8000).catch(() => []);
  return raw
    .filter((d) => d && typeof d.name === "string" && Array.isArray(d.rings) && Number.isFinite(d.x) && Number.isFinite(d.y))
    .map((d) => ({ name: d.name, x: d.x, y: d.y, area: prepareArea(d.rings) }))
    .filter((d) => d.area.rings.length);
}

// Each Map Genie pin adds its description and screenshots to the location tools/sync-mapgenie.mjs matched it to;
// if that id is gone from the live data, to the nearest location within MAP_GENIE_RADIUS map units.
const MAP_GENIE_RADIUS = 0.5;

// A found mark on a pin that turned out to be a second copy of an object moves to the pin kept for it.
function moveFoundToAliases() {
  let moved = false;
  for (const [from, to] of aliases) {
    if (!state.found.has(from)) continue;
    state.found.delete(from);
    state.found.add(to);
    moved = true;
  }
  if (moved) save();
}

async function loadReference() {
  const data = await fetchJson("data/reference.json", 20000).catch(() => null);
  return data && typeof data === "object" ? data : null;
}

// A reference item the live data lacks becomes a location of its own, under the reference source's id.
function referenceLocation(item, cat, source) {
  return {
    id: item.id,
    name: str(item.name) || categoryName(cat),
    x: item.x,
    y: item.y,
    kind: cat,
    type: "",
    area: "",
    description: "",
    screenshot: "",
    sub: str(item.sub),
    addedFrom: source,
    mgDescriptions: [],
    mgImages: [],
    cat,
  };
}

async function loadMapGenie() {
  const pins = await fetchArray("data/mapgenie.json", 20000).catch(() => []);
  return pins.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
}

function attachMapGenie(pins) {
  const cell = (x, y) => `${Math.floor(x)},${Math.floor(y)}`;
  const grid = new Map();
  for (const loc of locations) {
    const key = cell(loc.x, loc.y);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(loc);
  }
  for (const pin of pins) {
    // A location added from Map Genie's own list sits exactly on its pin and takes it before any other.
    const own = (grid.get(cell(pin.x, pin.y)) ?? []).find((l) => l.addedFrom === "mapgenie" && Math.hypot(l.x - pin.x, l.y - pin.y) < 0.05);
    let nearest = own ?? byId.get(pin.id) ?? null;
    let best = nearest ? 0 : MAP_GENIE_RADIUS;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const loc of grid.get(cell(pin.x + dx, pin.y + dy)) ?? []) {
          const d = Math.hypot(loc.x - pin.x, loc.y - pin.y);
          if (d < best) [nearest, best] = [loc, d];
        }
      }
    }
    if (!nearest) continue;
    const text = str(pin.description).trim();
    if (text && !nearest.mgDescriptions.includes(text)) nearest.mgDescriptions.push(text);
    for (const id of Array.isArray(pin.images) ? pin.images : []) {
      if (Number.isInteger(id) && !nearest.mgImages.includes(id)) nearest.mgImages.push(id);
    }
  }
}

async function loadData() {
  const [{ raw, live }, districts, mapGenie, reference] = await Promise.all([loadLocations(), loadDistricts(), loadMapGenie(), loadReference()]);

  const base = raw
    .filter((l) => l && typeof l.id === "string" && typeof l.name === "string" && Number.isFinite(l.x) && Number.isFinite(l.y))
    .map((l) => {
      const loc = { ...l, type: str(l.type), area: str(l.area), description: str(l.description), screenshot: str(l.screenshot), mgDescriptions: [], mgImages: [] };
      loc.cat = categoryOf(loc);
      return loc;
    });
  let refSubs;
  ({ locations, aliases, subs: refSubs } = applyReference(base, reference, referenceLocation));
  unifyNames(locations);
  moveFoundToAliases();
  subsByCat = new Map(refSubs);
  for (const loc of locations) {
    if (loc.sub || subsByCat.has(loc.cat)) continue;
    loc.sub = subOf(loc);
  }
  for (const loc of locations) {
    if (!loc.sub || refSubs.has(loc.cat)) continue;
    if (!subsByCat.has(loc.cat)) subsByCat.set(loc.cat, []);
    const list = subsByCat.get(loc.cat);
    if (!list.includes(loc.sub)) list.push(loc.sub);
  }
  for (const [cat, list] of subsByCat) if (!refSubs.has(cat)) list.sort((a, b) => a.localeCompare(b));
  for (const loc of locations) {
    loc.district = districts.find((d) => pointInArea(loc.x, loc.y, d.area))?.name ?? "";
    loc.lngLat = toLngLat(loc.x, loc.y);
  }
  byId = new Map(locations.map((l) => [l.id, l]));
  attachMapGenie(mapGenie);
  indexLocations(locations, categoryNames, searchTranslation, searchNames);
  return { live, districts };
}

const translate = (text) => descriptionsRu?.get(text.trim()) ?? "";
const searchTranslation = (loc) => [loc.description, ...loc.mgDescriptions].map(translate).join(" ");

// Russian names (data/names.ru.json, keyed by the English name): shown in Russian with the original below,
// and searched in either language together with the Russian place names.
let namesRu = null;
let namesRuLoad = null;
const nameRu = (loc) => namesRu?.get(loc.name) ?? "";
const displayName = (loc) => (getLang() === "ru" && nameRu(loc)) || loc.name;
const searchNames = (loc) => [nameRu(loc), russianType(loc.type), russianSub(loc.sub), russianPlace(loc.area), russianPlace(loc.district)].join(" ");

function loadNamesRu() {
  namesRuLoad ??= fetchJson("data/names.ru.json", 20000)
    .then((data) => {
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("names.ru.json: not an object");
      namesRu = new Map(Object.entries(data).filter(([en, ru]) => typeof ru === "string" && ru.trim() && ru !== en));
      reindexNames(locations, categoryNames, searchNames);
      const loc = byId.get(selectedId);
      if (loc) fillDetails(loc);
      refreshSearch();
    })
    .catch(() => {
      namesRuLoad = null;
    });
}

// Russian descriptions are optional, keyed by the trimmed English text; loaded once, then search is re-indexed.
// A failed or malformed load is retried on the next details or search in Russian.
function loadDescriptionsRu() {
  descriptionsRuLoad ??= fetchJson("data/descriptions.ru.json", 20000)
    .then((data) => {
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("descriptions.ru.json: not an object");
      descriptionsRu = new Map(Object.entries(data).filter(([, text]) => typeof text === "string" && text.trim()));
      const loc = byId.get(selectedId);
      if (loc) fillDescription(loc);
      return reindexDescriptions(locations, searchTranslation).then(refreshSearch);
    })
    .catch(() => {
      descriptionsRuLoad = null;
    });
}

function loadTranslationsIfNeeded() {
  if (getLang() !== "ru" || !locations.length) return;
  loadDescriptionsRu();
  loadNamesRu();
}

function visibleLocations() {
  if (focus?.kind === "progress") return locations.filter((l) => l.cat === focus.cat && (!focus.sub || l.sub === focus.sub) && !state.found.has(l.id));
  return shownByFilters(focus ? focus.items : locations);
}

// Hidden by the filters: its category is off, or its subcategory within it.
const filteredOut = (l) => state.hiddenCats.has(l.cat) || Boolean(l.sub && state.hiddenSubs.has(subKey(l.cat, l.sub)));

// Turns a category back on with all its subcategories.
function showCategory(cat) {
  state.hiddenCats.delete(cat);
  for (const sub of subsByCat.get(cat) ?? []) state.hiddenSubs.delete(subKey(cat, sub));
}

// Turns on what hides a location, leaving its category's other subcategories as they were; true if anything changed.
function unhide(loc) {
  if (!filteredOut(loc)) return false;
  if (state.hiddenCats.delete(loc.cat)) {
    // A category that was off comes back with only this subcategory, as if just this one had been ticked.
    for (const sub of subsByCat.get(loc.cat) ?? []) state.hiddenSubs.add(subKey(loc.cat, sub));
  }
  if (loc.sub) state.hiddenSubs.delete(subKey(loc.cat, loc.sub));
  return true;
}

function shownByFilters(pool) {
  const shown = pool.filter((l) => !filteredOut(l));
  return state.hideFound ? shown.filter((l) => !state.found.has(l.id)) : shown;
}

const searchFocus = () => (focus?.kind === "search" ? focus : null);

function render() {
  const features = visibleLocations().map((l) => {
    const found = state.found.has(l.id);
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: l.lngLat },
      properties: {
        id: l.id,
        icon: iconSub(l.cat, l.sub) ? `s-${l.cat}-${subSlug(l.sub)}${found ? "-f" : ""}` : `c-${l.cat}${found ? "-f" : ""}`,
        color: catByKey.get(l.cat)?.color ?? "#fff",
        found,
        sort: GROUP_ORDER.indexOf(catByKey.get(l.cat)?.group),
      },
    };
  });
  map.getSource("pins")?.setData({ type: "FeatureCollection", features });
  const iconZoom = features.length <= SPARSE_PINS ? 0 : ICON_ZOOM;
  map.setLayerZoomRange("pins", iconZoom, 24);
  map.setLayerZoomRange("dots", 0, iconZoom);
  updateStatusChip(features.length);
  updateFilterCounts();
  if ($("progress-sheet").open) renderProgress();
}

/* Map */

function tileUrl(style) {
  return `gta6://${style}/{z}/{x}/{y}`;
}

let emptyTile;
async function transparentTile() {
  emptyTile ??= await new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    canvas.toBlob((blob) => resolve(blob.arrayBuffer()), "image/png");
  });
  return emptyTile.slice(0);
}

maplibregl.addProtocol("gta6", async (params, abortController) => {
  const [, style, z, x, y] = params.url.match(/^gta6:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/);
  const data = await archiveTile(TILE_ARCHIVES[style], +z, +x, +y, abortController.signal);
  return { data: data ?? (await transparentTile()) };
});

function createMap() {
  const savedView = state.view?.frame === VIEW_FRAME ? state.view : null;
  map = new maplibregl.Map({
    container: "map",
    style: {
      version: 8,
      sources: {
        base: {
          type: "raster",
          tiles: [tileUrl(state.style)],
          tileSize: 256,
          minzoom: TILE_MIN_ZOOM,
          maxzoom: TILE_MAX_ZOOM,
          bounds: TILE_BOUNDS,
        },
        pins: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
        selected: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": BACKGROUND[state.style] } },
        { id: "base", type: "raster", source: "base", paint: { "raster-fade-duration": 150 } },
        {
          id: "selected-halo",
          type: "circle",
          source: "selected",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7.6, 14, 12.6, 24],
            "circle-color": "rgba(255,61,139,0.25)",
            "circle-stroke-color": "#ff3d8b",
            "circle-stroke-width": 3,
          },
        },
        {
          id: "dots",
          type: "circle",
          source: "pins",
          maxzoom: ICON_ZOOM,
          layout: { "circle-sort-key": ["get", "sort"] },
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7.6, 2, ICON_ZOOM, 4],
            "circle-color": ["get", "color"],
            "circle-stroke-color": "#0b0d1a",
            "circle-stroke-width": 1,
            "circle-opacity": ["case", ["get", "found"], 0.45, 1],
            "circle-stroke-opacity": ["case", ["get", "found"], 0.45, 1],
          },
        },
        {
          id: "pins",
          type: "symbol",
          source: "pins",
          minzoom: ICON_ZOOM,
          layout: {
            "icon-image": ["get", "icon"],
            "icon-size": ["interpolate", ["linear"], ["zoom"], 7.6, 0.55, ICON_ZOOM, 0.62, 11.6, 0.82, 13.6, 1, 15.6, 1.1],
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
            "symbol-sort-key": ["get", "sort"],
          },
          paint: { "icon-opacity": ["case", ["get", "found"], 0.55, 1] },
        },
      ],
    },
    bounds: savedView ? undefined : ISLAND_BOUNDS,
    center: savedView?.center,
    zoom: savedView?.zoom,
    fitBoundsOptions: { padding: overviewPadding() },
    maxBounds: PAN_BOUNDS,
    minZoom: TILE_MIN_ZOOM,
    maxZoom: 18.5,
    renderWorldCopies: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(
    new maplibregl.AttributionControl({
      compact: true,
      customAttribution:
        'Map © Rockstar Games via <a href="https://jeanropke.github.io/GTAVIMap/" target="_blank" rel="noopener">GTAVIMap</a> · ' +
        '<a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> (CC BY 4.0)',
    }),
    "bottom-right",
  );

  let saveTimer;
  map.on("moveend", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const c = map.getCenter();
      state.view = { center: [c.lng, c.lat], zoom: map.getZoom(), frame: VIEW_FRAME };
      save();
    }, 400);
  });
  const updateLabels = () => {
    const z = map.getZoom();
    $("map").classList.toggle("labels-on", z >= 9.4 && z < 11.6);
  };
  map.on("zoom", updateLabels);
  map.once("load", updateLabels);
  map.on("click", onMapClick);
  for (const layer of ["pins", "dots"]) {
    map.on("mousemove", layer, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
  }
  return new Promise((resolve) => map.once("load", resolve));
}

async function addIcons() {
  const add = (name, cat, options) => blipImage(cat, options).then(({ data, pixelRatio }) => map.addImage(name, data, { pixelRatio }));
  await Promise.all([
    ...CATEGORIES.flatMap((cat) => [add(`c-${cat.key}`, cat), add(`c-${cat.key}-f`, cat, { found: true })]),
    ...CATEGORIES.filter((cat) => SUB_ICONS.has(cat.key)).flatMap((cat) =>
      (subsByCat.get(cat.key) ?? []).flatMap((sub) => [
        add(`s-${cat.key}-${subSlug(sub)}`, cat, { sub }),
        add(`s-${cat.key}-${subSlug(sub)}-f`, cat, { sub, found: true }),
      ]),
    ),
  ]);
}

function addDistrictLabels(districts) {
  for (const d of districts) {
    const el = document.createElement("div");
    const label = document.createElement("span");
    label.className = "district-label";
    label.dataset.place = d.name;
    label.textContent = localizedPlace(d.name);
    el.append(label);
    new maplibregl.Marker({ element: el }).setLngLat(toLngLat(d.x, d.y)).addTo(map);
  }
}

function onMapClick(e) {
  const { x, y } = e.point;
  const r = 14;
  const features = map.queryRenderedFeatures(
    [
      [x - r, y - r],
      [x + r, y + r],
    ],
    { layers: ["pins", "dots"] },
  );
  if (!features.length) return closeDetails();
  const nearest = features
    .map((f) => {
      const p = map.project(f.geometry.coordinates);
      return { id: f.properties.id, d: (p.x - x) ** 2 + (p.y - y) ** 2 };
    })
    .sort((a, b) => a.d - b.d)[0];
  nextChain.clear();
  openDetails(nearest.id);
}

// Lowest edge of the search bar and status chip: map content placed below it stays uncovered.
function mapTopEdge() {
  const chip = $("status-chip");
  return Math.max($("search-form").getBoundingClientRect().bottom, chip.hidden ? 0 : chip.getBoundingClientRect().bottom);
}

function overviewPadding() {
  const top = $("search-form").getBoundingClientRect().bottom + 12;
  const dock = $("btn-filters").closest(".dock").getBoundingClientRect();
  if (sideLayout()) return { top, bottom: 16, left: dock.right + 12, right: detailsLeftInset() + 16 };
  return { top, bottom: innerHeight - dock.top + 12, left: 16, right: 16 };
}

// Horizontal offset from the screen centre to the middle of the map left free by the rail and the details panel.
function sideCentreX() {
  const { left } = overviewPadding();
  const right = innerWidth - DETAILS_SIDE_WIDTH;
  return (left + right) / 2 - innerWidth / 2;
}

// Width the details panel covers on the right in the side layout, 0 when it is closed.
function detailsLeftInset() {
  return sideLayout() && !$("details").hidden ? innerWidth - $("details").getBoundingClientRect().left : 0;
}

function fitTo(items) {
  cancelPendingOpen();
  if (!items.length) return;
  const bounds = new maplibregl.LngLatBounds();
  for (const l of items) bounds.extend(l.lngLat);
  const { bottom, left, right } = overviewPadding();
  const side = sideLayout();
  map.fitBounds(bounds, {
    padding: { top: mapTopEdge() + 24, bottom: bottom + 16, left: side ? left + 24 : 40, right: side ? right + 24 : 40 },
    maxZoom: 12.1,
    duration: 700,
  });
}

function setStyle(style) {
  state.style = style;
  save();
  const base = map.getSource("base");
  if (base.tiles?.[0] !== tileUrl(style)) base.setTiles([tileUrl(style)]);
  map.setPaintProperty("bg", "background-color", BACKGROUND[style]);
  document.documentElement.dataset.style = style;
  updateStyleButton();
}

const THEME_COLOR = { current: "#070a14", bay: "#04121a", field: "#0b0c0d", atlas: "#070a14" };

function setTheme(theme) {
  state.theme = THEMES.includes(theme) ? theme : "current";
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name="theme-color"]').content = THEME_COLOR[state.theme];
  for (const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === state.theme;
}

function updateStyleButton() {
  const day = state.style === "day";
  const btn = $("btn-style");
  btn.setAttribute("aria-pressed", String(day));
  btn.querySelector("[data-icon]").innerHTML = uiIcon(day ? "sun" : "moon");
  btn.querySelector(".dock-label").textContent = t(day ? "dock.day" : "dock.night");
}

/* Details sheet */

// pan: false leaves the camera to the caller, which moves it to the location itself.
function openDetails(id, { pan = true } = {}) {
  const loc = byId.get(id);
  // A sheet or viewer is modal: the details panel would open hidden behind it.
  if (!loc || document.querySelector("dialog[open]:not(.closing)")) return;
  loadTranslationsIfNeeded();
  selectedId = id;
  const panel = $("details");
  fillDetails(loc);

  panel.classList.remove("closing");
  panel.hidden = false;
  panel.querySelector(".details-scroll").scrollTop = 0;
  document.body.classList.add("details-open");
  if (document.activeElement !== $("search")) $("details-title").focus({ preventScroll: true });
  map.getSource("selected").setData({ type: "Feature", geometry: { type: "Point", coordinates: loc.lngLat }, properties: {} });
  showHalo(map, loc.lngLat);
  if (!reducedMotion()) replay($("details-shot").querySelector(".shot-strip"), "settle");

  if (!pan) return;
  requestAnimationFrame(() => {
    const p = map.project(loc.lngLat);
    if (sideLayout()) {
      const { left } = overviewPadding();
      const right = innerWidth - panel.offsetWidth - 16;
      if (p.x > right - 30 || p.x < left + 20) map.panBy([p.x - (left + right) / 2, 0], { duration: 400 });
      return;
    }
    // The sheet is still sliding in, so take its resting position rather than its current one.
    const sheetTop = innerHeight - panel.offsetHeight;
    const top = $("search-form").getBoundingClientRect().bottom;
    if (p.y > sheetTop - 30 || p.y < top + 20) {
      map.panBy([0, p.y - (top + sheetTop) / 2], { duration: 400 });
    }
  });
}

// Screenshots scroll sideways when there are several; an image that fails to load drops out of the strip.
function fillGallery(loc) {
  const shot = $("details-shot");
  const urls = [...(loc.screenshot ? [SOURCE + loc.screenshot] : []), ...loc.mgImages.map((id) => `media/mapgenie/${id}.webp`)];
  const strip = document.createElement("div");
  strip.className = "shot-strip";
  const counter = document.createElement("span");
  counter.className = "shot-count";
  const update = () => {
    const total = strip.children.length;
    shot.hidden = !total;
    counter.hidden = total < 2;
    const index = Math.min(total - 1, Math.round(strip.scrollLeft / (strip.clientWidth || 1)));
    counter.textContent = `${index + 1} / ${total}`;
  };
  for (const url of urls) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", t("details.openShot"));
    button.addEventListener("click", () => openViewer(url, loc.name));
    const img = document.createElement("img");
    // CORS mode gives the service worker a readable response it can keep for offline use.
    if (url.startsWith(SOURCE)) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.loading = strip.children.length ? "lazy" : "eager";
    img.alt = t("details.shotAlt", { name: loc.name });
    img.addEventListener(
      "error",
      () => {
        button.remove();
        update();
      },
      { once: true },
    );
    // The first picture comes up out of a faint grey print once it has loaded.
    if (!strip.children.length && !reducedMotion()) img.addEventListener("load", () => img.classList.add("develop"), { once: true });
    img.src = url;
    button.append(img);
    strip.append(button);
  }
  strip.addEventListener("scroll", update, { passive: true });
  shot.replaceChildren(strip, counter);
  update();
}

function fillDetails(loc) {
  const cat = catByKey.get(loc.cat);
  fillGallery(loc);

  const sub = iconSub(loc.cat, loc.sub);
  $("details-cat").innerHTML = `${badgeIcon(cat, { sub }, 'style="inline-size:26px;block-size:26px"')}${escapeHtml(sub ? `${localized(cat.name)} · ${localizedSub(sub)}` : localized(cat.name))}`;
  const shown = displayName(loc);
  $("details-title").textContent = shown;
  $("details-orig").textContent = loc.name;
  $("details-orig").hidden = shown === loc.name;
  const place = [...new Set([loc.area, loc.district].filter(Boolean))].map(localizedPlace).join(" · ");
  // "WAiNK landmark · Landmark" says the same twice; the subcategory is added only when the type doesn't name it.
  const subNamed = loc.sub && loc.type?.toLowerCase().includes(loc.sub.toLowerCase());
  const type = loc.sub && !subNamed ? [localizedType(loc.type), localizedSub(loc.sub)].filter(Boolean).join(" · ") : localizedType(loc.type);
  $("details-meta").textContent = [type !== loc.name ? type : "", place].filter(Boolean).join(" — ");
  const note = $("details-note");
  note.hidden = loc.cat !== UNCONFIRMED;
  if (!note.hidden) note.textContent = t("details.unconfirmed", { name: categoryName(loc.unconfirmedFrom) });
  fillDescription(loc);
  updateFoundButton();
}

// In Russian the translated descriptions are shown where there are any, with a toggle back to the English originals.
function fillDescription(loc) {
  const ru = getLang() === "ru";
  const pick = (text) => {
    const translated = ru && !showOriginal ? translate(text) : "";
    return { text: translated || text, lang: translated ? getLang() : "en" };
  };
  const original = loc.description.trim();
  const main = pick(original);
  const desc = $("details-desc");
  desc.textContent = main.text || t("details.noDesc");
  desc.lang = original ? main.lang : getLang();
  desc.classList.toggle("empty", !original);
  desc.hidden = !original && loc.mgDescriptions.length > 0;

  const extra = $("details-mg");
  extra.hidden = !loc.mgDescriptions.length;
  extra.innerHTML = loc.mgDescriptions.length
    ? `<p class="mg-source">${escapeHtml(t("details.mgSource"))}</p>` +
      loc.mgDescriptions.map((text) => pick(text)).map((p) => `<div lang="${p.lang}">${renderMarkdown(p.text)}</div>`).join("")
    : "";

  const toggle = $("details-desc-toggle");
  toggle.hidden = !ru || ![original, ...loc.mgDescriptions].some((text) => text && translate(text));
  toggle.textContent = t(showOriginal ? "details.translation" : "details.original");
}

function closeDetails() {
  cancelPendingOpen();
  nextChain.clear();
  if (!selectedId) return;
  selectedId = null;
  $("details").classList.remove("closing");
  $("details").hidden = true;
  document.body.classList.remove("details-open");
  map.getSource("selected").setData({ type: "FeatureCollection", features: [] });
  hideHalo();
}

function updateFoundButton() {
  const btn = $("details-found");
  const found = state.found.has(selectedId);
  btn.classList.toggle("done", found);
  btn.innerHTML = found ? `${uiIcon("check", 2.6)} ${escapeHtml(t("details.found"))}` : escapeHtml(t("details.markFound"));
  btn.querySelector("svg")?.setAttribute("width", "20");
}

function toggleFound(id) {
  const wasFound = state.found.has(id);
  if (wasFound) state.found.delete(id);
  else state.found.add(id);
  save();
  recordMark(id, !wasFound);
  render();
  if (selectedId === id) {
    updateFoundButton();
    if (!wasFound) replay($("details-found"), "just");
  }
  if (wasFound) return;
  const loc = byId.get(id);
  foundRing(map, loc.lngLat);
  // The sheet stays open so "Next…" can follow right away; only the pin leaves the map.
  const inCat = locations.filter((l) => l.cat === loc.cat);
  const found = inCat.filter((l) => state.found.has(l.id)).length;
  const name = categoryName(loc.cat);
  const progress = {
    icon: badgeIcon(catByKey.get(loc.cat), { sub: iconSub(loc.cat, loc.sub) }),
    value: `${found}/${inCat.length}`,
    from: (found - 1) / inCat.length,
    to: found / inCat.length,
  };
  toast(found === inCat.length ? t("toast.catComplete", { name }) : name, state.hideFound ? () => toggleFound(id) : null, { progress });
}

const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

// Pins already passed by "Next…" since the details were opened another way; skipped so the chain doesn't bounce back.
const nextChain = new Set();

// Visited pins count only when nothing else is left; then the chain starts over from the current pin.
function nearestUnfound(from, pool) {
  nextChain.add(from.id);
  const candidates = pool.filter((l) => l.id !== from.id && !state.found.has(l.id));
  let fresh = candidates.filter((l) => !nextChain.has(l.id));
  if (!fresh.length && candidates.length) {
    nextChain.clear();
    nextChain.add(from.id);
    fresh = candidates;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const l of fresh) {
    const d = distance2(from, l);
    if (d < bestDistance) {
      best = l;
      bestDistance = d;
    }
  }
  return best;
}

// When the search or category view has nothing left, it ends and the pins left by the filters are used.
function nextNearby() {
  const from = byId.get(selectedId);
  if (!from) return;
  let next = nearestUnfound(from, visibleLocations());
  let ended = "";
  if (!next && focus) {
    next = nearestUnfound(from, shownByFilters(locations));
    if (next) {
      ended = t(searchFocus() ? "toast.searchReset" : "toast.focusReset");
      setFocus(null);
    }
  }
  if (!next) return toast(t("toast.noneNear"));
  goToLocation(next);
  if (ended) toast(ended);
}

// Ignores filters and search: whatever hides the next pin is turned off, and a toast says what changed.
function nextInCategory() {
  const from = byId.get(selectedId);
  if (!from) return;
  const next = nearestUnfound(from, locations.filter((l) => l.cat === from.cat));
  if (!next) return toast(state.found.has(from.id) ? t("toast.noneInCat", { name: categoryName(from.cat) }) : t("toast.lastOne"));
  const changes = revealLocation(next);
  goToLocation(next);
  if (changes.length) toast(changes.join(" · "));
}

// Ends a search or category view that leaves the location out and turns its category on; returns what changed.
function revealLocation(loc) {
  const changes = [];
  if (visibleLocations().includes(loc)) return changes;
  if (searchFocus() && !focus.items.includes(loc)) changes.push(t("toast.searchReset"));
  if (focus?.kind === "progress" && focus.cat !== loc.cat) changes.push(t("toast.focusReset"));
  if (changes.length) {
    focus = null;
    resetSearchInput();
  }
  if (focus?.kind !== "progress" && unhide(loc)) {
    save();
    changes.push(t("toast.catShown", { name: categoryName(loc.cat) }));
  }
  render();
  return changes;
}

// Flies to a location, placing it between the top bar and the details sheet; never zooms out below icon level.
function goToLocation(loc) {
  cancelPendingOpen();
  map.stop();
  openDetails(loc.id, { pan: false });
  let offset;
  if (sideLayout()) {
    offset = [sideCentreX(), (mapTopEdge() + innerHeight) / 2 - innerHeight / 2];
  } else {
    const sheetTop = innerHeight - $("details").offsetHeight;
    offset = [0, (mapTopEdge() + sheetTop) / 2 - innerHeight / 2];
  }
  map.flyTo({ center: loc.lngLat, zoom: Math.max(map.getZoom(), ICON_ZOOM), offset, duration: 700 });
}

function openViewer(url, name) {
  const img = $("viewer-img");
  img.src = url;
  img.alt = t("details.shotAlt", { name });
  setViewerZoom(false);
  $("viewer").showModal();
  $("viewer").focus();
}

function setViewerZoom(zoomed) {
  $("viewer").classList.toggle("zoomed", zoomed);
  $("viewer-zoom").setAttribute("aria-label", t(zoomed ? "viewer.zoomOut" : "viewer.zoomIn"));
}

// Tap toggles between fit-to-screen and a wide view that pans, keeping the tapped point under the finger.
function toggleViewerZoom(e) {
  const viewer = $("viewer");
  const img = $("viewer-img");
  const pointer = e.detail > 0;
  const x = pointer ? e.clientX : innerWidth / 2;
  const y = pointer ? e.clientY : innerHeight / 2;
  const before = img.getBoundingClientRect();
  const fx = before.width ? (x - before.left) / before.width : 0.5;
  const fy = before.height ? (y - before.top) / before.height : 0.5;
  const zoomed = !viewer.classList.contains("zoomed");
  setViewerZoom(zoomed);
  if (!zoomed) return;
  const after = img.getBoundingClientRect();
  viewer.scrollLeft = after.left + viewer.scrollLeft + fx * after.width - x;
  viewer.scrollTop = after.top + viewer.scrollTop + fy * after.height - y;
}

// A category blip as inline SVG for lists and chips.
function badgeIcon(cat, options = {}, attrs = "") {
  return `<svg class="badge-icon" ${attrs} viewBox="0 0 36 36" aria-hidden="true">${blipSvg(cat, options).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

/* Filters sheet */

function buildFilters() {
  const totals = new Map();
  for (const l of locations) totals.set(l.cat, (totals.get(l.cat) ?? 0) + 1);

  const html = GROUPS.map((group) => {
    const cats = CATEGORIES.filter((c) => c.group === group.key && totals.get(c.key));
    if (!cats.length) return "";
    const rows = cats
      .map((c) => {
        const subs = subsByCat.get(c.key) ?? [];
        const name = localized(c.name);
        const expand = subs.length
          ? `<button type="button" class="sub-expand" data-expand="${c.key}" aria-expanded="false" aria-controls="subs-${c.key}" aria-label="${escapeHtml(t("filters.subsAria", { name }))}">${uiIcon("chevron-down", 2.4)}</button>`
          : "";
        const list = subs.length
          ? `<ul class="subs" id="subs-${c.key}" hidden>${subs
              .map(
                (sub) => `<li><label class="sub-row${iconSub(c.key, sub) ? " with-icon" : ""}">
                  ${iconSub(c.key, sub) ? badgeIcon(c, { sub }, 'style="inline-size:26px;block-size:26px"') : ""}
                  <span class="c-name">${escapeHtml(localizedSub(sub))}</span>
                  <span class="c-count" data-sub-count="${escapeHtml(subKey(c.key, sub))}"></span>
                  <input type="checkbox" data-sub="${escapeHtml(subKey(c.key, sub))}">
                </label></li>`,
              )
              .join("")}</ul>`
          : "";
        return `<li><label class="cat-row${subs.length ? " has-subs" : ""}">
          ${badgeIcon(c)}
          <span class="c-name">${escapeHtml(name)}</span>
          ${expand}
          <span class="c-count" data-count="${c.key}"></span>
          <input type="checkbox" data-cat="${c.key}">
        </label>${list}</li>`;
      })
      .join("");
    return `<section class="group" data-group="${group.key}">
      <div class="group-head">
        <h2>${escapeHtml(localized(group.name))}<small data-group-count="${group.key}"></small></h2>
        <button type="button" class="group-toggle" data-group-toggle="${group.key}"></button>
      </div>
      <ul class="cats">${rows}</ul>
    </section>`;
  }).join("");
  $("groups").innerHTML = html;
}

function wireFilters() {
  $("groups").addEventListener("change", (e) => {
    const key = e.target.dataset.cat;
    const sub = e.target.dataset.sub;
    if (key) {
      if (e.target.checked) showCategory(key);
      else hideCategories([key]);
    } else if (sub) {
      toggleSub(sub, e.target.checked);
    } else return;
    save();
    render();
  });
  $("groups").addEventListener("click", (e) => {
    const expand = e.target.closest("[data-expand]");
    if (expand) {
      // The button sits inside the category's label: keep the click from reaching its checkbox.
      e.preventDefault();
      const open = expand.getAttribute("aria-expanded") !== "true";
      expand.setAttribute("aria-expanded", String(open));
      $(`subs-${expand.dataset.expand}`).hidden = !open;
      return;
    }
    const groupKey = e.target.closest("[data-group-toggle]")?.dataset.groupToggle;
    if (!groupKey) return;
    const keys = groupCategoryKeys(groupKey);
    const allShown = keys.every((k) => !state.hiddenCats.has(k));
    if (allShown) hideCategories(keys);
    else for (const k of keys) showCategory(k);
    save();
    render();
  });
}

// One subcategory on or off. Ticking one in a category that is off turns the category on with just that one;
// unticking the last one turns the whole category off, so ticking the category again brings all of them back.
function toggleSub(key, on) {
  const cat = key.slice(0, key.indexOf("|"));
  const subs = subsByCat.get(cat) ?? [];
  if (on) {
    if (state.hiddenCats.delete(cat)) for (const sub of subs) state.hiddenSubs.add(subKey(cat, sub));
    state.hiddenSubs.delete(key);
    return;
  }
  state.hiddenSubs.add(key);
  if (subs.every((sub) => state.hiddenSubs.has(subKey(cat, sub)))) hideCategories([cat]);
}

// The category view ignores filters, so hiding its own category ends it.
function hideCategories(keys) {
  for (const k of keys) {
    state.hiddenCats.add(k);
    for (const sub of subsByCat.get(k) ?? []) state.hiddenSubs.delete(subKey(k, sub));
  }
  if (focus?.kind === "progress" && keys.includes(focus.cat)) focus = null;
}

function groupCategoryKeys(groupKey) {
  return [...$("groups").querySelectorAll(`[data-group="${groupKey}"] [data-cat]`)].map((i) => i.dataset.cat);
}

// Found and total locations per category key, and per "category|subcategory" key.
function categoryStats() {
  const stats = new Map();
  const add = (key, found) => {
    const s = stats.get(key) ?? { found: 0, total: 0 };
    s.total++;
    if (found) s.found++;
    stats.set(key, s);
  };
  for (const l of locations) {
    const found = state.found.has(l.id);
    add(l.cat, found);
    if (l.sub) add(subKey(l.cat, l.sub), found);
  }
  return stats;
}

// Rounded down, so 100% means the category is complete.
const percent = (found, total) => Math.floor((found / Math.max(1, total)) * 100);

function updateFilterCounts() {
  const stats = categoryStats();
  for (const input of $("groups").querySelectorAll("[data-cat]")) {
    const cat = input.dataset.cat;
    const subs = subsByCat.get(cat) ?? [];
    const hiddenSubs = subs.filter((sub) => state.hiddenSubs.has(subKey(cat, sub))).length;
    input.checked = !state.hiddenCats.has(cat);
    // Ticked but some of its subcategories off: shown as mixed.
    input.indeterminate = input.checked && hiddenSubs > 0;
  }
  for (const input of $("groups").querySelectorAll("[data-sub]")) {
    const key = input.dataset.sub;
    input.checked = !state.hiddenCats.has(key.slice(0, key.indexOf("|"))) && !state.hiddenSubs.has(key);
  }
  for (const el of $("groups").querySelectorAll("[data-sub-count]")) {
    const { found, total } = stats.get(el.dataset.subCount) ?? { found: 0, total: 0 };
    el.textContent = `${found}/${total}`;
  }
  for (const el of $("groups").querySelectorAll("[data-count]")) {
    const { found, total } = stats.get(el.dataset.count);
    el.textContent = `${found}/${total}`;
  }
  for (const group of GROUPS) {
    const keys = groupCategoryKeys(group.key);
    if (!keys.length) continue;
    const shown = keys.filter((k) => !state.hiddenCats.has(k)).length;
    $("groups").querySelector(`[data-group-count="${group.key}"]`).textContent = t("filters.groupCount", { shown, total: keys.length });
    $("groups").querySelector(`[data-group-toggle="${group.key}"]`).textContent = t(shown === keys.length ? "filters.hideGroup" : "filters.showGroup");
  }

  const { found: totalFound, total } = countedProgress();
  $("progress-text").textContent = t("filters.progress", { found: totalFound, total });
  $("progress-bar").style.inlineSize = `${(totalFound / Math.max(1, total)) * 100}%`;
  $("hide-found").checked = state.hideFound;

  const btnFound = $("btn-found");
  btnFound.setAttribute("aria-pressed", String(state.hideFound));
  btnFound.querySelector("[data-icon]").innerHTML = uiIcon(state.hideFound ? "eye-off" : "eye");
  btnFound.setAttribute("aria-label", t(state.hideFound ? "found.hiddenAria" : "found.shownAria"));

  const allCats = [...$("groups").querySelectorAll("[data-cat]")].length;
  const shownCats = allCats - [...state.hiddenCats].filter((k) => stats.has(k)).length;
  const someSubsOff = [...state.hiddenSubs].some((key) => !state.hiddenCats.has(key.slice(0, key.indexOf("|"))));
  $("filters-badge").hidden = shownCats === allCats && !someSubsOff;
  $("btn-filters").setAttribute("aria-label", shownCats === allCats ? t("filters.allAria") : t("filters.someAria", { shown: shownCats, total: allCats }));
}

/* Progress sheet */

// Locations that count towards progress: everything but the unconfirmed pins, which are outside every game count.
function countedProgress() {
  const counted = locations.filter((l) => l.cat !== UNCONFIRMED);
  return { found: counted.filter((l) => state.found.has(l.id)).length, total: counted.length };
}

function renderProgress() {
  const stats = categoryStats();
  const { found: totalFound, total } = countedProgress();
  $("stats-text").textContent = t("stats.overall", { found: totalFound, total, pct: percent(totalFound, total) });
  $("stats-bar").style.inlineSize = `${(totalFound / Math.max(1, total)) * 100}%`;

  $("stats-groups").innerHTML = GROUPS.map((group) => {
    // Unconfirmed pins are outside every game count, so the progress sheet leaves them out.
    const cats = CATEGORIES.filter((c) => c.group === group.key && stats.has(c.key) && c.key !== UNCONFIRMED);
    if (!cats.length) return "";
    const found = cats.reduce((sum, c) => sum + stats.get(c.key).found, 0);
    const total = cats.reduce((sum, c) => sum + stats.get(c.key).total, 0);
    const rows = cats
      .map((c) => {
        const s = stats.get(c.key);
        const done = s.found === s.total;
        const name = localized(c.name);
        const subs = subsByCat.get(c.key) ?? [];
        const subRows = subs
          .map((sub) => {
            const ss = stats.get(subKey(c.key, sub)) ?? { found: 0, total: 0 };
            const subDone = ss.total > 0 && ss.found === ss.total;
            const icon = iconSub(c.key, sub) ? badgeIcon(c, { sub, found: subDone }, 'style="inline-size:26px;block-size:26px"') : "";
            return `<li><button type="button" class="sub-stat${subDone ? " done" : ""}${icon ? " with-icon" : ""}" data-stat="${c.key}" data-sub="${escapeHtml(sub)}" aria-label="${escapeHtml(t("stats.rowAria", { name: `${name}: ${localizedSub(sub)}`, found: ss.found, total: ss.total, done: subDone }))}">
              ${icon}<span class="s-name">${escapeHtml(localizedSub(sub))}</span>
              <span class="s-bar"><span style="inline-size:${(ss.found / Math.max(1, ss.total)) * 100}%"></span></span>
              <span class="s-count"><b>${subDone ? uiIcon("check", 3) : ""}${ss.found}/${ss.total}</b></span>
            </button></li>`;
          })
          .join("");
        const complete = subs.filter((sub) => {
          const ss = stats.get(subKey(c.key, sub));
          return ss && ss.found === ss.total;
        }).length;
        return `<li><div class="stat-line"><button type="button" class="stat-row${done ? " done" : ""}" data-stat="${c.key}" aria-label="${escapeHtml(t("stats.rowAria", { name, found: s.found, total: s.total, done }))}">
          ${badgeIcon(c, { found: done })}
          <span class="s-main"><span class="s-name">${escapeHtml(name)}${COMPLETION[c.key] ? `<small class="s-need">${escapeHtml(t("stats.need", { text: localized(COMPLETION[c.key]) }))}</small>` : ""}${subs.length ? `<small class="s-need">${escapeHtml(t("stats.subsDone", { done: complete, total: subs.length }))}</small>` : ""}</span><span class="s-bar"><span style="inline-size:${(s.found / s.total) * 100}%"></span></span></span>
          <span class="s-count"><b>${done ? uiIcon("check", 3) : ""}${s.found}/${s.total}</b><small>${percent(s.found, s.total)}%</small></span>
        </button>${subs.length ? `<button type="button" class="sub-expand" data-expand-stats="${c.key}" aria-expanded="false" aria-controls="stat-subs-${c.key}" aria-label="${escapeHtml(t("filters.subsAria", { name }))}">${uiIcon("chevron-down", 2.4)}</button>` : ""}</div>${subs.length ? `<ul class="subs sub-stats" id="stat-subs-${c.key}" hidden>${subRows}</ul>` : ""}</li>`;
      })
      .join("");
    return `<section class="group">
      <div class="group-head"><h2>${escapeHtml(localized(group.name))}<small>${escapeHtml(t("stats.groupCount", { found, total, pct: percent(found, total) }))}</small></h2></div>
      <ul class="cats">${rows}</ul>
    </section>`;
  }).join("");
}

// Bars fill from empty and the total counts up, once each time the sheet opens.
function animateProgress() {
  if (reducedMotion()) return;
  const sheet = $("progress-sheet");
  replay(sheet, "filling");
  setTimeout(() => sheet.classList.remove("filling"), 1000);
  const { found, total } = countedProgress();
  countUp(0, found, 1000, (n) => ($("stats-text").textContent = t("stats.overall", { found: n, total, pct: percent(n, total) })));
}

// Shows only the unfound locations of one category, like a search does; a complete category just gets a toast.
function focusCategory(cat, sub) {
  closeSheet($("progress-sheet"));
  if (!locations.some((l) => l.cat === cat && (!sub || l.sub === sub) && !state.found.has(l.id))) return toast(t("toast.allFound"));
  setFocus({ kind: "progress", cat, sub });
  fitTo(visibleLocations());
}

function setAllCategories(show) {
  const keys = [...$("groups").querySelectorAll("[data-cat]")].map((input) => input.dataset.cat);
  if (show) for (const k of keys) showCategory(k);
  else hideCategories(keys);
  save();
  render();
}

function setHideFound(value) {
  state.hideFound = value;
  save();
  render();
  // The category view hides found items either way, so "shown" would be misleading there.
  toast(t(focus?.kind === "progress" ? "toast.foundInView" : value ? "toast.foundHiddenAll" : "toast.foundShownAll"));
}

/* Search */

function runSearch(text) {
  clearTimeout(searchTimer);
  searchTimer = null;
  loadTranslationsIfNeeded();
  const result = search(locations, text);
  $("search-clear").hidden = !text;
  if (!result) {
    if (searchFocus()) focus = null;
    $("search-results").hidden = true;
    render();
    return;
  }
  focus = { kind: "search", items: result.matches, query: text.trim() };
  renderResults(result);
  render();
}

// Escapes a result name and marks the first place the typed query appears in it.
function markQuery(name, query) {
  const q = (query ?? "").trim();
  const i = q.length > 1 ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return escapeHtml(name);
  return `${escapeHtml(name.slice(0, i))}<mark>${escapeHtml(name.slice(i, i + q.length))}</mark>${escapeHtml(name.slice(i + q.length))}`;
}

function renderResults(result) {
  const box = $("search-results");
  const groups = groupResults(result, getLang());
  if (!groups.length) {
    box.innerHTML = `<p class="results-empty">${escapeHtml(t("search.empty"))}</p>`;
    box.hidden = false;
    return;
  }
  const rows = [];
  if (result.matches.length > 1) {
    rows.push(`<button type="button" class="result all" data-all>
      <span class="r-icon">${uiIcon("maximize-2")}</span>
      <span class="r-name">${escapeHtml(t("search.showAll", { n: result.matches.length }))}${result.inDescriptions ? ` ${escapeHtml(t("search.inDescriptions"))}` : ""}</span>
    </button>`);
  }
  for (const [i, g] of groups.slice(0, 80).entries()) {
    const cat = catByKey.get(g.cat);
    const first = g.items[0];
    const catLabel = localized(cat.name);
    const sub = g.items.length > 1 ? `${catLabel} · ${t("search.items", { n: g.items.length })}` : [catLabel, localizedPlace(first.district)].filter(Boolean).join(" · ");
    rows.push(`<button type="button" class="result" data-group-index="${i}">
      ${badgeIcon(cat, { found: g.items.every((l) => state.found.has(l.id)), sub: g.items.every((l) => l.sub === first.sub) ? iconSub(g.cat, first.sub) : undefined })}
      <span class="r-name">${markQuery(displayName(first), focus?.query)}<span class="r-sub">${escapeHtml(sub)}</span></span>
      <span class="r-count">${g.items.length > 1 ? g.items.length : ""}</span>
    </button>`);
  }
  if (groups.length > 80) rows.push(`<p class="results-empty">${escapeHtml(t("search.more", { n: groups.length - 80 }))}</p>`);
  box.innerHTML = rows.join("");
  box.hidden = false;
  box.scrollTop = 0;
  box.onclick = (e) => {
    const btn = e.target.closest(".result");
    if (!btn) return;
    if (btn.hasAttribute("data-all")) {
      showAllMatches();
      return;
    }
    const group = groups[Number(btn.dataset.groupIndex)];
    focus = { kind: "search", items: group.items, query: group.name, picked: true };
    // An explicitly picked result is shown even if its category was filtered out.
    if (group.items.map(unhide).some(Boolean)) save();
    hideResults();
    render();
    if (group.items.length === 1) {
      // stop() fires moveend, so the previous pick's listener goes first; with reduced motion
      // flyTo jumps and fires moveend synchronously, so the new listener must already be in place.
      cancelPendingOpen();
      map.stop();
      const id = group.items[0].id;
      pendingOpen = () => {
        pendingOpen = null;
        openDetails(id);
      };
      map.once("moveend", pendingOpen);
      const offset = sideLayout() ? [sideCentreX(), 0] : [0, 0];
      map.flyTo({ center: group.items[0].lngLat, zoom: Math.max(map.getZoom(), 11.6), offset, duration: 700 });
    } else {
      fitTo(group.items);
    }
  };
}

// Re-runs a typed search after the index changes, leaving the results list as it was; a picked result keeps its items.
function refreshSearch() {
  const query = $("search").value;
  if (!searchFocus() || focus.picked || !query.trim()) return;
  const listHidden = $("search-results").hidden;
  runSearch(query);
  $("search-results").hidden = listHidden;
}

function cancelPendingOpen() {
  if (!pendingOpen) return;
  map.off("moveend", pendingOpen);
  pendingOpen = null;
}

// Search matches that are off the map only because their category is hidden; found ones stay hidden under "Hide found".
function filteredMatches() {
  return (searchFocus()?.items ?? []).filter((l) => filteredOut(l) && !(state.hideFound && state.found.has(l.id)));
}

function revealFilteredMatches() {
  const shown = filteredMatches().map(unhide).filter(Boolean).length;
  if (shown) save();
  render();
  return shown;
}

// Fits to the matches on the map; when filters hide every one of them, their categories are turned on first.
function showAllMatches() {
  if (!searchFocus()) return;
  hideResults();
  if (!visibleLocations().length) {
    const turnedOn = revealFilteredMatches();
    if (turnedOn) toast(t("toast.catsShown", { n: turnedOn }));
  }
  fitTo(visibleLocations());
}

function showFilteredMatches() {
  revealFilteredMatches();
  fitTo(visibleLocations());
}

function hideResults() {
  clearTimeout(searchTimer);
  searchTimer = null;
  $("search-results").hidden = true;
  $("search").blur();
}

function resetSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = null;
  $("search").value = "";
  $("search-clear").hidden = true;
  $("search-results").hidden = true;
}

// Search and the category view both narrow the map; anything but a search also empties the search box.
function setFocus(next) {
  focus = next;
  if (next?.kind !== "search") resetSearchInput();
  render();
}

const clearSearch = () => setFocus(null);

let chipText = "";

// The text is a live region, so it is rewritten only when it actually changes.
function updateStatusChip(visibleCount) {
  const chip = $("status-chip");
  chip.hidden = !focus;
  if (!focus) return;
  let byFilters = 0;
  let byFound = 0;
  let main;
  if (focus.kind === "progress") {
    const name = focus.sub ? `${categoryName(focus.cat)} · ${focus.sub}` : categoryName(focus.cat);
    main = visibleCount ? t("chip.left", { name, n: visibleCount }) : t("chip.allFound", { name });
  } else {
    // Found matches count as hidden by "Hide found" even in a hidden category: turning the category on wouldn't show them.
    for (const l of focus.items) {
      if (state.hideFound && state.found.has(l.id)) byFound++;
      else if (filteredOut(l)) byFilters++;
    }
    main = t("chip.onMap", { n: visibleCount });
  }
  $("chip-show").hidden = !byFilters;
  const notes = [byFilters && t("chip.hiddenFilters", { n: byFilters }), byFound && t("chip.hiddenFound", { n: byFound })].filter(Boolean).join(" ");
  const next = `${main}|${notes}`;
  if (next === chipText) return;
  chipText = next;
  $("status-text").innerHTML = `${escapeHtml(main)}${notes ? ` <span class="muted">${escapeHtml(notes)}</span>` : ""}`;
}

/* Small UI helpers */

let toastTimer;
let toastUndo = null;
// A note that follows a visible Undo toast joins it instead of replacing it, so Undo stays reachable.
// On an iPhone with a Dynamic Island the note grows out of the island as a black capsule (.island in app.css).
// progress { icon, value, from, to } turns it into an icon, the text over a bar filling from one fraction to the
// other, and the value set large.
function toast(text, undo, { progress } = {}) {
  const el = $("toast");
  clearTimeout(toastTimer);
  const hide = () => {
    if (el.classList.contains("island")) fitIslandScale(el);
    el.classList.remove("show");
    toastUndo = null;
  };
  if (!undo && toastUndo && el.classList.contains("show")) {
    el.querySelector(".toast-text").textContent += ` · ${text}`;
    toastTimer = setTimeout(hide, 5000);
    return;
  }
  toastUndo = undo ?? null;
  const island = hasIsland();
  if (island !== el.classList.contains("island")) {
    el.classList.remove("show");
    el.classList.toggle("island", island);
  }
  const undoBtn = undo ? `<button type="button" class="chip-btn">${escapeHtml(t("toast.undo"))}</button>` : "";
  el.classList.toggle("rich", Boolean(progress));
  el.classList.toggle("complete", Boolean(progress && progress.to >= 1));
  el.innerHTML = progress
    ? `<span class="toast-icon">${progress.icon}</span>
      <span class="toast-main"><span class="toast-text">${escapeHtml(text)}</span><i class="toast-bar" style="--from:${progress.from};--to:${progress.to}"></i></span>
      <b class="toast-value">${escapeHtml(progress.value)}</b>${undoBtn}`
    : `<span class="toast-text">${escapeHtml(text)}</span>${undoBtn}`;
  el.querySelector("button")?.addEventListener("click", () => {
    clearTimeout(toastTimer);
    hide();
    undo();
  });
  if (island && !el.classList.contains("show")) {
    fitIslandScale(el);
    void el.offsetWidth;
  }
  el.classList.add("show");
  toastTimer = setTimeout(hide, undo ? 5000 : progress ? 2600 : 1800);
}

// The scale that shrinks the island note to the 126 x 37 pt island it grows out of.
function fitIslandScale(el) {
  el.style.setProperty("--isx", String(126 / el.offsetWidth));
  el.style.setProperty("--isy", String(37 / el.offsetHeight));
}

// Slides a bottom sheet down from wherever it is, then runs done(); reopening removes .closing and cancels it.
function slideOut(panel, done) {
  panel.classList.remove("dragging");
  panel.style.translate = "";
  if (panel.classList.contains("closing")) return;
  panel.classList.add("closing");
  let timer;
  const finish = (e) => {
    if (e && (e.target !== panel || e.propertyName !== "translate")) return;
    clearTimeout(timer);
    panel.removeEventListener("transitionend", finish);
    if (!panel.classList.contains("closing")) return;
    panel.classList.remove("closing");
    done();
  };
  panel.addEventListener("transitionend", finish);
  timer = setTimeout(finish, 450);
}

// Safari has no transition for leaving the top layer, so the sheet slides out while still open and closes after.
function closeSheet(dialog) {
  if (dialog.open) slideOut(dialog, () => dialog.close());
}

function openSheet(dialog) {
  dialog.classList.remove("closing", "dragging");
  dialog.style.translate = "";
  if (!dialog.open) dialog.showModal();
}

// Swipe the grabber down to close a bottom sheet.
function enableDragToClose(panel, handle, close) {
  let startY = null;
  handle.addEventListener("pointerdown", (e) => {
    startY = e.clientY;
    handle.setPointerCapture(e.pointerId);
    panel.classList.add("dragging");
  });
  handle.addEventListener("pointermove", (e) => {
    if (startY === null) return;
    panel.style.translate = `0 ${Math.max(0, e.clientY - startY)}px`;
  });
  const end = (e) => {
    if (startY === null) return;
    const dy = e.clientY - startY;
    startY = null;
    panel.classList.remove("dragging");
    panel.style.translate = "";
    if (dy > 70) close();
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  // Closing the sheet mid-drag drops the capture without a pointerup.
  handle.addEventListener("lostpointercapture", end);
}

function closeDialog(dialog) {
  if (dialog.classList.contains("sheet")) closeSheet(dialog);
  else dialog.close();
}

function polyfillDialogs() {
  // Native close requests (Escape, light dismiss, command buttons) become the animated close where they can be cancelled.
  for (const sheet of document.querySelectorAll("dialog.sheet")) {
    sheet.addEventListener("cancel", (e) => {
      if (!e.cancelable) return;
      e.preventDefault();
      closeSheet(sheet);
    });
    sheet.addEventListener("command", (e) => {
      if (e.command !== "close") return;
      e.preventDefault();
      closeSheet(sheet);
    });
  }
  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    for (const btn of document.querySelectorAll('button[command="close"][commandfor]')) {
      btn.addEventListener("click", () => closeDialog($(btn.getAttribute("commandfor"))));
    }
  }
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    // Test the pointer position: the dialog is also the event target for its own padding.
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => (pressedOutside = outside(e, dialog)));
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e, dialog)) closeDialog(dialog);
      });
    }
  }
}

function trackVisualViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    document.documentElement.style.setProperty("--vvh", `${vv.height}px`);
    // iOS 26.0 can leave the page shifted after the keyboard closes; snap back once the viewport is full height.
    if (innerHeight - vv.height < 100) scrollTo(0, 0);
  };
  vv.addEventListener("resize", update);
  vv.addEventListener("scroll", update);
  $("search").addEventListener("blur", () => {
    update();
    setTimeout(update, 400);
  });
  update();
}

/* Progress link */

async function copyProgressLink() {
  if (!state.found.size) return toast(t("progress.none"));
  const link = progressLink(state.found);
  try {
    // A promised ClipboardItem keeps Safari's user-gesture permission across the async encoding.
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": link.then((url) => new Blob([url], { type: "text/plain" })) })]);
    } else {
      await navigator.clipboard.writeText(await link);
    }
    toast(t("progress.copied"));
  } catch {
    prompt(t("progress.copyManual"), await link);
  }
}

async function pasteProgressLink() {
  const text = prompt(t("progress.pastePrompt"));
  if (!text) return;
  const ids = await parseProgress(text);
  if (ids) mergeProgress(ids, false);
  else toast(t("progress.invalid"));
}

async function importProgressFromHash() {
  const hash = location.hash;
  if (!/[#&]found=/.test(hash)) return;
  // Cleared before parsing, so a link that crashes the page isn't parsed again on the next launch.
  history.replaceState(null, "", location.pathname + location.search);
  const ids = await parseProgress(hash);
  if (ids) mergeProgress(ids, true);
  else toast(t("progress.invalid"));
}

// Only ids of loaded locations are taken, so a stale or crafted link can't add phantom progress.
function mergeProgress(ids, ask) {
  const fresh = [...new Set(ids.map((id) => aliases.get(id) ?? id))].filter((id) => byId.has(id) && !state.found.has(id));
  if (!fresh.length) return toast(t("progress.nothingNew"));
  if (ask && !confirm(t("progress.confirm", { n: fresh.length }))) return;
  for (const id of fresh) {
    state.found.add(id);
    recordMark(id, true);
  }
  save();
  render();
  toast(t("progress.imported", { n: fresh.length }));
}

/* Shared progress */

// Marks changed on the other phone; a single new find there gets a toast with its name.
function applyRemoteMarks(changes, { snapshot }) {
  let applied = 0;
  let lastFound = null;
  for (const [remoteId, found] of changes) {
    const id = aliases.get(remoteId) ?? remoteId;
    if (!byId.has(id) || state.found.has(id) === found) continue;
    if (found) {
      state.found.add(id);
      lastFound = id;
    } else state.found.delete(id);
    applied++;
  }
  if (!applied) return;
  save();
  render();
  if (selectedId) updateFoundButton();
  if (!snapshot && applied === 1 && lastFound) toast(t("sync.partnerFound", { name: displayName(byId.get(lastFound)) }));
  else if (snapshot) toast(t("sync.merged", { n: applied }));
}

function renderSyncStatus({ state: s, devices }) {
  const on = s !== "off";
  const section = $("sync-text").closest(".together");
  section.classList.toggle("on", on);
  section.classList.toggle("online", s === "online");
  $("sync-off-tools").hidden = on;
  $("sync-on-tools").hidden = !on;
  $("sync-text").textContent =
    s === "off" ? t("sync.off") : s === "connecting" ? t("sync.connecting") : s === "offline" ? t("sync.offline") : devices > 1 ? t("sync.together", { n: devices }) : t("sync.alone");
}

async function shareInvite() {
  const url = inviteLink();
  if (!url) return;
  if (navigator.share) {
    try {
      await navigator.share({ title: "Leonida Map", text: t("sync.inviteText"), url });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(t("sync.inviteCopied"));
  } catch {
    prompt(t("progress.copyManual"), url);
  }
}

function startRoom() {
  joinRoom(null, state.found);
  toast(t("sync.created"));
  shareInvite();
}

function enterRoom(code) {
  if (inRoom() && inviteLink()?.endsWith(code)) return toast(t("sync.joined"));
  if (!confirm(inRoom() ? t("sync.switchConfirm") : t("sync.joinConfirm"))) return;
  joinRoom(code, state.found);
  toast(t("sync.joined"));
}

function joinByLink() {
  const text = prompt(t("sync.joinPrompt"));
  if (!text) return;
  const code = roomFromText(text);
  if (code) enterRoom(code);
  else toast(t("sync.invalid"));
}

function leaveSharedProgress() {
  if (confirm(t("sync.leaveConfirm"))) {
    leaveRoom();
    toast(t("sync.left"));
  }
}

function importRoomFromHash() {
  const code = roomFromText(location.hash);
  if (!code) return;
  history.replaceState(null, "", location.pathname + location.search);
  enterRoom(code);
}

function setupInstallHint() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (standalone || !ios || state.installHintDismissed) return;
  $("install-hint").hidden = false;
  $("install-hint-close").addEventListener("click", () => {
    $("install-hint").hidden = true;
    state.installHintDismissed = true;
    save();
  });
}

function wireUi() {
  $("btn-filters").addEventListener("click", () => {
    closeDetails();
    openSheet($("filters"));
  });
  $("btn-progress").addEventListener("click", () => {
    closeDetails();
    renderProgress();
    openSheet($("progress-sheet"));
    animateProgress();
  });
  $("stats-groups").addEventListener("click", (e) => {
    const expand = e.target.closest("[data-expand-stats]");
    if (expand) {
      const open = expand.getAttribute("aria-expanded") !== "true";
      expand.setAttribute("aria-expanded", String(open));
      $(`stat-subs-${expand.dataset.expandStats}`).hidden = !open;
      return;
    }
    const row = e.target.closest("[data-stat]");
    if (row) focusCategory(row.dataset.stat, row.dataset.sub);
  });
  $("btn-found").addEventListener("click", () => setHideFound(!state.hideFound));
  $("hide-found").addEventListener("change", (e) => setHideFound(e.target.checked));
  $("btn-style").addEventListener("click", (e) => irisSwitch(map, e.currentTarget, () => setStyle(state.style === "night" ? "day" : "night")));
  // A pressed dock button's icon answers with a short pop once the click has changed it.
  $("btn-filters").closest(".dock").addEventListener("click", (e) => {
    const icon = e.target.closest(".dock-btn")?.querySelector("[data-icon]");
    if (icon && !reducedMotion()) setTimeout(() => replay(icon, "pop"));
  });
  for (const radio of document.querySelectorAll('input[name="theme"]')) {
    radio.addEventListener("change", () => {
      setTheme(radio.value);
      save();
    });
  }
  $("btn-reset").addEventListener("click", () => map.fitBounds(ISLAND_BOUNDS, { padding: overviewPadding(), duration: 700 }));
  $("show-all").addEventListener("click", () => setAllCategories(true));
  $("hide-all").addEventListener("click", () => setAllCategories(false));
  $("progress-copy").addEventListener("click", copyProgressLink);
  $("progress-paste").addEventListener("click", pasteProgressLink);
  $("sync-start").addEventListener("click", startRoom);
  $("sync-join").addEventListener("click", joinByLink);
  $("sync-invite").addEventListener("click", shareInvite);
  $("sync-leave").addEventListener("click", leaveSharedProgress);
  $("chip-reset").addEventListener("click", clearSearch);
  $("chip-show").addEventListener("click", showFilteredMatches);
  $("viewer-zoom").addEventListener("click", toggleViewerZoom);

  $("details-close").addEventListener("click", closeDetails);
  $("details-found").addEventListener("click", () => selectedId && toggleFound(selectedId));
  $("details-next-near").addEventListener("click", nextNearby);
  $("details-next-cat").addEventListener("click", nextInCategory);
  $("details-desc-toggle").addEventListener("click", () => {
    showOriginal = !showOriginal;
    const loc = byId.get(selectedId);
    if (loc) fillDescription(loc);
  });
  $("details-hide-cat").addEventListener("click", () => {
    const cat = byId.get(selectedId)?.cat;
    if (!cat) return;
    const previousFocus = focus;
    hideCategories([cat]);
    const endedFocus = focus !== previousFocus ? previousFocus : null;
    save();
    closeDetails();
    render();
    toast(t("toast.catHidden", { name: categoryName(cat) }), () => {
      state.hiddenCats.delete(cat);
      if (endedFocus && !focus) focus = endedFocus;
      save();
      render();
    });
  });
  wireFilters();
  for (const radio of document.querySelectorAll('input[name="lang"]')) {
    radio.addEventListener("change", () => setLanguage(radio.value));
  }
  enableDragToClose($("details"), $("details").querySelector(".grabber"), () => slideOut($("details"), closeDetails));
  for (const sheet of document.querySelectorAll("dialog.sheet")) {
    enableDragToClose(sheet, sheet.querySelector(".grabber"), () => closeSheet(sheet));
  }

  const input = $("search");
  input.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(input.value), 120);
  });
  input.addEventListener("focus", () => {
    cancelPendingOpen();
    document.body.classList.add("searching");
    closeDetails();
    if (input.value.trim()) runSearch(input.value);
  });
  $("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    runSearch(input.value);
    showAllMatches();
  });
  $("search-clear").addEventListener("click", () => {
    clearSearch();
    input.focus();
  });
  input.addEventListener("blur", () => document.body.classList.remove("searching"));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideResults();
  });
  // Blurring closes the iOS keyboard and brings the dock back.
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".topbar")) return;
    // A query typed just before the tap still reaches the map, but its results list stays closed.
    if (searchTimer) runSearch(input.value);
    $("search-results").hidden = true;
    if (document.activeElement === input) input.blur();
  });
}

function setLanguage(lang) {
  state.lang = setLang(lang);
  save();
  applyLanguage();
  loadTranslationsIfNeeded();
}

// Redraws all language-dependent text; parts built from location data wait until the map is ready.
function applyLanguage() {
  applyStatic();
  for (const radio of document.querySelectorAll('input[name="lang"]')) radio.checked = radio.value === state.lang;
  updateStyleButton();
  renderSyncStatus(syncStatus());
  for (const label of document.querySelectorAll(".district-label[data-place]")) label.textContent = localizedPlace(label.dataset.place);
  if (!map?.getSource("pins")) return;
  buildFilters();
  render();
  if (dataInfo) $("data-info").textContent = t("data.info", dataInfo);
  const loc = byId.get(selectedId);
  if (loc) fillDetails(loc);
  const query = $("search").value;
  if (!$("search-results").hidden && query.trim()) {
    const result = search(locations, query);
    if (result) renderResults(result);
  }
}

async function start() {
  setTheme(state.theme);
  mountLoadingGround($("loading"), state.theme);
  state.lang = setLang(state.lang);
  applyLanguage();
  fillIcons();
  polyfillDialogs();
  trackVisualViewport();
  document.documentElement.dataset.style = state.style;
  wireUi();
  try {
    const [{ live, districts }] = await Promise.all([loadData(), createMap()]);
    await addIcons();
    addDistrictLabels(districts);
    buildFilters();
    setStyle(state.style);
    render();
    dataInfo = { n: locations.length, live };
    $("data-info").textContent = t("data.info", dataInfo);
    $("loading").classList.add("done");
    endLoadingGround($("map"));
    setupInstallHint();
    requestPersistence();
    loadTranslationsIfNeeded();
    startSync({ onRemote: applyRemoteMarks, onStatus: renderSyncStatus });
    await importProgressFromHash();
    importRoomFromHash();
    addEventListener("hashchange", () => {
      importProgressFromHash();
      importRoomFromHash();
    });
  } catch (err) {
    console.error(err);
    $("loading").classList.add("error");
    const el = $("loading-text");
    el.dataset.i18n = "loading.error";
    el.textContent = t("loading.error");
  }
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker:", err));
}

start();
