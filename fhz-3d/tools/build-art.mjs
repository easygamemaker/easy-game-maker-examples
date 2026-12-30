// Cuts the filmed movements into one sheet per character. Usage: node tools/build-art.mjs [character...]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { CLIPS } from './clips.mjs';
import { CUTS } from './cuts.mjs';
import { ROOT } from './fal.mjs';
import { findCycle, framesOf } from './lib/cycle.mjs';
import { keyFile, keyOut } from './lib/key.mjs';
import { packPages } from './lib/pack.mjs';

const [W, H] = [1280, 720];
const FPS = 24;
/** Stored pixels for each pixel of the 1280x720 stage: sharp in 1080p. */
const DENSITY = 1.5;
const SHEET = 2048;
const OUT = join(ROOT, 'public', 'art');
const DATA = join(ROOT, 'src', 'data', 'art.json');
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const round = (v) => Math.round(v * 10) / 10;

/** Dust of the compression and lone specks at the border would make a frame bigger than its drawing. */
async function cutFrame(rgb, key, scale, density) {
  const raw = keyOut(rgb, W, H, 3, key);
  const { data, info } = await sharp(raw, { raw: { width: W, height: H, channels: 4 } }).trim({ background: '#00000000', threshold: 60 }).png().toBuffer({ resolveWithObject: true });
  const [left, top] = [-(info.trimOffsetLeft ?? 0), -(info.trimOffsetTop ?? 0)];
  const image = await sharp(data).resize({ width: Math.max(1, Math.round(info.width * scale * density)) }).png().toBuffer({ resolveWithObject: true });
  return { image: image.data, w: image.info.width, h: image.info.height, left, top };
}

async function cutAnim(name, who, anim) {
  const clip = CLIPS[anim.clip];
  const film = framesOf(join(ROOT, 'art-src', 'motion', `${anim.clip}.mp4`));
  const scale = (anim.tall ?? who.tall) / clip.height;
  let numbers = anim.frames;
  if (anim.cycle) {
    const found = findCycle(film, { left: 240, top: 60, width: 800, height: 620 }, anim.cycle);
    numbers = Array.from({ length: Math.round(found.length / anim.every) }, (_, i) => found.start + Math.round((i * found.length) / Math.round(found.length / anim.every)));
    console.log(`${name}: cycle of ${found.length} frames from ${found.start}, score ${found.score.toFixed(2)}`);
  }
  const anchor = { x: anim.x ?? clip.x, y: clip.floor ?? clip.y - clip.height / 2 + clip.height * (anim.middle ?? who.middle) };
  const frames = await Promise.all(numbers.filter((n) => n < film.length).map(async (n, i) => {
    const f = await cutFrame(film[n], clip.key, scale, anim.density ?? DENSITY);
    return { name: `${name}-${i}`, anim: name, i, image: f.image, w: f.w, h: f.h, ox: round((f.left - anchor.x) * scale), oy: round((f.top - anchor.y) * scale), t: (n - numbers[0]) / FPS };
  }));
  const end = anim.cycle ? (numbers.length * anim.every) / FPS : frames.at(-1).t + (anim.loop ? frames[1].t : 0.1);
  return { frames, end: Math.round(end * 1000) / 1000, loop: Boolean(anim.loop || anim.cycle) };
}

async function build(id, who) {
  const names = Object.keys(who.anims);
  const cut = await Promise.all(names.map((n) => cutAnim(n, who, who.anims[n])));
  const { placed, heights } = packPages(cut.flatMap((c) => c.frames), SHEET, 3);
  await Promise.all(heights.map((height, page) => sharp({ create: { width: SHEET, height, channels: 4, background: '#00000000' } })
    .composite(placed.filter((p) => p.page === page).map((p) => ({ input: p.image, left: p.x, top: p.y }))).webp({ quality: 88, alphaQuality: 92 }).toFile(join(OUT, `${id}-${page}.webp`))));
  console.log(`${id}: ${placed.length} frames, ${heights.length} pages, ${Math.round((SHEET * heights.reduce((a, h) => a + h) * 4) / 2 ** 20)} MB in memory`);
  return Object.fromEntries(names.map((n, k) => [n, {
    end: cut[k].end, loop: cut[k].loop, density: who.anims[n].density ?? DENSITY,
    frames: placed.filter((p) => p.anim === n).sort((a, b) => a.i - b.i).map((p) => [p.page, p.x, p.y, p.w, p.h, p.ox, p.oy, Math.round(p.t * 1000) / 1000]),
  }]));
}

/** The part of each ground picture that is used: where it starts from the top, and from side to side. No leaf or stone may touch a side, because the pieces are mirrored. The last word says that the top is a straight edge and nothing is cut out. */
const FRUITS = ['laranja', 'melancia', 'maca', 'abacaxi', 'coco', 'melao', 'mamao'];
const PLACES = { italia: [0.43, 0, 1], rio: [0.2, 0.185, 0.632], franca: [0.505, 0, 1], novayork: [0.43, 0, 1], favela: [0.52, 0, 1, true], saofrancisco: [0.52, 0, 1, true] };

