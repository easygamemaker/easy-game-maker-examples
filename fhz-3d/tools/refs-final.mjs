// Enlarges the middle of one picture of the ground, to be drawn again from closer. Usage: node tools/refs-final.mjs meio|perto
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { FAR, NEAR } from './lib/levels.mjs';

const STEPS = { meio: ['queda-fora', FAR], perto: ['queda-meio', NEAR] };
const step = STEPS[process.argv[2]];
if (!step) throw new Error(`use: ${Object.keys(STEPS).join(', ')}`);
const from = join(ROOT, 'art-src', 'raw', `${step[0]}.png`);
const { width } = await sharp(from).metadata();
const part = Math.round(width / step[1]);
const at = Math.round((width - part) / 2);
await sharp(from).extract({ left: at, top: at, width: part, height: part }).resize(2048, 2048).png().toFile(join(ROOT, 'art-src', 'refs', `queda-${process.argv[2]}.png`));
