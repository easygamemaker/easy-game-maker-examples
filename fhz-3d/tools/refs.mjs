// Enlarges the drawings of the 2013 game into reference boards. Usage: node tools/refs.mjs <folder of fhz/public/assets/images>
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';

const [from] = process.argv.slice(2);
if (!from) throw new Error('give the folder with the original images');
const OUT = join(ROOT, 'art-src', 'refs');
mkdirSync(OUT, { recursive: true });
const CELL = 640;
const nth = (dir, share) => {
  const files = readdirSync(join(from, dir)).filter((f) => f.endsWith('.png')).sort();
  return join(dir, files[Math.min(files.length - 1, Math.floor(files.length * share))]);
};
const Z = 'personagens/zumbis/zumbi_';
const F = 'personagens/frutas/';
const zombie = (id) => [nth(`${Z}${id}/normal`, 0), nth(`${Z}${id}/normal`, 0.5)];
const BOARDS = {
  normal: [...zombie('normal'), 'menuprincipal/new/zumbi.fw.png'],
  velho: [...zombie('velho')], gordo: [...zombie('gordao')], kid: [...zombie('kid')], mulher: [...zombie('mulher')], fortao: [...zombie('fortao')],
  laranja: ['especial/laranja.png', nth(`${F}laranja/noar`, 0)],
  maca: [nth(`${F}maca/maca_normal`, 0), 'especial/maca.png'],
  melancia: [nth(`${F}melancia/normal`, 0), 'especial/melancia.png', nth(`${F}melancia/especial`, 0.5)],
  abacaxy: [nth(`${F}abacaxy/normal`, 0), 'especial/abacaxy.png', nth(`${F}abacaxy/especial`, 0.5)],
  coco: [nth(`${F}coco/normal`, 0), 'especial/coco.png'],
  melao: [nth(`${F}melao/normal`, 0), nth(`${F}melao/noar`, 0)],
  mamao: [nth(`${F}mamao/normal`, 0)],
  estilingue: ['objetos/catapulta_direita.png', 'objetos/catapulta_esquerda.png'],
};
await Promise.all(Object.entries(BOARDS).map(async ([name, files]) => {
  const cells = await Promise.all(files.map((f) => sharp(join(from, f)).resize(CELL - 40, CELL - 40, { fit: 'contain', background: '#00000000', kernel: 'lanczos3' }).png().toBuffer()));
  await sharp({ create: { width: CELL * files.length, height: CELL, channels: 3, background: '#e8e8e8' } })
    .composite(cells.map((input, i) => ({ input, left: i * CELL + 20, top: 20 }))).png().toFile(join(OUT, `${name}.png`));
}));
await Promise.all(Object.entries({ italia: 'italy2', rio: 'rio', franca: 'france', novayork: 'new york', favela: 'favela', saofrancisco: 'san-francisco' })
  .map(([name, file]) => sharp(join(from, 'levels', `${file}.fw.png`)).resize({ width: 2272 }).flatten({ background: '#888888' }).png().toFile(join(OUT, `lugar-${name}.png`))));
