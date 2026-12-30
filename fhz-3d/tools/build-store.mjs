// Cover, icon and favicon of the page of the game. Usage: node tools/build-store.mjs
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { keyFile } from './lib/key.mjs';

const raw = (n) => join(ROOT, 'art-src', 'raw', `${n}.png`);
await sharp(raw('loja-capa')).resize(1600, 1200, { fit: 'cover' }).jpeg({ quality: 86, mozjpeg: true }).toFile(join(ROOT, 'store', 'cover.jpg'));

const SIDE = 512;
const rays = Array.from({ length: 12 }, (_, i) => `<path d="M256 256 L${256 + 420 * Math.cos((i * Math.PI) / 6)} ${256 + 420 * Math.sin((i * Math.PI) / 6)} L${256 + 420 * Math.cos(((i + 0.5) * Math.PI) / 6)} ${256 + 420 * Math.sin(((i + 0.5) * Math.PI) / 6)} Z" fill="#b7f04a" opacity="0.55"/>`).join('');
const back = Buffer.from(`<svg width="${SIDE}" height="${SIDE}"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff6c2"/><stop offset="1" stop-color="#3f9a22"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>${rays}</svg>`);
const face = await sharp((await keyFile(raw('laranja-parada'), 'magenta')).data).trim({ background: '#00000000', threshold: 10 }).resize({ height: 452, width: 452, fit: 'inside' }).png().toBuffer();
const icon = await sharp(back).composite([{ input: face, gravity: 'centre' }]).png().toBuffer();
await sharp(icon).toFile(join(ROOT, 'store', 'icon.png'));
await sharp(icon).resize(128).png({ palette: true }).toFile(join(ROOT, 'public', 'icon.png'));
