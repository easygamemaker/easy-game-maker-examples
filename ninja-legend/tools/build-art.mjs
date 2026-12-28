// Cuts the raw sheets and packs them into one atlas. Usage: node tools/build-art.mjs
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { findCycle, framesOf, strideOf } from './lib/cycle.mjs';
import { centre, lift } from './lib/lift.mjs';
import { packShelves } from './lib/pack.mjs';
import { cutPieces } from './lib/pieces.mjs';

const OUT = join(ROOT, 'public', 'art');
/** Images are stored at twice the size they have on screen. */
const DENSITY = 2;
const ATLAS_WIDTH = 2048;
const PAD = 4;

const seq = (name, n, extra) => Array.from({ length: n }, (_, i) => ({ name: `${name}-${i}`, ...extra }));
const skip = (n) => Array.from({ length: n }, () => null);
const one = (name, extra) => ({ name, ...extra });
/** Pieces measured by their height on screen, with the horizontal centre of the drawing (0..1). */
const sized = (name, height, anchor) => ({ name, height, anchor });
/** In the air a body hangs from its centre, not from its feet. */
const AIR = { air: true };
const FLOP = { flop: true };

/**
 * sheet -> pieces in reading order. Animation sheets give one `scale` (screen pixels per pixel of the sheet), so
 * a character keeps its size between poses, and `rows` keeps feet that leave the ground above it.
 */
const PLAN = {
  'akemi-cut': { scale: 0.108, pieces: [one('akemi-cut-high'), one('akemi-cut-back'), one('akemi-cut-full'), one('akemi-cut-past'), one('akemi-cut-rise', AIR), one('akemi-cut-dive', AIR), one('akemi-cut-kneel'), one('akemi-cut-clean')] },
  'akemi-air': { scale: 0.11, pieces: [one('akemi-leap', AIR), one('akemi-tuck', AIR), one('akemi-float', AIR), one('akemi-fall', AIR), one('akemi-land'), one('akemi-wall', AIR), one('akemi-hang', AIR), one('akemi-throw')] },
  'akemi-low': { scale: 0.092, pieces: [null, null, null, null, ...seq('akemi-roll', 4)] },
  'akemi-end': { scale: 0.09, pieces: [one('akemi-idle'), null, null, one('akemi-crouch'), one('akemi-hurt', AIR), one('akemi-fling', AIR), one('akemi-crash'), one('akemi-down', FLOP)] },
  'lookout-walk': { scale: 0.11, pieces: [...skip(6), one('lookout-idle'), one('lookout-peer')] },
  'lookout-fight': { scale: 0.11, pieces: [one('lookout-windup'), one('lookout-strike'), one('lookout-recover'), null, one('lookout-hurt', AIR), one('lookout-fling', AIR), one('lookout-dead', FLOP)] },
  'brute-walk': { scale: 0.134, pieces: [...skip(7), one('brute-idle'), one('brute-peer')] },
  'brute-fight': { scale: 0.137, pieces: [one('brute-shout'), null, one('brute-strike'), one('brute-recover'), one('brute-windup'), one('brute-hurt', AIR), one('brute-fling', AIR), one('brute-crash', FLOP), one('brute-dead', FLOP)] },
  'shooter-walk': { scale: 0.124, pieces: [...skip(6), one('shooter-idle'), one('shooter-peer')] },
  'shooter-fight': { scale: 0.128, pieces: [one('shooter-shout'), one('shooter-windup'), one('shooter-strike'), one('shooter-recover'), one('shooter-hurt', AIR), one('shooter-fling', AIR), one('shooter-crash'), one('shooter-dead', FLOP)] },
  'shield-walk': { scale: 0.126, pieces: [...skip(6), one('shield-idle'), one('shield-peer')] },
  'shield-fight': { scale: 0.129, pieces: [one('shield-shout'), one('shield-windup'), one('shield-strike'), one('shield-recover'), one('shield-hurt', AIR), one('shield-fling', AIR), null, one('shield-crash', FLOP), one('shield-dead', FLOP)] },
  'boss-arts': { scale: 0.137, grid: [4, 2], pieces: [one('boss-guard'), null, null, one('boss-idle'), one('boss-back'), null, null, null] },
  lookout: { pieces: [null, null, null, sized('lookout-shout', 94, 0.44), null, null] },
  splats: { scale: 0.32, pieces: [null, null, null, null, null, null, ...seq('puddle', 2)] },
  slashes: { scale: 0.2, gap: 34, ink: true, pieces: [0, 1, 2, 3, null, 4, 5].map((i) => (i === null ? null : one(`spray-${i}`))) },
  puffs: { scale: 0.16, pieces: { 1: one('kick-0'), 2: one('kick-1'), 3: one('kick-2'), 8: one('smoke-0'), 13: one('smoke-1') } },
  props: { pieces: [
    sized('roof', 70, 0), sized('column', 160, 0.5), sized('plank', 60, 0.5), sized('lamp', 60, 0.72), sized('tank', 150, 0.5),
    sized('crates', 84, 0.5), sized('door', 84, 0.5), sized('aircon', 70, 0.5), null,
  ] },
  'market-props': { pieces: [
    sized('market-stall', 128, 0.5), sized('market-hide', 88, 0.5), sized('market-cart', 66, 0.5), sized('market-pot', 92, 0.5),
    sized('market-panel', 120, 0), sized('market-shelf', 34, 0.5), sized('market-banner', 120, 0.5), sized('market-jars', 70, 0.5),
  ] },
  'subway-props': { pieces: [
    sized('subway-machine', 100, 0.5), sized('subway-hide', 96, 0.42), sized('subway-bench', 58, 0.5), null, sized('subway-gate', 66, 0.5),
    sized('subway-panel', 120, 0), sized('subway-shelf', 26, 0.5), sized('subway-column', 160, 0.5), sized('subway-hose', 62, 0.5),
  ] },
  'tower-props': { pieces: [
    sized('tower-rack', 108, 0.62), sized('tower-hide', 92, 0.5), sized('tower-sofa', 50, 0.5), sized('tower-plant', 96, 0.5),
    sized('tower-panel', 120, 0), sized('tower-shelf', 18, 0.5), sized('tower-column', 160, 0.5), sized('tower-desk', 74, 0.5),
  ] },
  lantern: { pieces: [sized('lantern', 44, 0.5)] },
  items: { pieces: [{ ...sized('item-dart', 26, 0.5), ...AIR }, { ...sized('item-bomb', 56, 0.5), ...AIR }, { ...sized('item-scroll', 56, 0.5), ...AIR }] },
};

