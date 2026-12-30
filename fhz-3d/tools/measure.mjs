// Says where things happen in a clip: the size of the drawing in every frame. Usage: node tools/measure.mjs <clip>...
import { join } from 'node:path';
import { CLIPS } from './clips.mjs';
import { ROOT } from './fal.mjs';
import { framesOf } from './lib/cycle.mjs';

const [W, H] = [1280, 720];
const STRENGTH = { magenta: (r, g, b) => Math.min(r, b) - g, green: (r, g, b) => g - Math.max(r, b), blue: (r, g, b) => b - Math.max(r, g) };
for (const name of process.argv.slice(2)) {
  const key = STRENGTH[CLIPS[name].key];
  const sizes = framesOf(join(ROOT, 'art-src', 'motion', `${name}.mp4`)).map((f) => {
    let [n, x0, x1, y0, y1] = [0, W, 0, H, 0];
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
      const p = (y * W + x) * 3;
      if (key(f[p], f[p + 1], f[p + 2]) < 110) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return { n, w: x1 - x0, h: y1 - y0, y1 };
  });
  const first = sizes[0].w;
  const boom = sizes.findIndex((s, i) => i > 5 && s.w > first * 1.45);
  console.log(`${name}: ${sizes.length} frames, first wide frame ${boom}, bottom at the end ${sizes.at(-1).y1}\n  ${sizes.filter((_, i) => i % 4 === 0).map((s, i) => `${i * 4}:${s.w}x${s.h}`).join(' ')}`);
}
