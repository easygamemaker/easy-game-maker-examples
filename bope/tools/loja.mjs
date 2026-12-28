// Monta store/ (capa, ícone e capturas do Play) e o ícone da aba. Antes: gerar.mjs loja, filmar.mjs e fotografar.mjs em 1920x1080 (dia/ com TURNO=2 e noite/ com TURNO=3).
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
const [VER, FOTOS] = ['tools/.cache/ver', 'tools/.cache/fotos/loja'];
mkdirSync('store', { recursive: true });
/** O gerador desenhou uma etiqueta na caixa-d'água e outra no capacete: some com as duas. */
const ETIQUETAS = [{ left: 325, top: 1090, width: 75, height: 65 }, { left: 1828, top: 350, width: 62, height: 58 }];
const capa = sharp(`${VER}/loja-capa.png`);
const tapadas = await Promise.all(ETIQUETAS.map(async (r) => {
  // A cor vem da faixa logo acima da etiqueta, esticada por cima dela.
  const cor = await capa.clone().extract({ ...r, top: r.top - 14, height: 12 }).resize(r.width, r.height, { fit: 'fill' }).blur(4).png().toBuffer();
  const borda = Buffer.from(`<svg width="${r.width}" height="${r.height}"><defs><filter id="f"><feGaussianBlur stdDeviation="4"/></filter></defs><rect x="9" y="9" width="${r.width - 18}" height="${r.height - 18}" fill="#fff" filter="url(#f)"/></svg>`);
  return { input: await sharp(cor).ensureAlpha().composite([{ input: borda, blend: 'dest-in' }]).png().toBuffer(), left: r.left, top: r.top };
}));
const limpa = await capa.composite(tapadas).png().toBuffer();
await sharp(limpa).resize(1600, 1200, { fit: 'cover' }).jpeg({ quality: 86 }).toFile('store/cover.jpg');
const icone = sharp(`${VER}/loja-icone.png`).extract({ left: 240, top: 20, width: 1560, height: 1560 });
await icone.clone().resize(512).png().toFile('store/icon.png');
await icone.clone().resize(64).png().toFile('public/icone.png');
const CAPTURAS = ['filme/quadros/064', 'filme/quadros/034', 'escada-5', 'filme/quadros/008', 'dia/praca-5', 'noite/retrato-5'];
await Promise.all(CAPTURAS.map((n, i) => sharp(`${FOTOS}/${n}.jpg`).jpeg({ quality: 88 }).toFile(`store/screenshot-${i + 1}.jpg`)));
