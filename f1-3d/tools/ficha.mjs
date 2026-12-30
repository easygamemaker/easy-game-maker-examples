// Corta a ficha (frente, lado, costas) em três quadrados. O fundo tem degradê, então os cortes são fixos.
import { join } from 'node:path';
import sharp from 'sharp';
const CORTES = [['frente', 60, 1118], ['lado', 1160, 1630], ['costas', 1640, 2700]];
export const recortar = (arquivo, pasta, nome) => Promise.all(CORTES.map(async ([v, a, b]) => {
  const destino = join(pasta, `${nome}-${v}.png`), f = await sharp(arquivo).extract({ left: a, top: 0, width: b - a, height: 1536 }).toBuffer();
  await sharp(f).resize({ width: 1400, height: 1400, fit: 'contain', background: '#969696' }).png().toFile(destino); return destino;
}));