/** Pictures that do not move: places, grounds, faces and slingshot. */
async function stills() {
  const raw = (n) => join(ROOT, 'art-src', 'raw', `${n}.png`);
  await Promise.all(['italia', 'rio', 'franca', 'novayork', 'favela', 'saofrancisco'].map((n) => sharp(raw(`lugar-${n}`)).resize({ width: 2100 }).webp({ quality: 88 }).toFile(join(OUT, `lugar-${n}.webp`))));
  for (const [n, [top, from, to, whole]] of Object.entries(PLACES)) {
    const { data, info } = await sharp(raw(`solo-${n}`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const y = Math.round(info.height * top);
    const cut = whole ? await sharp(data, { raw: info }).ensureAlpha().raw().toBuffer() : keyOut(data, info.width, info.height, 3, 'magenta', { onlyTop: true, plants: true });
    const strip = await sharp(cut, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: Math.round(info.width * from), top: y, width: Math.round(info.width * (to - from)), height: info.height - y }).png().toBuffer();
    await sharp(strip).resize({ height: 465 }).webp({ quality: 88 }).toFile(join(OUT, `solo-${n}.webp`));
  }
  await Promise.all(Object.entries(CUTS).filter(([id]) => FRUITS.includes(id)).map(async ([id, c]) => {
    const face = await keyFile(raw(`${id}-parada`), c.key);
    await sharp(face.data).resize({ height: 640 }).webp({ quality: 88 }).toFile(join(OUT, `rosto-${id}.webp`));
  }));
  const sling = await keyFile(raw('estilingue-limpo'), 'magenta');
  await sharp(sling.data).resize({ height: 480 }).webp({ quality: 90 }).toFile(join(OUT, 'estilingue.webp'));
}

/** Small pictures for the map. They have their own files because the map frees them while a stage loads the big ones. */
async function map() {
  await Promise.all([...Object.keys(PLACES).map((n) => [`lugar-${n}`, n, 800]), ['c-canhao', 'fabrica', 1280]].map(([from, to, width]) => sharp(join(ROOT, 'art-src', 'raw', `${from}.png`)).resize({ width }).webp({ quality: 84 }).toFile(join(OUT, `mapa-${to}.webp`))));
}

/** The pictures of the last stage: the ground from three heights with soft borders, the cloud and the ends. */
async function dive() {
  const raw = (n) => join(ROOT, 'art-src', 'raw', `${n}.png`);
  const SIDES = [3072, 3072, 2048];
  await Promise.all(['queda-fora', 'queda-meio', 'queda-perto'].map(async (n, i) => {
    const side = SIDES[i];
    // Kept apart from the mask: sharp takes the alpha away at the end of a chain, whatever its order.
    const picture = sharp(await sharp(raw(n)).resize(side, side).removeAlpha().png().toBuffer());
    if (!i) return picture.webp({ quality: 80 }).toFile(join(OUT, `mata-${i}.webp`));
    const soft = Buffer.from(`<svg width="${side}" height="${side}"><defs><radialGradient id="g"><stop offset="0.72" stop-color="#fff"/><stop offset="0.98" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    return sharp(await picture.ensureAlpha().composite([{ input: soft, blend: 'dest-in' }]).png().toBuffer()).webp({ quality: 82 }).toFile(join(OUT, `mata-${i}.webp`));
  }));
  // The cloud was drawn on black: how bright it is says how solid it is.
  const { data, info } = await sharp(raw('nuvem')).resize(768, 768).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cloud = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0; p < info.width * info.height; p++) {
    const light = Math.max(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]);
    const a = Math.min(1, Math.max(0, (light - 14) / 130));
    for (let c = 0; c < 3; c++) cloud[p * 4 + c] = a ? Math.min(255, 70 + light * 0.82) : 255;
    cloud[p * 4 + 3] = Math.round(a * 255);
  }
  await sharp(cloud, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 85 }).toFile(join(OUT, 'nuvem.webp'));
  await Promise.all([['fim-queda-limpo', 'fim-queda'], ['f-festa-time', 'fim-festa']].map(([from, to]) => sharp(raw(from)).resize({ width: 1920 }).webp({ quality: 86 }).toFile(join(OUT, `${to}.webp`))));
}

const list = Object.entries(CUTS).filter(([id]) => !only.length || only.includes(id));
const made = {};
// One at a time: a film takes 400 MB while it is open.
for (const [id, who] of list) made[id] = await build(id, who);
if (!only.length || only.includes('lugares')) await stills();
if (!only.length || only.includes('mapa')) await map();
if (!only.length || only.includes('final')) await dive();
// The file is read again here, so two runs for different characters can work at the same time.
const before = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : {};
writeFileSync(DATA, `${JSON.stringify({ ...before, ...made })}\n`);
