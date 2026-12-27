// Takes a drawn body off its paper.
import sharp from 'sharp';
import { fillEnclosedWhite, floodBackground, matte } from './matte.mjs';
import { keepMain } from './pieces.mjs';

/** Centre of the body, without the red scarf that would pull it backwards. */
export async function centre(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let [sx, sy, n] = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128 || (data[i] > 90 && data[i] > data[i + 1] * 1.9)) continue;
    const p = i / 4;
    sx += p % info.width;
    sy += Math.floor(p / info.width);
    n++;
  }
  return n ? { x: sx / n / info.width, y: sy / n / info.height } : { x: 0.5, y: 0.5 };
}

/** Clears the soft shadow some drawings carry on the floor: grey, neither ink nor colour, near the feet. */
function withoutShadow(rgb, width, height) {
  const out = Buffer.from(rgb);
  for (let p = Math.floor(height * 0.7) * width; p < width * height; p++) {
    const [r, g, b] = [out[p * 3], out[p * 3 + 1], out[p * 3 + 2]];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 16 && Math.min(r, g, b) > 88) out.fill(255, p * 3, p * 3 + 3);
  }
  return out;
}

/** One box of a frame of a clip without its paper, trimmed. `left` and `top` say where it was in the box. */
export async function lift(frame, area, { shadow = false, enclosed = 120, loose = false } = {}) {
  const { width, height } = area;
  const box = await sharp(frame, { raw: { width: 1280, height: 720, channels: 3 } }).extract(area).raw().toBuffer();
  const rgba = await sharp(shadow ? withoutShadow(box, width, height) : box, { raw: { width, height, channels: 3 } }).ensureAlpha().raw().toBuffer();
  const back = floodBackground(rgba, width, height);
  fillEnclosedWhite(rgba, width, height, back, enclosed);
  const clear = Buffer.from(matte(rgba, width, height, back).buffer);
  // `loose` keeps what flies apart from the body, such as a lantern.
  const main = loose ? clear : Buffer.from(keepMain(clear, width, height, 3));
  const out = await sharp(main, { raw: { width, height, channels: 4 } }).png().toBuffer();
  const { data, info } = await sharp(out).trim({ background: '#00000000', threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  // sharp gives how far the picture was trimmed as negative offsets.
  return { data, left: -info.trimOffsetLeft, top: -info.trimOffsetTop, w: info.width, h: info.height };
}
