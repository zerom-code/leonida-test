// One-off motion: the loading ground, the selected-pin halo, the found ring, the day/night disc and small restarts.
import * as maplibregl from "../vendor/maplibre/maplibre-gl.mjs";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Restarts a CSS animation that is bound to a class.
export function replay(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

/* Loading ground */

const GROUND = {
  current: { bg: "#070a14", surface: "#0f1430", ink: "#f7f7fb", muted: "#5a64a0", accent: "#ff3d8b", accentInk: "#ffffff" },
  bay: { bg: "#04121a", surface: "#0a2430", ink: "#f2f7f8", muted: "#3f7480", accent: "#ff6b4a", accentInk: "#ffffff" },
  field: { bg: "#0b0c0d", surface: "#151618", ink: "#eceae4", muted: "#5a5850", accent: "#ffb547", accentInk: "#17110a" },
  atlas: { bg: "#f3ede2", surface: "#e8dfcf", ink: "#201c17", muted: "#b9ab92", accent: "#c2410c", accentInk: "#ffffff" },
};

let ground = null;

// Contour lines behind the loading screen; without WebGL or under reduced motion fx.js draws a still.
export async function mountLoadingGround(el, theme) {
  try {
    const { default: fx } = await import("../vendor/fx/fx.js");
    ground = await fx.mount(el, "contour-lines", { palette: GROUND[theme] ?? GROUND.current, seed: 11, params: { calmX: 0.5, calmY: 0.5 } });
  } catch (err) {
    console.warn("Loading ground:", err);
  }
}

export function endLoadingGround(mapEl) {
  if (!reducedMotion()) {
    replay(mapEl, "settle");
    mapEl.addEventListener("animationend", () => mapEl.classList.remove("settle"), { once: true });
  }
  setTimeout(() => {
    ground?.destroy();
    ground = null;
  }, 600);
}

/* Selected pin: a ring over the icons that sends out a wave every 2.4 s */

let halo = null;

export function showHalo(map, lngLat) {
  if (!halo) {
    const el = document.createElement("div");
    el.className = "pin-halo";
    halo = new maplibregl.Marker({ element: el, anchor: "center" });
  }
  halo.setLngLat(lngLat).addTo(map);
}

export function hideHalo() {
  halo?.remove();
}

// One ring that spreads from a pin when it is marked found.
export function foundRing(map, lngLat) {
  if (reducedMotion()) return;
  const el = document.createElement("div");
  el.className = "pin-ring";
  const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(lngLat).addTo(map);
  setTimeout(() => marker.remove(), 800);
}

/* Day and night: the new map opens as a disc from the button */

// The drawing buffer is only readable inside the frame that drew it, so the copy is taken in the render event.
function snapshot(map) {
  return new Promise((resolve) => {
    map.once("render", () => resolve(map.getCanvas().toDataURL("image/jpeg", 0.85)));
    map.triggerRepaint();
  });
}

export async function irisSwitch(map, button, apply) {
  if (reducedMotion()) return apply();
  let img;
  try {
    img = new Image();
    img.src = await snapshot(map);
    await img.decode();
  } catch {
    return apply();
  }
  const r = button.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  img.className = "iris-shot";
  img.alt = "";
  img.style.setProperty("--x", `${x}px`);
  img.style.setProperty("--y", `${y}px`);
  const ring = document.createElement("div");
  ring.className = "iris-ring";
  Object.assign(ring.style, { left: `${x - radius}px`, top: `${y - radius}px`, width: `${2 * radius}px`, height: `${2 * radius}px` });
  map.getContainer().after(img, ring);

  apply();
  // The new tiles get a short head start, so the disc opens on the new map rather than on an empty ground.
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 500);
    map.once("idle", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  requestAnimationFrame(() => {
    img.style.setProperty("--iris", `${radius}px`);
    ring.classList.add("open");
    setTimeout(() => {
      img.remove();
      ring.remove();
    }, 800);
  });
}

/* Counting up a figure once, when the progress sheet opens */

export function countUp(from, to, ms, draw) {
  if (reducedMotion() || to === from) return draw(to);
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / ms);
    draw(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Dynamic Island */

let probe;

// The island sits in the status bar, which a Home Screen app draws under: a top inset of 51pt or more in portrait
// means an island rather than a notch (notches give 44-50pt). --top can be set by hand to try it on a desktop.
export function hasIsland() {
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;inline-size:0;block-size:var(--top);visibility:hidden;pointer-events:none";
    document.body.append(probe);
  }
  return probe.offsetHeight >= 51 && innerWidth < 600 && matchMedia("(orientation: portrait)").matches;
}
