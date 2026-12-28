// Cuts the slow motion of the last blow into one sheet per movement. Usage: node tools/build-falls.mjs [clip...]
// Writes public/art/last-<clip>.webp and src/data/falls.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { framesOf } from './lib/cycle.mjs';
import { centre, lift } from './lib/lift.mjs';
import { packShelves } from './lib/pack.mjs';

const SHEET = 2048;
const PAD = 3;
/** Pixels kept of each pixel of the clip. */
const KEEP = 0.8;
/** Share of the drawings shown as silhouettes: they are stored black, which weighs almost nothing. */
const WHITE = 0.56;
const AREA = { left: 180, top: 0, width: 940, height: 720 };
/**
 * `like` is the drawing of the atlas the clip starts from and `tall` its height in the clip. `gaps` is the smallest
 * patch of paper inside a body that is not part of it. Pixels lighter than `light` are paper seen through a smear,
 * and in the frames of `blur` the paper reaches further.
 * `behind` looks for it only at the back of the body, where the scarf is, because the blade in front is also white. `then` goes on with another clip from one of its frames.
 */
const CLIPS = {
  'lookout-fall': { like: 'lookout-hurt', tall: 330, loose: true, light: 225, blur: [80, 94] },
  'brute-fall': { like: 'brute-hurt', tall: 340, light: 215, blur: [70, 82] },
  'shooter-fall': { like: 'shooter-hurt', tall: 330 },
  'shield-fall': { like: 'shield-hurt', tall: 330, light: 200 },
  'boss-fall': { scale: 0.23, from: 9, to: 78 },
  'akemi-finish': { like: 'akemi-cut-full', tall: 260, gaps: 400, light: 225, behind: true },
  'akemi-rise': { like: 'akemi-cut-rise', tall: 330, gaps: 400, light: 225, behind: true },
  // The clip raises dust as she lands, so the end comes from the other landing.
  'akemi-dive': { like: 'akemi-cut-dive', tall: 300, gaps: 400, light: 225, behind: true, to: 56, then: ['akemi-rise', 53] },
};
const SMEAR = 140;
const atlas = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'art.json'), 'utf8'));
const round = (v) => Math.round(v * 100) / 100;

/** Turns what is lighter than `limit` into the same colour seen through: paper behind a smear. */
async function withoutPaper(image, limit, reach = Infinity) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const low = Math.min(data[i], data[i + 1], data[i + 2]);
    if (data[i + 3] === 0 || low <= limit || (i / 4) % info.width > reach) continue;
    const solid = (255 - low) / (255 - limit);
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.round((data[i + c] - 255 * (1 - solid)) / Math.max(solid, 0.05)));
    data[i + 3] = Math.round(data[i + 3] * solid);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

async function silhouette(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) data.fill(0, i, i + 3);
  return sharp(data, { raw: info }).png().toBuffer();
}

/** The bodies of a clip in the size and place they have in the room, with their feet on zero. */
async function bodiesOf(name) {
  const { like, tall, from = 0, to, loose, gaps = 24, light = 255, behind = false, blur = [-1, -1] } = CLIPS[name];
  const scale = CLIPS[name].scale ?? atlas[like].h / tall;
  const clip = framesOf(join(ROOT, 'art-src', 'motion', `${name}.mp4`)).slice(from, to === undefined ? undefined : to + 1);
  const bodies = [];
  for (let i = 0; i < clip.length; i += 6) bodies.push(...await Promise.all(clip.slice(i, i + 6).map((f) => lift(f, AREA, { enclosed: gaps, loose }))));
  const first = bodies[0];
  const middle = first.left + (await centre(first.data)).x * first.w;
  const floor = first.top + first.h;
  return Promise.all(bodies.map(async (b, i) => ({
    data: await withoutPaper(b.data, i >= blur[0] && i <= blur[1] ? SMEAR : light, behind ? middle - b.left : Infinity),
    w: b.w, at: [(b.left - middle) * scale, (b.top - floor) * scale, b.w * scale, b.h * scale].map(round),
  })));
}
const cut = new Map();
const bodies = (name) => cut.get(name) ?? cut.set(name, bodiesOf(name)).get(name);

async function build(name) {
  const { then } = CLIPS[name];
  const all = [...await bodies(name), ...(then ? (await bodies(then[0])).slice(then[1]) : [])];
  const frames = await Promise.all(all.map(async (b, i) => {
    const small = await sharp(b.data).resize({ width: Math.max(1, Math.round(b.w * KEEP)) }).png().toBuffer({ resolveWithObject: true });
    const image = i < Math.floor(all.length * WHITE) ? await silhouette(small.data) : small.data;
    return { image, w: small.info.width, h: small.info.height, at: b.at, i };
  }));
  const { placed, height } = packShelves(frames, SHEET, PAD);
  const out = await sharp({ create: { width: SHEET, height, channels: 4, background: '#00000000' } })
    .composite(placed.map((p) => ({ input: p.image, left: p.x, top: p.y }))).png().toBuffer();
  const to = (file, image) => image.webp({ quality: 86, alphaQuality: 90 }).toFile(join(ROOT, 'public', 'art', file));
  const [big] = await Promise.all([
    to(`last-${name}.webp`, sharp(out)),
    // Phones have little memory for pictures: half the size takes a quarter of it.
    to(`last-${name}-small.webp`, sharp(out).resize({ width: SHEET / 2, height: Math.ceil(height / 2), fit: 'fill' })),
  ]);
  console.log(name, frames.length, `${SHEET}x${height}`, `${Math.round(big.size / 1024)} kB`);
  return [...placed].sort((a, b) => a.i - b.i).map((p) => [p.x, p.y, p.w, p.h, ...p.at]);
}

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CLIPS);
const file = join(ROOT, 'src', 'data', 'falls.json');
const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).clips : {};
const made = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await build(n)])));
const clips = { ...before, ...made };
writeFileSync(file, `{\n"white": ${WHITE},\n"clips": {\n${Object.keys(CLIPS).filter((n) => clips[n]).map((n) => `"${n}": ${JSON.stringify(clips[n])}`).join(',\n')}\n}\n}\n`);
