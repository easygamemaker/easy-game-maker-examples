// Emblemas originais, quatro por imagem. node tools/arte/emblemas.mjs [folha...]
// Nada de escudo real: cada desenho parte de uma paisagem, bicho ou ofício da cidade que o clube de verdade não usa.
import { mkdirSync } from 'node:fs'; import sharp from 'sharp';
import { gastos, gerar } from './fal.mjs'; import { RESTO } from './simbolos.mjs';
// Plano dos campeonatos, já sem as seleções: 15 imagens e até 8 refeitas, bem abaixo dos US$ 5,85 previstos.
const TETO = 3.45, CUSTO = 0.15;
export const FOLHAS = {
  1: [['brasil-rrn', 'a tall rounded-diamond badge, vivid red and black: a hang glider soaring above two smooth granite hills, thin cream outline'],
    ['brasil-spv', 'a wide hexagonal badge, deep green and white: a coffee branch with three round cherries curving around a railway arch bridge'],
    ['brasil-sat', 'a tall narrow arch-shaped badge, white, royal blue and red: a striped lighthouse on rocks with one curling wave'],
    ['brasil-fot', 'a triangular sail-shaped badge with soft corners, royal blue, red and white: a small wooden raft with one big triangular sail on two waves']],
  2: [['europa-lon', 'a square badge standing on its corner, bright red and white: a raven seen in profile, standing on a stone arch bridge'],
    ['europa-mab', 'a circular badge with a scalloped edge, white, gold and dark navy: a white tower windmill with four lattice sails'],
    ['nacoes-bra', 'a leaf-shaped badge, canary yellow, green and blue: a hovering hummingbird with raised wings beside one tropical flower'],
    ['nacoes-jap', 'a fan-shaped badge, indigo blue, white and coral red: a leaping koi fish over stylized concentric waves']],
  ...RESTO,
  marcas: [['marca-nacoes', 'a tournament symbol, golden yellow, white and deep green: twelve ribbons woven into an open round knot'],
    ['marca-europa', 'a tournament symbol, midnight blue, white and turquoise: a mountain range and a river folded into one rising spiral'],
    ['marca-brasil', 'a league symbol, green, yellow and blue: two parrot feathers crossing over a wavy stripe'],
    ['reserva-marca', 'a league symbol, orange and black: one bold toucan beak shape']],
  tacas: [['taca-nacoes', 'a tall golden trophy made of twelve folded metal ribbons that rise from a dark green marble base and open into a wide bowl'],
    ['taca-europa', 'a slim silver trophy shaped like a twisted hexagonal column with one turquoise glass ring near the top, on a midnight blue base'],
    ['taca-brasil', 'a wide low bronze bowl trophy with two handles shaped like large tropical leaves, on a dark wooden base with a green band'],
    ['reserva-taca', 'a round silver plate trophy on a small stand']],
};
const tacas = (l) => `Four original sports trophies in a precise 2 by 2 grid, each seen from the front, complete, centered in its own quadrant with wide empty margins, none touching another. Background: one perfectly flat solid magenta, #FF00FF, no gradient, no floor, no shadow. No reflection of the background on the metal. Style: polished illustrated product render, crisp edges, clean metal highlights, rich but simple shapes. Absolutely no letters, numbers, engravings, stars, globes, human figures or soccer balls. Wholly original shapes that do not resemble any real trophy.
Top left: ${l[0][1]}. Top right: ${l[1][1]}. Bottom left: ${l[2][1]}. Bottom right: ${l[3][1]}.`;
const pedido = (l) => `Four original sports team emblems in a precise 2 by 2 grid, each centered in its own quadrant with wide empty margins, none touching another. Background: one perfectly flat solid magenta, #FF00FF, with no gradient, shadow or line. No emblem uses magenta, pink or purple. Style: professional modern sports branding, flat vector shapes, bold confident outlines, at most four flat colors each, strong silhouette, readable at 40 pixels, no gradients, no texture, no 3D, no drop shadow. Absolutely no letters, numbers, words, stars, crowns, soccer balls or flags. Wholly original designs that do not resemble the crest of any real club, federation or brand.
Top left: ${l[0][1]}. Top right: ${l[1][1]}. Bottom left: ${l[2][1]}. Bottom right: ${l[3][1]}.`;
const gasto = () => gastos().itens.filter((i) => i.nome.startsWith('emblemas')).reduce((a, i) => a + i.custo, 0);

