// Removes a flat key colour (magenta, green or blue) from a picture and takes its glow off the edges.
import sharp from 'sharp';

/** How much a pixel is of the key colour: positive only when the key channels win over the others. */
const amount = {
  magenta: (r, g, b) => Math.min(r, b) - g,
  green: (r, g, b) => g - Math.max(r, b),
  blue: (r, g, b) => b - Math.max(r, g),
};
export const KEY_RGB = { magenta: [255, 0, 255], green: [0, 255, 0], blue: [0, 0, 255] };
/** Below LOW of the strength of the background a pixel is solid, above HIGH it is clear. */
const BLUE_REST = 6;
const LOW = 0.16;
const HIGH = 0.82;

const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];

/** The colour of the background, read on the border: the median resists a character that touches it. */
function paper(rgb, w, h, channels, onlyTop) {
  const seen = [[], [], []];
  const at = (x, y) => { const i = (y * w + x) * channels; for (let c = 0; c < 3; c++) seen[c].push(rgb[i + c]); };
  for (let x = 0; x < w; x += 4) { at(x, 2); if (!onlyTop) at(x, h - 3); }
  if (!onlyTop) for (let y = 0; y < h; y += 4) { at(2, y); at(w - 3, y); }
  return seen.map(median);
}

const clamp = (v) => Math.max(0, Math.min(255, v));

/** `onlyTop` reads the background on the first line only; `plants` takes the red out of thin blades. */
export function keyOut(rgb, w, h, channels, key, { onlyTop = false, plants = false } = {}) {
  const back = paper(rgb, w, h, channels, onlyTop);
  const full = amount[key](...back);
  if (full < 60) throw new Error(`the border is not ${key} (strength ${full})`);
  const out = Buffer.alloc(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const i = p * channels;
    const alpha = 1 - Math.min(1, Math.max(0, (amount[key](rgb[i], rgb[i + 1], rgb[i + 2]) / full - LOW) / (HIGH - LOW)));
    if (alpha <= 0.03) continue;
    // What is left after taking the share of the background out of a mixed pixel.
    let [r, g, b] = [0, 1, 2].map((c) => clamp((rgb[i + c] - (1 - alpha) * back[c]) / alpha));
    const spill = Math.max(0, amount[key](r, g, b));
    if (key === 'magenta') { r -= spill; b -= spill; } else if (key === 'green') g -= spill;
    // Blue light on something red makes purple, which `amount` does not see: nothing on a blue background may be bluer than it is green.
    else b = Math.min(b, g + BLUE_REST);
    if (plants && alpha < 0.98) r = Math.min(r, g);
    out[p * 4] = r; out[p * 4 + 1] = g; out[p * 4 + 2] = b; out[p * 4 + 3] = Math.round(alpha * 255);
  }
  return out;
}

/** A picture file without its background, cut to the drawing. */
export async function keyFile(path, key) {
  const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cut = keyOut(data, info.width, info.height, info.channels, key);
  return sharp(cut, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ background: '#00000000', threshold: 30 }).png().toBuffer({ resolveWithObject: true });
}
