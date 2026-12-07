// Night look for the in-game day map: recolours each tile's pixels in the browser, so one tile set serves both
// styles. Every day colour is read as a share of water, vegetation, sand, built-up ground, buildings, streets and
// highways, and the night colours of those surfaces are blended by the same shares; the day map's lightness still
// shades the result, so relief and outlines stay readable.

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
// 1 inside [a, b], easing to 0 over `soft` degrees on either side.
const band = (h, a, b, soft = 12) => smooth(a - soft, a, h) * (1 - smooth(b, b + soft, h));
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Night colours: dark and light end of each surface, picked by the day map's lightness.
const LAND = [hex("#16203a"), hex("#33415f")];
const VEGETATION = [hex("#15232e"), hex("#283c48")];
const WATER = [hex("#06101f"), hex("#123055")];
const SAND = [hex("#2a2a33"), hex("#46444c")];
const BUILDING = [hex("#2c3a5a"), hex("#4d6088")];
const STREET = hex("#a7b4d2");
const HIGHWAY = hex("#e09a3e");

// One day-map colour (0-255 channels) to its night colour.
export function nightColour(r8, g8, b8) {
  const [h, s, l] = rgbToHsl(r8 / 255, g8 / 255, b8 / 255);
  const shade = smooth(0.25, 0.9, l);
  const water = band(h, 178, 208, 10) * smooth(0.22, 0.38, s);
  const building = band(h, 212, 240, 10) * smooth(0.1, 0.22, s) * smooth(0.55, 0.7, l);
  const vegetation = band(h, 80, 160, 15) * smooth(0.06, 0.16, s);
  const highway = band(h, 38, 64, 8) * smooth(0.12, 0.26, s) * smooth(0.73, 0.78, l);
  const sand = band(h, 25, 55, 8) * smooth(0.15, 0.3, s) * (1 - smooth(0.7, 0.8, l));
  // Built-up ground sits at 0.60-0.70 and streets at 0.75-0.90: the step falls in the gap, clear of JPEG noise.
  const street = (1 - smooth(0.1, 0.25, s)) * smooth(0.7, 0.76, l);

  let c = mixRgb(LAND[0], LAND[1], shade);
  c = mixRgb(c, mixRgb(VEGETATION[0], VEGETATION[1], shade), vegetation);
  c = mixRgb(c, mixRgb(WATER[0], WATER[1], smooth(0.35, 0.75, l)), water);
  c = mixRgb(c, mixRgb(SAND[0], SAND[1], shade), sand);
  c = mixRgb(c, mixRgb(BUILDING[0], BUILDING[1], smooth(0.6, 0.9, l)), building);
  c = mixRgb(c, STREET, street);
  c = mixRgb(c, HIGHWAY, highway);
  return c.map((v) => Math.round(v));
}

// A 64-step-per-channel lookup table keeps the per-pixel cost to an index and three reads.
const STEP = 4;
const SIDE = 256 / STEP;
let lut = null;
function table() {
  if (lut) return lut;
  lut = new Uint8ClampedArray(SIDE * SIDE * SIDE * 3);
  let i = 0;
  for (let r = 0; r < SIDE; r++) {
    for (let g = 0; g < SIDE; g++) {
      for (let b = 0; b < SIDE; b++) {
        const [nr, ng, nb] = nightColour(r * STEP + STEP / 2, g * STEP + STEP / 2, b * STEP + STEP / 2);
        lut[i++] = nr;
        lut[i++] = ng;
        lut[i++] = nb;
      }
    }
  }
  return lut;
}

// Recolours RGBA pixel data in place.
export function toNight(data) {
  const t = table();
  for (let i = 0; i < data.length; i += 4) {
    const k = (((data[i] >> 2) * SIDE + (data[i + 1] >> 2)) * SIDE + (data[i + 2] >> 2)) * 3;
    data[i] = t[k];
    data[i + 1] = t[k + 1];
    data[i + 2] = t[k + 2];
  }
  return data;
}