/**
 * Movement cut from the clips of tools/motion.mjs. `frames` is how many drawings to keep, `range` the possible
 * lengths of a cycle in frames of the clip, and `scale` is screen pixels per pixel of the clip.
 */
const column4 = (i) => ({ left: i * 320, top: 100, width: 320, height: 560 });
const ALONE = { left: 240, top: 100, width: 800, height: 560 };
const MOTION = {
  'lookout-walk': { clip: 'guards', box: column4(0), range: [28, 36], frames: 16, like: 'lookout-idle', tall: 400 },
  'brute-walk': { clip: 'guards', box: column4(1), range: [28, 36], frames: 16, like: 'brute-idle', tall: 430 },
  'shooter-walk': { clip: 'guards', box: column4(2), range: [28, 36], frames: 16, like: 'shooter-idle', tall: 400 },
  'shield-walk': { clip: 'guards', box: column4(3), range: [28, 36], frames: 16, like: 'shield-idle', tall: 410, shadow: true },
  'akemi-run': { clip: 'sprint', box: ALONE, range: [10, 14], frames: 12, scale: 0.142 },
  'akemi-sneak': { clip: 'sneak', box: ALONE, range: [40, 60], frames: 16, scale: 0.15 },
  'boss-walk': { clip: 'boss-walk', box: ALONE, range: [40, 50], frames: 16, scale: 0.23 },
};
/**
 * Movements that happen once, cut from the clips of the master: `parts` names the frames of the clip to keep.
 * Every part of a clip shares one anchor, taken from its frame `at`.
 */
const WIDE = { left: 260, top: 20, width: 900, height: 660 };
/** The coat flies, so the paper also shows through small gaps. */
const FINE = { enclosed: 24 };
const ACTS = {
  'boss-iai': { scale: 0.23, at: 0, parts: { 'boss-coil': [0, 6, 12, 18], 'boss-cut': [20, 21, 22, 24, 26, 28, 31, 35, 40], 'boss-kneel': [59, 61, 63, 65, 68, 72, 78, 90] } },
  'boss-throw': { scale: 0.23, at: 0, parts: { 'boss-aim': [12, 14, 16, 18, 20, 22, 25, 28], 'boss-throw': [69, 70, 71, 73, 75, 78, 82, 90] } },
  'boss-vanish': { scale: 0.23, at: 36, parts: { 'boss-sign': [38, 40, 42, 43, 44, 45, 47, 50] } },
  'boss-fall': { scale: 0.23, at: 0, parts: { 'boss-hurt': [9], 'boss-fall': [9, 12, 16, 21, 26, 30, 34, 38, 42, 45, 48, 51, 53, 54, 56, 59, 63, 69, 78] } },
};

