import { subSlug } from "./categories.js";
import { GLYPHS } from "./glyphs.js";

const svgNs = 'xmlns="http://www.w3.org/2000/svg"';

export function uiIcon(name, strokeWidth = 2) {
  return `<svg ${svgNs} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] ?? ""}</svg>`;
}

export function fillIcons(root = document) {
  for (const el of root.querySelectorAll("[data-icon]:empty")) el.innerHTML = uiIcon(el.dataset.icon);
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

const FOUND_CHECK = `<circle cx="30" cy="6" r="6" fill="#1fbf75" stroke="#0b0d1a" stroke-width="1.5"/><path d="M27.2 6.1l1.9 1.9 3.6-3.8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;

// Game-style category icon, built by tools/import-blips.mjs; sub picks a subcategory's own icon (SUB_ICONS).
export const blipUrl = (cat, sub) => `icons/blips/${cat.key}${sub ? `--${subSlug(sub)}` : ""}.webp`;

// Category blip for lists and chips, with a check mark once it counts as found.
export function blipSvg(cat, { found = false, sub } = {}) {
  return `<svg ${svgNs} width="36" height="36" viewBox="0 0 36 36"><image href="${blipUrl(cat, sub)}" x="1" y="1" width="34" height="34"/>${found ? FOUND_CHECK : ""}</svg>`;
}

// Fallback map icon when a blip file can't be loaded: a coloured disc with a dark rim and a glyph.
function badgeSvg(cat) {
  const glyphColor = isLight(cat.color) ? "#141428" : "#ffffff";
  return `<svg ${svgNs} width="36" height="36" viewBox="0 0 36 36">
  <circle cx="18" cy="18" r="16.5" fill="#0b0d1a"/>
  <circle cx="18" cy="18" r="14" fill="${cat.color}"/>
  <circle cx="18" cy="18" r="14" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1"/>
  <g transform="translate(9.6 9.6) scale(0.7)" fill="none" stroke="${glyphColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[cat.icon] ?? ""}</g>
</svg>`;
}

const PIXEL_RATIO = 3;
const SIZE = 36;

const svgSrc = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Map icon as image data for map.addImage.
export async function blipImage(cat, { found = false, sub } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE * PIXEL_RATIO;
  const ctx = canvas.getContext("2d");
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  try {
    ctx.drawImage(await loadImage(blipUrl(cat, sub)), 1, 1, SIZE - 2, SIZE - 2);
  } catch {
    ctx.drawImage(await loadImage(svgSrc(badgeSvg(cat))), 0, 0, SIZE, SIZE);
  }
  if (found) ctx.drawImage(await loadImage(svgSrc(`<svg ${svgNs} width="36" height="36" viewBox="0 0 36 36">${FOUND_CHECK}</svg>`)), 0, 0, SIZE, SIZE);
  return { data: ctx.getImageData(0, 0, canvas.width, canvas.height), pixelRatio: PIXEL_RATIO };
}
