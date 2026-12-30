// Captions of the films: words as a picture, because this ffmpeg cannot draw text.
import sharp from 'sharp';

export const [W, H] = [1920, 1080];
const escape = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
/** A caption as a picture: small at the bottom, or big in the upper part. */
export async function caption(words, big, path) {
  const size = big ? 92 : 46;
  const y = big ? 170 : H - 74;
  const style = `font-family="Trebuchet MS, Arial" font-weight="900" font-size="${size}" text-anchor="middle"`;
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><text x="960" y="${y}" ${style} fill="${big ? '#fff4d6' : '#ffffff'}" stroke="#2a0f04" stroke-width="${big ? 16 : 9}" stroke-linejoin="round" paint-order="stroke">${escape(words)}</text></svg>`)).png().toFile(path);
}
