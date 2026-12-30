// How far the planted foot of a walking zombie slides back per second, in pixels of the stage. Usage: node tools/stride.mjs <character> [anim]
import { join } from 'node:path';
import { CLIPS } from './clips.mjs';
import { CUTS } from './cuts.mjs';
import { ROOT } from './fal.mjs';
import { findCycle, framesOf } from './lib/cycle.mjs';
import { keyOut } from './lib/key.mjs';

const [id, name = 'andar'] = process.argv.slice(2);
const anim = CUTS[id].anims[name];
const clip = CLIPS[anim.clip];
const film = framesOf(join(ROOT, 'art-src', 'motion', `${anim.clip}.mp4`));
const { start, length } = findCycle(film, { left: 240, top: 60, width: 800, height: 620 }, anim.cycle);
const [W, H, BAND] = [1280, 720, 16];
/** Columns with a shoe on the ground. */
const soles = (f) => {
  const a = keyOut(f, W, H, 3, clip.key);
  const cols = new Uint16Array(W);
  for (let y = clip.floor - BAND; y < clip.floor + 6; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 128) cols[x]++;
  return cols;
};
const rows = Array.from({ length: length + 1 }, (_, i) => soles(film[start + i]));
const shifts = rows.slice(1).map((b, i) => {
  let best = { score: -1, shift: 0 };
  for (let shift = -4; shift <= 60; shift++) {
    let score = 0;
    for (let x = 0; x < W; x++) score += Math.min(rows[i][x], b[x + shift] ?? 0);
    if (score > best.score) best = { score, shift };
  }
  return best.shift;
});
const sorted = [...shifts].sort((a, b) => a - b);
const median = sorted[sorted.length >> 1];
console.log(`${id} ${name}: cycle ${length}, foot moves ${shifts.join(' ')}; median ${median} px per frame = ${(median * 24 * CUTS[id].tall / clip.height).toFixed(1)} px/s on the stage`);
