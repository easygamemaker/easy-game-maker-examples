// Prepara as texturas do jogo a partir das imagens geradas: tira manchas, recorta folhas e grava WebP. Uso: node tools/texturas.mjs
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { CACHE, RAIZ } from './fal.mjs';
const VER = join(CACHE, 'ver'), OUT = join(RAIZ, 'public', 'tex'), mapa = (n, k) => join(CACHE, readdirSync(CACHE).find((d) => d.startsWith(`mapas-${n}-`)), k);
/** Divide cada coluna e linha larga pela própria média: some a mancha, fica o grão. */
async function plana(n, lado) {
  const { data, info } = await sharp(join(VER, `${n}.png`)).resize(lado, lado).removeAlpha().raw().toBuffer({ resolveWithObject: true }), N = info.width, med = [0, 0, 0], col = Array.from({ length: 3 }, () => new Float64Array(N)), lin = Array.from({ length: 3 }, () => new Float64Array(N));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 3; k++) { const v = data[(y * N + x) * 3 + k]; col[k][x] += v / N; lin[k][y] += v / N; med[k] += v / N / N; }
  const liso = (a, r) => a.map((_, i) => { let s = 0; for (let d = -r; d <= r; d++) s += a[(i + d + N) % N]; return s / (2 * r + 1); }), c = col.map((a) => liso(a, 8)), l = lin.map((a) => liso(a, 8)), o = Buffer.alloc(data.length);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 3; k++) { const i = (y * N + x) * 3 + k; o[i] = Math.max(0, Math.min(255, (data[i] * med[k] * med[k]) / (c[k][x] * l[k][y]))); }
  await sharp(o, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 82 }).toFile(join(OUT, `${n}.webp`));
}
async function recorta() {
  const N = 1024, M = N / 2, o = Buffer.alloc(N * N * 4), src = sharp(join(VER, 'folhas.png')), { width: W } = await src.metadata(), q = W / 2, folga = Math.round(q * 0.02);
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const d = await sharp(join(VER, 'folhas.png')).extract({ left: Math.round(a * q) + folga, top: Math.round(b * q) + folga, width: Math.round(q) - 2 * folga, height: Math.round(q) - 2 * folga }).resize(M, M).removeAlpha().raw().toBuffer();
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const i = (y * M + x) * 3, [r, g, bb] = [d[i], d[i + 1], d[i + 2]], roxo = Math.min(r, bb) - g, j = ((b * M + y) * N + a * M + x) * 4, al = Math.max(0, Math.min(1, 1 - (roxo - 4) / 60));
      // O roxo que vaza na borda vira verde; o fundo leva a cor média da folha, para não manchar de longe.
      const s = al < 0.98 ? [78, 98, 42] : [r, g, bb]; o[j] = s[0]; o[j + 1] = s[1]; o[j + 2] = s[2]; o[j + 3] = al * 255;
    }
  }
  // Canto branco e cheio, usado pelo tronco.
  for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) o.fill(255, (y * N + x) * 4, (y * N + x) * 4 + 4);
  await sharp(o, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 84, alphaQuality: 90 }).toFile(join(OUT, 'folhas.webp'));
}
/** Tira do relevo as ondas largas que viriam das manchas da foto. */
async function relevo(n) {
  const N = 1024, src = sharp(mapa(n, '00-normal.png')).resize(N, N).removeAlpha(), [d, b] = await Promise.all([src.clone().raw().toBuffer(), sharp(await src.clone().extend({ top: 64, bottom: 64, left: 64, right: 64, extendWith: 'repeat' }).png().toBuffer()).blur(16).extract({ left: 64, top: 64, width: N, height: N }).removeAlpha().raw().toBuffer()]);
  for (let i = 0; i < d.length; i += 3) for (const k of [0, 1]) d[i + k] = Math.max(0, Math.min(255, d[i + k] - b[i + k] + 128));
  await sharp(d, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 86 }).toFile(join(OUT, `${n}-relevo.webp`));
}
await Promise.all([plana('asfalto', 1024), plana('grama', 1024), recorta(),
  relevo('asfalto'), relevo('grama'), sharp(mapa('asfalto', '01-roughness.png')).resize(512, 512).webp({ quality: 80 }).toFile(join(OUT, 'asfalto-brilho.webp'))]);
/** Público recortado: tira o roxo da borda e enche o fundo com um tom neutro, para não manchar de longe. */
{
  const N = 1024, d = await sharp(join(VER, 'fileiras.png')).resize(N, N).removeAlpha().raw().toBuffer(), o = Buffer.alloc(N * N * 4);
  for (let i = 0; i < N * N; i++) { const [r, g, b] = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]], roxo = Math.max(0, Math.min(r, b) - g), a = Math.max(0, Math.min(1, 1 - (roxo - 24) / 90)), fundo = a < 0.35; o[i * 4] = fundo ? 120 : r - roxo * (a < 1 ? 1 : 0.5); o[i * 4 + 1] = fundo ? 112 : g; o[i * 4 + 2] = fundo ? 108 : b - roxo * (a < 1 ? 1 : 0.5); o[i * 4 + 3] = a * 255; }
  await sharp(o, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 82, alphaQuality: 90 }).toFile(join(OUT, 'publico.webp'));
}
/** Folhas de palmeira em pé, lado a lado, sem o roxo da borda. O canto de baixo à esquerda fica branco, para o tronco. */
{
  const N = 1024, d = await sharp(join(VER, 'palma.png')).resize(N, N).removeAlpha().raw().toBuffer(), o = Buffer.alloc(N * N * 4);
  for (let i = 0; i < N * N; i++) { const [r, g, b] = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]], roxo = Math.min(r, b) - g, a = Math.max(0, Math.min(1, 1 - (roxo - 8) / 110)), s = a < 0.9 ? [86, 104, 40] : [r, g, Math.min(b, g)]; o[i * 4] = s[0]; o[i * 4 + 1] = s[1]; o[i * 4 + 2] = s[2]; o[i * 4 + 3] = a * 255; }
  for (let y = N - 30; y < N; y++) for (let x = 0; x < 30; x++) o.fill(255, (y * N + x) * 4, (y * N + x) * 4 + 4);
  await sharp(o, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 84, alphaQuality: 90 }).toFile(join(OUT, 'palma.webp'));
}
/** Cada quarto da folha de fachadas vira uma textura própria, que se repete na parede. */
for (const [n, corte] of [['noite', [[0, 0], [1, 0], [0, 1], [1, 1]]], ['mar', [[0, 0], [1, 0], [0, 1], [1, 1]]]]) {
  const f = join(VER, `fachadas-${n}.png`), { width: W } = await sharp(f).metadata(), q = W / 2, borda = Math.round(q * 0.025);
  await Promise.all(corte.map(([a, b], k) => sharp(f).extract({ left: Math.round(a * q) + borda, top: Math.round(b * q) + borda, width: Math.round(q) - 2 * borda, height: Math.round(q) - 2 * borda }).resize(512, 512).webp({ quality: 80 }).toFile(join(OUT, `fachada-${n}-${k}.webp`))));
}