/** Apaga só o fundo ligado à borda do quadrante, na cor que ele realmente tem, e desfaz a mistura no contorno. As cores de dentro não mudam. */
function semFundo(d, w, h) {
  const at = (x, y) => (y * w + x) * 4, meio = (l) => l.sort((a, b) => a - b)[l.length >> 1], cantos = []; for (let k = 6; k < 60; k += 3) cantos.push(at(k, 6), at(w - 1 - k, 6), at(k, h - 7), at(w - 1 - k, h - 7));
  const f = [0, 1, 2].map((c) => meio(cantos.map((i) => d[i + c]))), dist = (i) => Math.hypot(d[i] - f[0], d[i + 1] - f[1], d[i + 2] - f[2]), fora = new Uint8Array(w * h), fila = [];
  const entra = (x, y) => { const k = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !fora[k] && dist(k * 4) < 70) { fora[k] = 1; fila.push(k); } };
  for (let x = 0; x < w; x++) { entra(x, 0); entra(x, h - 1); } for (let y = 0; y < h; y++) { entra(0, y); entra(w - 1, y); }
  // Vãos fechados do desenho também mostram o fundo, quando ele é mesmo magenta.
  if (f[0] > 150 && f[2] > 150 && f[1] < 90) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dist(at(x, y)) < 40) entra(x, y);
  while (fila.length) { const k = fila.pop(), x = k % w, y = (k - x) / w; entra(x + 1, y); entra(x - 1, y); entra(x, y + 1); entra(x, y - 1); }
  // Pingos soltos do gerador, longe do desenho, saem também.
  const visto = new Uint8Array(fora); for (let k0 = 0; k0 < visto.length; k0++) { if (visto[k0]) continue; const ilha = [k0]; visto[k0] = 1; for (let q = 0; q < ilha.length; q++) for (const v of [1, -1, w, -w]) { const k = ilha[q] + v; if (k >= 0 && k < visto.length && !visto[k]) { visto[k] = 1; ilha.push(k); } } if (ilha.length < 400) for (const k of ilha) fora[k] = 1; }
  const R = 4, novo = Buffer.from(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, i = k * 4; if (fora[k]) { novo.fill(0, i, i + 4); continue; }
    let perto = false; for (let v = -2; v <= 2 && !perto; v++) for (let u = -2; u <= 2 && !perto; u++) perto = fora[(y + v) * w + x + u] === 1; if (!perto) continue;
    // A cor firme mais próxima, para dentro, é o que sobra quando o fundo sai.
    let m = -1, melhor = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h || fora[Y * w + X]) continue; const q = dist(at(X, Y)); if (q > melhor) { melhor = q; m = at(X, Y); } }
    if (m < 0) continue; novo[i] = d[m]; novo[i + 1] = d[m + 1]; novo[i + 2] = d[m + 2]; novo[i + 3] = Math.round(255 * Math.min(1, dist(i) / melhor));
  }
  return novo;
}
async function recortar(folha, n) {
  const meta = await sharp(folha).metadata(), w = Math.floor(meta.width / 2), h = Math.floor(meta.height / 2), vazio = { r: 0, g: 0, b: 0, alpha: 0 }; mkdirSync('public/emblemas', { recursive: true });
  for (const [i, [id]] of FOLHAS[n].entries()) {
    if (id.startsWith('nacoes')) continue;   // As seleções usam a bandeira.
    const { data, info } = await sharp(folha).extract({ left: (i % 2) * w, top: Math.floor(i / 2) * h, width: w, height: h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const justo = await sharp(await sharp(semFundo(data, w, h), { raw: info }).png().toBuffer()).trim({ background: vazio, threshold: 40 }).toBuffer();
    await sharp(justo).resize(248, 248, { fit: 'contain', background: vazio }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: vazio }).webp({ quality: 90, alphaQuality: 95 }).toFile(`${id.startsWith('reserva') ? 'tools/.cache/ver' : 'public/emblemas'}/${id}.webp`);
  }
}
const pedidas = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FOLHAS);
// Seis de cada vez. O teto é conferido antes de cada pedido novo; o que já está pronto sai do cache sem custo.
const fila = [...pedidas]; let falhas = 0, emVoo = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let n = fila.shift(); n; n = fila.shift()) {
    if (gasto() + (emVoo + 1) * CUSTO > TETO + 1e-9) { console.error('teto dos emblemas alcançado na folha', n); falhas++; continue; }
    emVoo++;
    try { const r = await gerar({ nome: `emblemas-${n}`, modelo: 'fal-ai/nano-banana-pro', custo: CUSTO, entrada: { prompt: (n === 'tacas' ? tacas : pedido)(FOLHAS[n]), aspect_ratio: '1:1', resolution: '2K', output_format: 'png' } }); await recortar(r.arquivos[0], n); } catch (e) { console.error('FALHOU', e.message); falhas++; } finally { emVoo--; }
  }
}));
if (falhas) process.exitCode = 1;
console.log(`emblemas US$ ${gasto().toFixed(2)}, total US$ ${gastos().totalUsd.toFixed(2)}`);
