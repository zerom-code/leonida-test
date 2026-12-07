// The data and tiles use a 1024-unit square map (y grows down). MapLibre needs Web Mercator, so the square is placed
// inside a larger world WORLD units wide at OFFSET, which lets the map zoom out past the square's edges.
// OFFSET is a multiple of 1024 so the coarse tile levels (-1, -2) line up with the tile grid.
const WORLD = 8192;
const OFFSET = 3072;
export const MAP_SIZE = 1024;

export function toLngLat(x, y) {
  const mx = (x + OFFSET) / WORLD;
  const my = (y + OFFSET) / WORLD;
  return [mx * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180) / Math.PI];
}

// The tiles cover only this part of the square; MapLibre skips requests outside it.
const TILES = { x0: 96, y0: 96, x1: 928, y1: 928 };
export const TILE_BOUNDS = [...toLngLat(TILES.x0, TILES.y1), ...toLngLat(TILES.x1, TILES.y0)];

// Leonida itself takes up only the middle of the square.
const ISLAND = { x0: 200, y0: 205, x1: 600, y1: 775 };
export const ISLAND_BOUNDS = [toLngLat(ISLAND.x0, ISLAND.y1), toLngLat(ISLAND.x1, ISLAND.y0)];
const PAN_MARGIN = 260;
export const PAN_BOUNDS = [toLngLat(ISLAND.x0 - PAN_MARGIN, ISLAND.y1 + PAN_MARGIN), toLngLat(ISLAND.x1 + PAN_MARGIN, ISLAND.y0 - PAN_MARGIN)];

// The in-game map from gtadb.org (tools/sync-tiles.mjs): 256 px tiles, level f has 4 * 2^f tiles across the square,
// so a MapLibre tile at zoom z is level f = z - 5, numbered from the square's corner rather than the world's.
// Levels -2 and -1 are built from level 0 for the zoomed-out view.
export function tileKey(z, x, y) {
  const f = z - 5;
  const shift = (OFFSET / 1024) * 4 * 2 ** f;
  return { f, key: `${y - shift},${x - shift}` };
}

export const tilePath = (f, key) => `tiles/day/${f}/${f},${key}.jpg`;

export const TILE_MIN_ZOOM = 3;
export const TILE_MAX_ZOOM = 11;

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
