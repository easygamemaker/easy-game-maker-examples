// Cuts the title, the words and the buttons into one sheet, and saves the opening and ending pictures. Usage: node tools/build-ui.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { keyFile } from './lib/key.mjs';
import { packPages } from './lib/pack.mjs';

const raw = (n) => join(ROOT, 'art-src', 'raw', `${n}.png`);
const OUT = join(ROOT, 'public', 'art');
const SHEET = 2048;
const BUTTONS = ['jogar', 'repetir', 'proxima', 'casa', 'pausa', 'som', 'mudo', 'estrela'];

/** Islands of a cut picture, as boxes. Bits closer than `near` pixels count as one. */
async function islands(png, near) {
  const { data, info } = await sharp(png).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const cell = near;
  const [cw, ch] = [Math.ceil(info.width / cell), Math.ceil(info.height / cell)];
  const full = new Uint8Array(cw * ch);
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * info.channels] > 90) full[Math.floor(y / cell) * cw + Math.floor(x / cell)] = 1;
  const boxes = [];
  for (let s = 0; s < full.length; s++) {
    if (!full[s]) continue;
    const box = { x0: cw, y0: ch, x1: 0, y1: 0, n: 0 };
    const todo = [s]; full[s] = 0;
    while (todo.length) {
      const p = todo.pop(); const [x, y] = [p % cw, Math.floor(p / cw)];
      box.n++; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < cw && b < ch && full[b * cw + a]) { full[b * cw + a] = 0; todo.push(b * cw + a); }
    }
    const left = box.x0 * cell; const top = box.y0 * cell;
    boxes.push({ left, top, width: Math.min(info.width, (box.x1 + 1) * cell) - left, height: Math.min(info.height, (box.y1 + 1) * cell) - top });
  }
  return boxes.filter((b) => b.width * b.height > 900);
}
const union = (list) => { const l = Math.min(...list.map((b) => b.left)); const t = Math.min(...list.map((b) => b.top)); return { left: l, top: t, width: Math.max(...list.map((b) => b.left + b.width)) - l, height: Math.max(...list.map((b) => b.top + b.height)) - t }; };

/** One picture per piece: only its own islands, so a neighbour never shows in the corner. */
async function piece(png, list, name, height) {
  const box = union(list);
  const canvas = sharp({ create: { width: box.width, height: box.height, channels: 4, background: '#00000000' } })
    .composite(await Promise.all(list.map(async (b) => ({ input: await sharp(png).extract(b).png().toBuffer(), left: b.left - box.left, top: b.top - box.top }))));
  const { data, info } = await sharp(await canvas.png().toBuffer()).resize({ height }).png().toBuffer({ resolveWithObject: true });
  return { name, image: data, w: info.width, h: info.height };
}

/** `skip` lines at the top are left out. */
async function words(file, names, skip) {
  const { data: png } = await keyFile(raw(file), 'magenta');
  const { height } = await sharp(png).metadata();
  const letters = await islands(png, 4);
  // Tall letters mark the lines; accents and dots join the nearest line under them.
  const big = letters.filter((b) => b.height > height * 0.055).sort((a, b) => a.top + a.height - b.top - b.height);
  const lines = [];
  for (const b of big) { const last = lines.at(-1); const base = b.top + b.height; if (last && base - last.base < height * 0.06) { last.list.push(b); last.base = Math.max(last.base, base); } else lines.push({ base, list: [b] }); }
  if (lines.length !== names.length + skip) throw new Error(`${file}: found ${lines.length} lines of words`);
  for (const b of letters.filter((l) => !big.includes(l))) (lines.find((l) => l.base >= b.top + b.height - 8) ?? lines.at(-1)).list.push(b);
  return Promise.all(lines.slice(skip).map((l, i) => piece(png, l.list, names[i], 180)));
}

/** Things in rows of `across`, named in reading order. */
async function things(file, names, across) {
  const { data: png } = await keyFile(raw(file), 'magenta');
  const list = await islands(png, 4);
  const big = list.filter((b) => b.width > 100 && b.height > 100).sort((a, b) => a.top - b.top);
  if (big.length !== names.length) throw new Error(`${file}: found ${big.length} things`);
  const rows = [big.slice(0, across), big.slice(across)].flatMap((r) => r.sort((a, b) => a.left - b.left));
  return Promise.all(rows.map((b, i) => piece(png, [b], names[i], 200)));
}

const title = await keyFile(raw('logo'), 'magenta');
const logo = await sharp(title.data).trim({ background: '#00000000', threshold: 10 }).resize({ height: 700 }).png().toBuffer({ resolveWithObject: true });
const parts = [{ name: 'logo', image: logo.data, w: logo.info.width, h: logo.info.height }, ...await words('largada', ['pronto', 'ja'], 0), ...await words('letreiros', ['muitobem', 'arrasou', 'perfeito', 'venceram'], 1), ...await things('botoes', BUTTONS, 4), ...await things('pecas', ['vazio', 'cadeado', 'semente'], 3)];
const { placed, heights } = packPages(parts, SHEET, 4);
if (heights.length > 1) throw new Error('the interface does not fit one sheet');
await sharp({ create: { width: SHEET, height: heights[0], channels: 4, background: '#00000000' } }).composite(placed.map((p) => ({ input: p.image, left: p.x, top: p.y }))).webp({ quality: 92 }).toFile(join(OUT, 'ui.webp'));
writeFileSync(join(ROOT, 'src', 'data', 'ui.json'), `${JSON.stringify(Object.fromEntries(placed.map((p) => [p.name, [p.x, p.y, p.w, p.h]])))}\n`);
for (const n of ['capa-inicio', 'fim-vitoria', 'fim-derrota']) await sharp(raw(n)).resize({ width: 1920, height: 1080, fit: 'cover' }).webp({ quality: 86 }).toFile(join(OUT, `${n}.webp`));
console.log(placed.map((p) => `${p.name} ${p.w}x${p.h}`).join(', '), heights);
