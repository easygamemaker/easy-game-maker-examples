// Cuts separate drawings out of a sheet with a white background.
import sharp from 'sharp';
import { fillEnclosedWhite, findBlobs, floodBackground, matte } from './matte.mjs';

/** Clears everything in a crop that is not joined to its biggest drawing (parts of neighbours). */
export function keepMain(px, w, h, gap) {
  const label = new Int32Array(w * h);
  const areas = [0];
  for (let s = 0; s < w * h; s++) {
    if (label[s] || px[s * 4 + 3] <= 40) continue;
    const id = areas.length;
    const queue = [s];
    label[s] = id;
    let area = 0;
    while (queue.length) {
      const p = queue.pop();
      area++;
      const x = p % w, y = (p - x) / w;
      for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!label[q] && px[q * 4 + 3] > 40) { label[q] = id; queue.push(q); }
      }
    }
    areas.push(area);
  }
  const main = areas.indexOf(Math.max(...areas));
  for (let p = 0; p < w * h; p++) if (label[p] !== main) px[p * 4 + 3] = label[p] ? 0 : Math.min(px[p * 4 + 3], 40);
  return px;
}

/** Paints white over the lines some sheets come with between their cells. */
function eraseGrid(px, w, h, [cols, rows]) {
  const HALF = 9;
  const clear = (x0, x1, y0, y1) => { for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) px.fill(255, (y * w + x) * 4, (y * w + x) * 4 + 3); };
  for (let i = 0; i <= cols; i++) clear(Math.round((i * w) / cols) - HALF, Math.round((i * w) / cols) + HALF, 0, h);
  for (let j = 0; j <= rows; j++) clear(0, w, Math.round((j * h) / rows) - HALF, Math.round((j * h) / rows) + HALF);
}

/** Transparent pieces of a sheet in reading order: `{ minX, minY, w, h, image }`. */
export async function cutPieces(path, { gap = 10, minArea = 4000, enclosed = 120, loose = false, grid } = {}) {
  const { data, info } = await sharp(path).removeAlpha().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [w, h] = [info.width, info.height];
  if (grid) eraseGrid(data, w, h, grid);
  const bg = floodBackground(data, w, h);
  if (enclosed) fillEnclosedWhite(data, w, h, bg, enclosed);
  const clear = Buffer.from(matte(data, w, h, bg).buffer);
  const raw = { raw: { width: w, height: h, channels: 4 } };
  /** Loose drawings, such as drops, are many parts by nature and stay whole. */
  const trimNeighbours = (px, box) => (loose ? px : keepMain(px, box.width, box.height, 3));
  return Promise.all(findBlobs(clear, w, h, gap, minArea)
    .sort((a, b) => Math.round((a.maxY - b.maxY) / (h / 3)) || a.minX - b.minX)
    .map(async (b) => {
      const box = { left: b.minX, top: b.minY, width: b.maxX - b.minX + 1, height: b.maxY - b.minY + 1 };
      return { minX: b.minX, minY: b.minY, w: box.width, h: box.height, image: await sharp(trimNeighbours(await sharp(clear, raw).extract(box).raw().toBuffer(), box),
        { raw: { width: box.width, height: box.height, channels: 4 } }).png().toBuffer() };
    }));
}
