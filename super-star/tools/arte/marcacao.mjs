// Lê as cores de marcação do uniforme gerado e separa cada peça da pele, com a sombra das dobras à parte.
import sharp from 'sharp';
import { alturas, borrar } from './pele.mjs';
const prende = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rampa = (a, b, x) => { const t = prende((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Peso de uma cor de marcação: tom perto do esperado e cor viva. */
export function marca(r, g, b, tom, folga) {
  const M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (M < 14 || d < 5) return 0;
  const h = ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, longe = Math.abs(((h - tom + 540) % 360) - 180);
  return (1 - rampa(folga * 0.75, folga, longe)) * rampa(0.22, 0.42, d / M);
}
const meio = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 1;
/**
 * Devolve `cor` com a pele estendida por baixo do pano (sem sobra das cores de marcação), `kit` (R camisa, G calção, B meião; R e B juntos é o detalhe)
 * e `sombra`, a luz das dobras, com 0,5 no tom médio de cada peça.
 */
export async function separar(corOriginal, corTratada, corpo, claro = false, lado = 2048) {
  // Em pele muito clara, só o branco quase puro é detalhe do uniforme.
  const [cinza, corada] = claro ? [0.07, 0.15] : [0.16, 0.3];
  const [crua, limpa] = await Promise.all([corOriginal, corTratada].map((i) => sharp(Buffer.from(i)).resize(lado, lado).removeAlpha().raw().toBuffer())), n = lado * lado, alto = alturas(corpo.pos, corpo.uv, corpo.indices, lado);
  const peca = [0, 1, 2, 3].map(() => new Float32Array(n)), valor = new Float32Array(n), TONS = [[222, 34], [146, 38], [324, 26]];
  for (let i = 0; i < n; i++) { const [r, g, b] = [crua[i * 3], crua[i * 3 + 1], crua[i * 3 + 2]]; valor[i] = linear(Math.max(r, g, b) / 255); TONS.forEach(([t, f], k) => { peca[k][i] = marca(r, g, b, t, f); }); }
  const camisa = borrar(peca[0], lado, 22);
  for (let i = 0; i < n; i++) { const [r, g, b] = [crua[i * 3], crua[i * 3 + 1], crua[i * 3 + 2]], M = Math.max(r, g, b); if (alto[i] > 0.6 && alto[i] < 0.875) peca[3][i] = (1 - rampa(cinza, corada, (M - Math.min(r, g, b)) / Math.max(1, M))) * rampa(105, 150, M) * rampa(0.06, 0.16, camisa[i]) * (1 - peca[0][i]); }
  // Gola e punho encostam na camisa. Reflexo claro na pele do braço não encosta, e não é pano.
  const rente = borrar(peca[0], lado, 5), vale = new Uint8Array(n), fila = []; for (let i = 0; i < n; i++) if (peca[3][i] > 0.4 && rente[i] > 0.12) { vale[i] = 1; fila.push(i); }
  for (let k = 0; k < fila.length; k++) { const i = fila[k]; for (const u of [i - 1, i + 1, i - lado, i + lado]) if (u >= 0 && u < n && !vale[u] && peca[3][u] > 0.03) { vale[u] = 1; fila.push(u); } }
  for (let i = 0; i < n; i++) if (!vale[i]) peca[3][i] = 0;
  const medio = peca.map((p) => { const l = []; for (let i = 0; i < n; i += 53) if (p[i] > 0.95 && alto[i] >= 0) l.push(valor[i]); return meio(l); });
  const kit = Buffer.alloc(n * 3), sombra = Buffer.alloc(n), pano = new Float32Array(n);
  for (let i = 0; i < n; i++) { const soma = peca[0][i] + peca[1][i] + peca[2][i] + peca[3][i], k = soma > 1 ? 1 / soma : 1; pano[i] = Math.min(1, soma); kit[i * 3] = 255 * prende((peca[0][i] + peca[3][i]) * k); kit[i * 3 + 1] = 255 * prende(peca[1][i] * k); kit[i * 3 + 2] = 255 * prende((peca[2][i] + peca[3][i]) * k); let v = 0; for (let e = 0; e < 4; e++) v += (peca[e][i] * valor[i]) / medio[e]; sombra[i] = 255 * prende(0.5 * (soma > 0.05 ? v / soma : 1) ** 0.85); }
  // Reflexo branco da foto na pele e sobra das cores de marcação nas bordas também dão lugar à cor vizinha.
  const sujo = new Float32Array(n);
  for (let i = 0; i < n; i++) { const [r, g, b] = [limpa[i * 3], limpa[i * 3 + 1], limpa[i * 3 + 2]], M = Math.max(r, g, b), sat = (M - Math.min(r, g, b)) / Math.max(1, M); if ((alto[i] > 0.3 && alto[i] < 0.86 && M > 135 && sat < 0.27) || (M > 24 && sat > 0.16 && r < Math.max(g, b) * 0.98)) sujo[i] = 1; }
  const manchado = borrar(sujo, lado, 5); for (let i = 0; i < n; i++) if (manchado[i] > 0.06) pano[i] = Math.max(pano[i], 0.5);
  // Por baixo do pano entra a cor vizinha que não é pano: a borda não guarda azul, verde nem magenta.
  const livre = borrar(pano.map((p) => (p < 0.02 ? 1 : 0)), lado, 10), cor = Buffer.from(limpa);
  for (let c = 0; c < 3; c++) { const canal = new Float32Array(n); for (let i = 0; i < n; i++) canal[i] = pano[i] < 0.02 ? limpa[i * 3 + c] : 0; const larga = borrar(canal, lado, 10); for (let i = 0; i < n; i++) if (pano[i] >= 0.02) cor[i * 3 + c] = livre[i] > 0.004 ? prende(larga[i] / livre[i], 0, 255) : 90; }
  const cru = (dados, canais) => sharp(dados, { raw: { width: lado, height: lado, channels: canais } });
  return { cor: await cru(cor, 3).webp({ quality: 88 }).toBuffer(), kit: await cru(kit, 3).resize(1024, 1024).webp({ quality: 90 }).toBuffer(), sombra: await cru(sombra, 1).resize(1024, 1024).greyscale().raw().toBuffer(), medio };
}
