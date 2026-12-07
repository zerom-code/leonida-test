// The data uses a 1024-unit square map (y grows down), 1 unit = 32 game metres, game (0, 0) at its centre.
// MapLibre needs Web Mercator: the frame is GTAVIMap's, whose whole map is the zoom 8 tile (127, 127),
// 24 576 m across with its top-left corner at game (-15 872, 13 312), that is units (16, 96).
const WORLD = 768 * 256;
const OFFSET_X = 127 * 768 - 16;
const OFFSET_Y = 127 * 768 - 96;
export const MAP_SIZE = 1024;

export function toLngLat(x, y) {
  const mx = (x + OFFSET_X) / WORLD;
  const my = (y + OFFSET_Y) / WORLD;
  return [mx * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180) / Math.PI];
}

// The tiles cover only this part of the square; MapLibre skips requests outside it.
const TILES = { x0: 16, y0: 96, x1: 784, y1: 864 };
export const TILE_BOUNDS = [...toLngLat(TILES.x0, TILES.y1), ...toLngLat(TILES.x1, TILES.y0)];

// Leonida itself takes up only the middle of the square.
const ISLAND = { x0: 200, y0: 205, x1: 600, y1: 775 };
export const ISLAND_BOUNDS = [toLngLat(ISLAND.x0, ISLAND.y1), toLngLat(ISLAND.x1, ISLAND.y0)];
const PAN_MARGIN = 260;
export const PAN_BOUNDS = [toLngLat(ISLAND.x0 - PAN_MARGIN, ISLAND.y1 + PAN_MARGIN), toLngLat(ISLAND.x1 + PAN_MARGIN, ISLAND.y0 - PAN_MARGIN)];

// Saved map views carry this tag; views saved in an older frame point elsewhere and are dropped.
export const VIEW_FRAME = "gtavimap";

// GTAVIMap's in-game map, day and night, as PMTiles archives of 256 px WebP tiles, zoom 8 to 17 (about 5 px/m).
const ARCHIVES = "https://map-tiles.b-cdn.net/assets/gtavi/";
export const TILE_ARCHIVES = { day: `${ARCHIVES}day.pmtiles`, night: `${ARCHIVES}night_v2.pmtiles` };
export const TILE_MIN_ZOOM = 8;
export const TILE_MAX_ZOOM = 17;

// Keeps only well-formed rings of [x, y] points and adds a bounding box for quick rejection.
export function prepareArea(rings) {
  const clean = rings
    .filter(Array.isArray)
    .map((ring) => ring.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])))
    .filter((ring) => ring.length >= 3);
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const ring of clean) {
    for (const p of ring) {
      if (p[0] < box.x0) box.x0 = p[0];
      if (p[0] > box.x1) box.x1 = p[0];
      if (p[1] < box.y0) box.y0 = p[1];
      if (p[1] > box.y1) box.y1 = p[1];
    }
  }
  return { rings: clean, box };
}

export function pointInArea(x, y, { rings, box }) {
  if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) return false;
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