/** Ink on white paper as one colour with soft edges. The solid point where the strokes start fades away. */
async function inked(image) {
  const { data, info } = await sharp(image).flatten({ background: '#ffffff' }).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0; p < info.width * info.height; p++) {
    const paper = Math.min(data[p * 3 + 1], data[p * 3 + 2]);
    const start = Math.min(1, Math.max(0, ((p % info.width) / info.width - 0.06) / 0.4));
    out.set([data[p * 3] < 125 ? 104 : 168, 12, 30, Math.round(Math.min(1, (255 - paper) / 200) * start ** 1.6 * 255)], p * 4);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const round = (v) => Math.round(v * 1000) / 1000;

async function frame(piece, item, sheet, floor) {
  let image = sharp(sheet.ink ? await inked(piece.image) : piece.image);
  if (item.flop) image = image.flop();
  if (item.turn) image = sharp(await image.rotate(item.turn, { background: '#00000000' }).png().toBuffer()).trim();
  const source = await image.png().toBuffer({ resolveWithObject: true });
  const height = item.height ?? Math.max(4, Math.round(source.info.height * sheet.scale));
  const out = await sharp(source.data).resize({ height: height * DENSITY }).png().toBuffer({ resolveWithObject: true });
  const mid = item.anchor === undefined ? await centre(source.data) : { x: item.anchor, y: 0.5 };
  const lift = floor === undefined ? 0 : ((floor - piece.minY - piece.h) * sheet.scale) / height;
  return {
    name: item.name, image: out.data, w: out.info.width, h: out.info.height,
    meta: { w: out.info.width / DENSITY, h: height, ax: round(mid.x), ay: round(item.air ? mid.y : 1 + lift), ...(item.air ? { air: 1 } : {}) },
  };
}

async function cutSheet([name, sheet]) {
  const pieces = await cutPieces(join(ROOT, 'art-src', 'raw', `${name}.png`), { ...(sheet.gap ? { gap: sheet.gap, loose: true } : {}), ...(sheet.grid ? { grid: sheet.grid } : {}) });
  if (Array.isArray(sheet.pieces) && pieces.length !== sheet.pieces.length) {
    throw new Error(`${name}: ${pieces.length} pieces, expected ${sheet.pieces.length}`);
  }
  const perRow = pieces.length / (sheet.rows ?? 1);
  return Promise.all(Object.entries(sheet.pieces).filter(([, item]) => item).map(([key, item]) => {
    const i = Number(key);
    const row = pieces.slice(Math.floor(i / perRow) * perRow, (Math.floor(i / perRow) + 1) * perRow);
    return frame(pieces[i], item, sheet, sheet.rows ? Math.max(...row.map((p) => p.minY + p.h)) : undefined);
  }));
}

async function sprite(name, p, scale, middle, floor) {
  const out = await sharp(p.data).resize({ height: Math.round(p.h * scale * DENSITY) }).png().toBuffer({ resolveWithObject: true });
  return {
    name, image: out.data, w: out.info.width, h: out.info.height,
    meta: { w: out.info.width / DENSITY, h: out.info.height / DENSITY, ax: round((middle - p.left) / p.w), ay: round((floor - p.top) / p.h) },
  };
}

async function cutActs([clip, { scale, at, parts }]) {
  const frames = framesOf(join(ROOT, 'art-src', 'motion', `${clip}.mp4`));
  const first = await lift(frames[at], WIDE, FINE);
  const middle = first.left + (await centre(first.data)).x * first.w;
  const floor = first.top + first.h;
  return (await Promise.all(Object.entries(parts).map(([name, list]) => Promise.all(list.map(async (n, i) =>
    sprite(list.length > 1 ? `${name}-${i}` : name, await lift(frames[n], WIDE, FINE), scale, middle, floor)))))).flat();
}

/** A full cycle as sprites that share one anchor, so nothing trembles but the legs. */
async function cutMotion([name, m], stills) {
  const frames = framesOf(join(ROOT, 'art-src', 'motion', `${m.clip}.mp4`));
  const cycle = findCycle(frames, m.box, m.range);
  const { stride } = strideOf(frames, m.box, cycle);
  const scale = m.scale ?? stills.find((f) => f.name === m.like).meta.h / m.tall;
  const placed = await Promise.all(Array.from({ length: m.frames }, (_, i) => lift(frames[cycle.start + Math.round((i * cycle.length) / m.frames)], m.box, { shadow: m.shadow })));
  const floor = Math.max(...placed.map((p) => p.top + p.h));
  const centres = await Promise.all(placed.map(async (p) => p.left + (await centre(p.data)).x * p.w));
  const middle = centres.reduce((a, b) => a + b, 0) / centres.length;
  console.log(`${name}: cycle of ${cycle.length} frames, stride ${Math.round(stride * scale)} px`);
  return Promise.all(placed.map((p, i) => sprite(`${name}-${i}`, p, scale, middle, floor)));
}

mkdirSync(OUT, { recursive: true });
for (const old of readdirSync(OUT)) if (old.endsWith('.png')) rmSync(join(OUT, old));
const stills = (await Promise.all(Object.entries(PLAN).map(cutSheet))).flat();
const moving = (await Promise.all(Object.entries(MOTION).map((entry) => cutMotion(entry, stills)))).flat();
const acts = (await Promise.all(Object.entries(ACTS).map(cutActs))).flat();
const frames = [...stills, ...moving, ...acts];
/** A white copy of the hit poses: a tint cannot brighten black trousers. */
const whites = await Promise.all(frames.filter((f) => f.name.endsWith('-hurt')).map(async (f) => {
  const { data, info } = await sharp(f.image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) data.fill(255, i, i + 3);
  return { ...f, name: `${f.name}-white`, image: await sharp(data, { raw: info }).png().toBuffer() };
}));
/** The inside of a drawing, without its outline, to fill walls. */
async function filling(from, name, [left, top, width, height]) {
  const f = frames.find((x) => x.name === from);
  const crop = { left: Math.round(f.w * left), top: Math.round(f.h * top), width: Math.round(f.w * width), height: Math.round(f.h * height) };
  return {
    name, image: await sharp(f.image).extract(crop).png().toBuffer(), w: crop.width, h: crop.height,
    meta: { w: crop.width / DENSITY, h: crop.height / DENSITY, ax: 0, ay: 0 },
  };
}
const INSIDE = [0.04, 0.04, 0.92, 0.92];
const walls = await Promise.all([
  filling('column', 'bricks', [0.1, 0.14, 0.78, 0.8]),
  ...['market', 'subway', 'tower'].map((place) => filling(`${place}-panel`, `${place}-wall`, INSIDE)),
]);
const kept = frames.filter((f) => !f.name.endsWith('-panel'));
const { placed, height } = packShelves([...kept, ...whites, ...walls], ATLAS_WIDTH, PAD);
await sharp({ create: { width: ATLAS_WIDTH, height, channels: 4, background: '#00000000' } })
  .composite(placed.map((p) => ({ input: p.image, left: p.x, top: p.y })))
  .webp({ quality: 90, alphaQuality: 95 }).toFile(join(OUT, 'atlas.webp'));
await sharp(join(ROOT, 'art-src', 'raw', 'rooftops.png')).extract({ left: 0, top: 0, width: 3168, height: 910 })
  .resize({ width: 2200 }).webp({ quality: 88 }).toFile(join(OUT, 'rooftops.webp'));
/** Height of the picture that is the place itself: below it the generator left a dark band. */
const BACKDROPS = { market: 1036, subway: 900, tower: 904, summit: 1080 };
await Promise.all(Object.entries(BACKDROPS).map(([place, height]) => sharp(join(ROOT, 'art-src', 'raw', `${place}.png`)).extract({ left: 0, top: 0, width: 3168, height })
  .resize({ width: 2200 }).webp({ quality: 88 }).toFile(join(OUT, `${place}.webp`))));
await sharp(join(ROOT, 'art-src', 'raw', 'cover.png')).resize({ width: 1920, height: 1080, fit: 'cover' }).webp({ quality: 88 }).toFile(join(OUT, 'cover.webp'));
await Promise.all(['end-fall', 'end-lantern', 'end-dawn'].map((name) => sharp(join(ROOT, 'art-src', 'raw', `${name}.png`)).resize({ width: 1920, height: 1080, fit: 'cover' }).webp({ quality: 86 }).toFile(join(OUT, `${name}.webp`))));
/** Black ink on paper becomes ivory on nothing, and the red slash stays red. */
async function lettering(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0; p < info.width * info.height; p++) {
    const [r, g, b] = [data[p * 3], data[p * 3 + 1], data[p * 3 + 2]];
    const red = r - Math.max(g, b) > 50;
    out.set([...(red ? [222, 30, 56] : [246, 238, 220]), Math.round(Math.min(1, Math.max(0, (222 - Math.min(g, b)) / 150)) * 255)], p * 4);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}
const letters = await sharp(await lettering(join(ROOT, 'art-src', 'raw', 'logo.png'))).trim({ background: '#00000000', threshold: 20 }).resize({ width: 900 }).webp({ quality: 90 }).toFile(join(OUT, 'logo.webp'));
console.log('logo', `${letters.width}x${letters.height}`);
const manifest = Object.fromEntries(placed.map((p) => [p.name, { x: p.x, y: p.y, ...p.meta }]).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(ROOT, 'src', 'data', 'art.json'), `{\n${Object.entries(manifest).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(placed.length, 'frames in', `${ATLAS_WIDTH}x${height}`);
