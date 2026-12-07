// Reads tiles from a remote PMTiles v3 archive (GTAVIMap's day and night maps) with HTTP range requests.
// The whole directory (header, root and leaf directories, about 200 KB) is fetched once and kept in the Cache API,
// together with every tile viewed, so the map keeps working offline.

const CACHE = "tiles-gtavimap";
const TILE_LIMIT = 40000;
const HEADER_SIZE = 127;

const archives = new Map();
let puts = 0;

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function readVarint(buf, pos) {
  let value = 0;
  let shift = 1;
  for (;;) {
    const byte = buf[pos.i++];
    value += (byte & 0x7f) * shift;
    if (byte < 0x80) return value;
    shift *= 128;
  }
}

function parseDirectory(buf) {
  const pos = { i: 0 };
  const entries = Array.from({ length: readVarint(buf, pos) }, () => ({}));
  let id = 0;
  for (const e of entries) e.id = id += readVarint(buf, pos);
  for (const e of entries) e.run = readVarint(buf, pos);
  for (const e of entries) e.len = readVarint(buf, pos);
  entries.forEach((e, k) => {
    const v = readVarint(buf, pos);
    e.off = v === 0 && k > 0 ? entries[k - 1].off + entries[k - 1].len : v - 1;
  });
  return entries;
}

// Position of a tile on the archive's Hilbert curve, counted across all zoom levels.
function tileId(z, x, y) {
  let id = (4 ** z - 1) / 3;
  const n = 2 ** z;
  for (let s = n / 2; s >= 1; s /= 2) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    id += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      [x, y] = [y, x];
    }
  }
  return id;
}

function parseHeader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, HEADER_SIZE);
  const u64 = (o) => Number(view.getBigUint64(o, true));
  if (new TextDecoder().decode(bytes.subarray(0, 7)) !== "PMTiles" || bytes[7] !== 3) throw new Error("not a PMTiles v3 archive");
  return { rootOff: u64(8), rootLen: u64(16), leafOff: u64(40), dataOff: u64(56), gzip: bytes[97] === 2, minZoom: bytes[100], maxZoom: bytes[101] };
}

const sameHeader = (a, b) => a.length >= HEADER_SIZE && b.length >= HEADER_SIZE && a.subarray(0, HEADER_SIZE).every((v, i) => v === b[i]);

async function range(url, start, end, init) {
  const res = await fetch(url, { ...init, headers: { Range: `bytes=${start}-${end}` } });
  if (res.status !== 206 && res.status !== 200) throw new Error(`HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return res.status === 200 ? bytes.subarray(start, end + 1) : bytes;
}

// The directory from the cache when there is one, checked against the server in the background:
// a rebuilt archive moves every tile, so its cached tiles are dropped along with the old directory.
async function openArchive(url) {
  const cache = await caches.open(CACHE);
  const key = `${url}#directory`;
  const load = async (cached) => {
    const head = await range(url, 0, HEADER_SIZE - 1, { cache: "no-cache" });
    if (cached && sameHeader(cached, head)) return cached;
    const bytes = await range(url, 0, parseHeader(head).dataOff - 1, { cache: "no-cache" });
    if (cached) await Promise.all((await cache.keys()).filter((r) => r.url.startsWith(`${url}/`)).map((r) => cache.delete(r)));
    await cache.put(key, new Response(bytes));
    return bytes;
  };
  const hit = await cache.match(key);
  let bytes;
  if (hit) {
    bytes = new Uint8Array(await hit.arrayBuffer());
    load(bytes).then((fresh) => fresh !== bytes && archives.delete(url)).catch(() => {});
  } else {
    bytes = await load(null);
  }
  const header = parseHeader(bytes);
  const unpack = (b) => (header.gzip ? inflate(b) : b);
  const leaves = new Map();
  return {
    header,
    root: parseDirectory(await unpack(bytes.subarray(header.rootOff, header.rootOff + header.rootLen))),
    leaf(off, len) {
      if (!leaves.has(off)) leaves.set(off, unpack(bytes.subarray(header.leafOff + off, header.leafOff + off + len)).then(parseDirectory));
      return leaves.get(off);
    },
  };
}

function archive(url) {
  if (!archives.has(url)) {
    const opening = openArchive(url);
    opening.catch(() => archives.delete(url));
    archives.set(url, opening);
  }
  return archives.get(url);
}

function lookup(entries, id) {
  let lo = 0;
  let hi = entries.length - 1;
  let hit = null;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (entries[m].id <= id) {
      hit = entries[m];
      lo = m + 1;
    } else hi = m - 1;
  }
  return hit;
}

async function locate(a, id) {
  let entries = a.root;
  for (let depth = 0; depth < 4; depth++) {
    const e = lookup(entries, id);
    if (!e) return null;
    if (e.run > 0) return id < e.id + e.run ? e : null;
    entries = await a.leaf(e.off, e.len);
  }
  return null;
}

// Drops the oldest tiles past TILE_LIMIT; checks on the first put of a page and every 500th after.
async function trim(cache) {
  if (puts++ % 500) return;
  const keys = (await cache.keys()).filter((r) => !r.url.endsWith("#directory"));
  await Promise.all(keys.slice(0, Math.max(0, keys.length - TILE_LIMIT)).map((r) => cache.delete(r)));
}

// The tile's image bytes, or null where the archive has none.
export async function archiveTile(url, z, x, y, signal) {
  const key = `${url}/${z}/${x}/${y}`;
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);
  if (hit) return hit.arrayBuffer();
  const a = await archive(url);
  if (z < a.header.minZoom || z > a.header.maxZoom) return null;
  const e = await locate(a, tileId(z, x, y));
  if (!e) return null;
  const start = a.header.dataOff + e.off;
  const bytes = await range(url, start, start + e.len - 1, { signal });
  cache.put(key, new Response(bytes)).then(() => trim(cache)).catch(() => {});
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
