// Finds the repeating cycle of a character filmed walking on the spot, and how far a planted foot travels.
import { execFileSync } from 'node:child_process';

const [W, H] = [1280, 720];

/** Every frame of a clip as raw RGB. */
export function framesOf(path) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 2 ** 30 });
  const size = W * H * 3;
  return Array.from({ length: Math.floor(raw.length / size) }, (_, i) => raw.subarray(i * size, (i + 1) * size));
}

/** One box of a frame in grey, at a quarter of the size. */
function small(frame, box) {
  const [w, h] = [box.width >> 2, box.height >> 2];
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = ((box.top + y * 4) * W + box.left + x * 4) * 3;
    out[y * w + x] = (frame[p] + frame[p + 1] + frame[p + 2]) / 3;
  }
  return { out, w, h };
}

const difference = (a, b, from) => {
  let sum = 0;
  for (let i = from; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / (a.length - from);
};

/** Best `start` and `length`, in frames, of a loop whose end meets its start. Only the legs are compared. */
export function findCycle(frames, box, [min, max], skip = 14) {
  const views = frames.map((f) => small(f, box));
  const legs = Math.floor(views[0].h * 0.55) * views[0].w;
  let best = { score: Infinity };
  for (let length = min; length <= max; length++) {
    for (let start = skip; start + length + 1 < frames.length; start++) {
      const score = difference(views[start].out, views[start + length].out, legs)
        + difference(views[start + 1].out, views[start + length + 1].out, legs);
      if (score < best.score) best = { score, start, length };
    }
  }
  return best;
}

/** Pixels the ground moves back per cycle, from the shoes that stand on the floor. */
export function strideOf(frames, box, { start, length }) {
  const band = (f) => {
    const cols = new Uint16Array(box.width);
    let floor = 0;
    for (let y = box.height - 1; y > 0 && !floor; y--) {
      let dark = 0;
      for (let x = 0; x < box.width; x++) if (f[((box.top + y) * W + box.left + x) * 3] < 70) dark++;
      if (dark > 6) floor = y;
    }
    for (let y = floor - 12; y <= floor; y++) for (let x = 0; x < box.width; x++) if (f[((box.top + y) * W + box.left + x) * 3] < 90) cols[x]++;
    return cols;
  };
  const shifts = [];
  for (let i = start; i < start + length; i++) {
    const [a, b] = [band(frames[i]), band(frames[i + 1])];
    let best = { score: -1, shift: 0 };
    for (let shift = 0; shift <= 130; shift++) {
      let score = 0;
      for (let x = shift; x < box.width; x++) score += Math.min(a[x], b[x - shift]);
      if (score > best.score) best = { score, shift };
    }
    shifts.push(best.shift);
  }
  const sorted = [...shifts].sort((a, b) => a - b);
  return { stride: sorted[Math.floor(sorted.length / 2)] * length, shifts };
}
