// Shared progress: phones in one room (a random code passed in an invite link) keep the same found marks through the
// leonida-sync Worker (sync/worker.js). Every mark carries the time it was set; the latest change of a location wins,
// so taking a mark off syncs too. Changes made offline wait in `pending` and go out on the next connection.

const SYNC_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "ws://127.0.0.1:8787" : "wss://leonida-sync.leonidamap.workers.dev";
const KEY = "leonida-map:sync";
const HASH_KEY = "room";
const ROOM = /^[A-Za-z0-9_-]{22}$/;
const RETRY_MAX = 30000;
const BATCH = 2000;

const randomId = (bytes) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      device: typeof saved.device === "string" && /^[\w-]{8,32}$/.test(saved.device) ? saved.device : randomId(12),
      room: ROOM.test(saved.room ?? "") ? saved.room : null,
      clock: new Map(Array.isArray(saved.clock) ? saved.clock.filter((e) => Array.isArray(e) && typeof e[0] === "string") : []),
      pending: new Set(Array.isArray(saved.pending) ? saved.pending.filter((id) => typeof id === "string") : []),
    };
  } catch {
    return { device: randomId(12), room: null, clock: new Map(), pending: new Set() };
  }
}

const sync = load();
let ws = null;
let retry = 1000;
let retryTimer = null;
let status = { state: sync.room ? "connecting" : "off", devices: 0 };
let handlers = { onRemote() {}, onStatus() {} };

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ device: sync.device, room: sync.room, clock: [...sync.clock], pending: [...sync.pending] }));
  } catch {}
}

function setStatus(next) {
  status = { ...status, ...next };
  handlers.onStatus(status);
}

// A mark is [found, time, device]; true when b replaces a.
const newer = (b, a) => !a || b[1] > a[1] || (b[1] === a[1] && b[2] > a[2]);

function flush() {
  if (ws?.readyState !== WebSocket.OPEN || !sync.pending.size) return;
  const ids = [...sync.pending];
  for (let i = 0; i < ids.length; i += BATCH) {
    const marks = ids.slice(i, i + BATCH).map((id) => [id, ...sync.clock.get(id).slice(0, 2)]);
    ws.send(JSON.stringify({ type: "set", marks }));
  }
}

// Server marks that are newer than ours; returns them as [id, found] for the page to apply.
function takeRemote(marks) {
  const changed = [];
  for (const m of Array.isArray(marks) ? marks : []) {
    if (!Array.isArray(m) || typeof m[0] !== "string") continue;
    const [id, found, t, dev] = m;
    const mark = [found ? 1 : 0, Number(t) || 0, String(dev ?? "")];
    const ours = sync.clock.get(id);
    if (!newer(mark, ours)) continue;
    const was = ours?.[0] ?? null;
    sync.clock.set(id, mark);
    sync.pending.delete(id);
    if (was !== mark[0]) changed.push([id, mark[0] === 1]);
  }
  persist();
  return changed;
}

function onMessage(event) {
  let msg;
  try {
    msg = JSON.parse(event.data);
  } catch {
    return;
  }
  if (msg.type === "snapshot") {
    const changed = takeRemote(msg.marks);
    if (changed.length) handlers.onRemote(changed, { snapshot: true });
    flush();
  } else if (msg.type === "marks") {
    const changed = takeRemote(msg.marks);
    if (changed.length) handlers.onRemote(changed, { snapshot: false });
  } else if (msg.type === "ack") {
    for (const id of Array.isArray(msg.ids) ? msg.ids : []) sync.pending.delete(id);
    const changed = takeRemote(msg.marks);
    if (changed.length) handlers.onRemote(changed, { snapshot: false });
    persist();
  } else if (msg.type === "peers") {
    setStatus({ devices: Number(msg.devices) || 0 });
  }
}

function connect() {
  clearTimeout(retryTimer);
  if (!sync.room || ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) return;
  setStatus({ state: navigator.onLine === false ? "offline" : "connecting" });
  const socket = new WebSocket(`${SYNC_URL}/room/${sync.room}?device=${sync.device}`);
  ws = socket;
  socket.addEventListener("open", () => {
    retry = 1000;
    setStatus({ state: "online" });
  });
  socket.addEventListener("message", onMessage);
  socket.addEventListener("close", () => {
    if (ws !== socket) return;
    ws = null;
    if (!sync.room) return;
    setStatus({ state: "offline", devices: 0 });
    retryTimer = setTimeout(connect, retry);
    retry = Math.min(retry * 2, RETRY_MAX);
  });
}

function disconnect() {
  clearTimeout(retryTimer);
  const socket = ws;
  ws = null;
  socket?.close();
}

export const syncStatus = () => status;
export const inRoom = () => Boolean(sync.room);
export const inviteLink = () => (sync.room ? `${location.origin}${location.pathname}#${HASH_KEY}=${sync.room}` : null);

// The room code from an invite link or hash, or null.
export function roomFromText(text) {
  const match = new RegExp(`[#&]${HASH_KEY}=([A-Za-z0-9_-]{22})(?![A-Za-z0-9_-])`).exec(text ?? "");
  return match ? match[1] : null;
}

// Records a change made on this phone and sends it when there is a connection.
export function recordMark(id, found) {
  if (!sync.room) return;
  sync.clock.set(id, [found ? 1 : 0, Date.now(), sync.device]);
  sync.pending.add(id);
  persist();
  flush();
}

// Enters a room (a new one when code is omitted); the marks already here are added to the room's.
export function joinRoom(code, foundIds) {
  disconnect();
  sync.room = code ?? randomId(16);
  sync.clock = new Map();
  sync.pending = new Set();
  const now = Date.now();
  for (const id of foundIds) {
    sync.clock.set(id, [1, now, sync.device]);
    sync.pending.add(id);
  }
  persist();
  connect();
  return sync.room;
}

// Leaves the room; the marks stay on this phone.
export function leaveRoom() {
  sync.room = null;
  sync.clock = new Map();
  sync.pending = new Set();
  persist();
  disconnect();
  setStatus({ state: "off", devices: 0 });
}

export function startSync(options) {
  handlers = { ...handlers, ...options };
  addEventListener("online", connect);
  addEventListener("offline", () => sync.room && setStatus({ state: "offline", devices: 0 }));
  // iOS drops sockets of apps in the background; coming back reconnects at once rather than after the backoff.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !sync.room) return;
    retry = 1000;
    connect();
  });
  connect();
  handlers.onStatus(status);
}
