// Tira a aparência de borracha dos corpos gerados: separa pele de tecido, apaga os brilhos pintados na cor, cria o relevo que falta e calcula o contato.
import sharp from 'sharp';

const prende = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rampa = (a, b, x) => { const t = prende((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Desfoque por caixa em três passadas, próximo de uma gaussiana. */
export function borrar(de, lado, raio) {
  if (raio < 1) return de;
  let a = Float32Array.from(de), b = new Float32Array(de.length);
  for (let vez = 0; vez < 3; vez++) for (const [salto, linha] of [[1, lado], [lado, 1]]) {
    for (let j = 0; j < lado; j++) {
      const base = j * linha; let soma = 0;
      for (let k = -raio; k <= raio; k++) soma += a[base + prende(k, 0, lado - 1) * salto];
      for (let i = 0; i < lado; i++) { b[base + i * salto] = soma / (raio * 2 + 1); soma += a[base + prende(i + raio + 1, 0, lado - 1) * salto] - a[base + prende(i - raio, 0, lado - 1) * salto]; }
    }
    [a, b] = [b, a];
  }
  return a;
}
/** Tecido creme: claro como a pele clara, mas amarelado e quase sem cor. */
const creme = (r, g, b, sat) => { const d = r - Math.min(g, b); return d > 2 ? rampa(26, 33, (60 * (g - b)) / d) * (1 - rampa(0.26, 0.34, sat)) : 0; };
/** Quanto o ponto parece pele: tom entre vermelho e laranja, e liso no mapa do gerador (o tecido sai áspero). */
export function parecePele(r, g, b, aspereza) {
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, sat = M ? d / M : 0;
  const liso = 1 - rampa(0.44, 0.54, aspereza);
  if (M !== r || d < 6) return 0;
  const tom = (60 * (g - b)) / d;
  return rampa(-2, 5, tom) * (1 - rampa(36, 43, tom)) * rampa(0.1, 0.2, sat) * liso * (1 - creme(r, g, b, sat));
}
/** Reflexo pintado: claro, quase sem cor e liso. Tênis e meia também são assim: só vale cercado de pele. */
export function pareceReflexo(r, g, b, aspereza) {
  const M = Math.max(r, g, b), sat = M ? (M - Math.min(r, g, b)) / M : 0;
  return sat < 0.24 && r >= b * 0.93 ? (1 - rampa(0.42, 0.49, aspereza)) * rampa(95, 130, M) * (1 - creme(r, g, b, sat)) : 0;
}
/** Desenha no espaço da textura a altura do corpo (0 no chão, 1 no topo) de cada ponto. */
export function alturas(pos, uv, indices, lado) {
  const sai = new Float32Array(lado * lado).fill(-1); let topo = 0;
  for (let i = 1; i < pos.length; i += 3) topo = Math.max(topo, pos[i]);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]], [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((k) => [uv[k * 2] * lado, uv[k * 2 + 1] * lado]), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1); y <= Math.min(lado - 1, Math.ceil(Math.max(ay, by, cy)) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1); x <= Math.min(lado - 1, Math.ceil(Math.max(ax, bx, cx)) + 1); x++) {
      const u = ((x + 0.5 - ax) * (cy - ay) - (cx - ax) * (y + 0.5 - ay)) / area, v = ((bx - ax) * (y + 0.5 - ay) - (x + 0.5 - ax) * (by - ay)) / area;
      if (u > -0.03 && v > -0.03 && u + v < 1.03) sai[y * lado + x] = (pos[a * 3 + 1] * (1 - u - v) + pos[b * 3 + 1] * u + pos[c * 3 + 1] * v) / topo;
    }
  }
  return sai;
}
const cru = (imagem, lado) => sharp(Buffer.from(imagem)).resize(lado, lado).removeAlpha().raw().toBuffer();
const webp = (dados, lado, quality) => sharp(Buffer.from(dados.buffer ?? dados), { raw: { width: lado, height: lado, channels: 3 } }).webp({ quality }).toBuffer();

/** Devolve a cor sem brilho pintado, o relevo e os dados (R pele, G aspereza). */
export async function tratar(imagens, corpo, lado = 2048) {
  const [cor, normal, dados] = await Promise.all([imagens.cor, imagens.normal, imagens.dados].map((i) => cru(i, lado))), n = lado * lado;
  const luz = new Float32Array(n), bruta = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i * 3; luz[i] = (cor[k] * 0.3 + cor[k + 1] * 0.59 + cor[k + 2] * 0.11) / 255; bruta[i] = parecePele(cor[k], cor[k + 1], cor[k + 2], dados[k + 1] / 255); }
  const alto = alturas(corpo.pos, corpo.uv, corpo.indices, lado);
  for (let i = 0; i < n; i++) if (alto[i] >= 0 && alto[i] < 0.075) bruta[i] = 0;
  const vizinha = borrar(bruta, lado, 16), cercada = borrar(bruta, lado, 34), certa = Float32Array.from(bruta);
  for (let i = 0; i < n; i++) if (alto[i] > 0.24) bruta[i] = Math.max(certa[i], pareceReflexo(cor[i * 3], cor[i * 3 + 1], cor[i * 3 + 2], dados[i * 3 + 1] / 255) * rampa(0.22, 0.4, vizinha[i]), rampa(0.66, 0.78, cercada[i]) * rampa(95, 130, cor[i * 3]) * (1 - rampa(0.5, 0.56, dados[i * 3 + 1] / 255)));
  const pele = borrar(bruta, lado, 3).map((x) => rampa(0.35, 0.7, x));
  // Tom médio da pele, só com o miolo das áreas certas.
  const certos = []; for (let i = 0; i < n; i += 37) if (pele[i] > 0.98) certos.push(i);
  const meio = (f) => certos.map(f).sort((a, b) => a - b)[certos.length >> 1], tom = [0, 1, 2].map((c) => meio((i) => cor[i * 3 + c] / 255)), claro = meio((i) => luz[i]);
  // O gerador deixou algumas peles rosadas: pele tem menos azul que verde.
  const AZUL = 0.8; tom[2] = Math.min(tom[2], tom[1] * AZUL);
  const larga = borrar(luz.map((l, i) => l * pele[i]), lado, 20), peso = borrar(pele, lado, 20);
  const nova = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const p = pele[i], base = peso[i] > 0.02 ? larga[i] / peso[i] : claro, acima = base > claro, rosto = rampa(0.84, 0.88, alto[i]);
    // O claro pintado é reflexo e some quase todo; o escuro é volume e fica pela metade.
    const ganho = (claro / Math.max(base, 0.02)) ** ((acima ? 0.72 : 0.4) * (1 - rosto * 0.5)), lavado = prende((base / claro - 1) * 1.6) * 0.75;
    const l = luz[i] * ganho, teto = claro * 1.12, freio = l > teto ? (teto + (l - teto) * (0.18 + rosto * 0.4)) / l : 1, tinge = Math.max(lavado, prende((l / teto - 1) * 1.6)) * (1 - rosto * 0.6);
    for (let c = 0; c < 3; c++) { const v = cor[i * 3 + c] / 255, limpo = v * ganho * freio, tingido = limpo + ((tom[c] * l * freio) / claro - limpo) * tinge; nova[i * 3 + c] = 255 * prende(v + (tingido - v) * p); }
    nova[i * 3 + 2] -= Math.max(0, nova[i * 3 + 2] - nova[i * 3 + 1] * AZUL) * p * 0.8;
  }
  // Relevo a partir da cor: dobra, costura e fio são escuros no fundo. Degraus fortes são troca de cor, não relevo.
  const fina = borrar(luz, lado, 1), media = borrar(luz, lado, 6), grossa = borrar(luz, lado, 26), altura = new Float32Array(n), borda = new Float32Array(n);
  for (let i = lado * 4; i < n - lado * 4; i++) borda[i] = Math.hypot(fina[i + 4] - fina[i - 4], fina[i + lado * 4] - fina[i - lado * 4]) > 0.13 ? 1 : 0;
  const perto = borrar(borda, lado, 14);
  for (let i = 0; i < n; i++) { const escuro = 1 / (0.25 + media[i]); altura[i] = ((fina[i] - media[i]) * 0.9 + (media[i] - grossa[i]) * (1.5 - pele[i] * 1.1) * (1 - rampa(0.01, 0.09, perto[i]))) * escuro * (1 - pele[i] * 0.45); }
  const relevo = Buffer.alloc(n * 3), forca = 9;
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const i = y * lado + x, e = y * lado + Math.max(0, x - 1), d = y * lado + Math.min(lado - 1, x + 1), c = Math.max(0, y - 1) * lado + x, b = Math.min(lado - 1, y + 1) * lado + x;
    const dx = altura[d] - altura[e], dy = altura[b] - altura[c], salto = Math.hypot(luz[d] - luz[e], luz[b] - luz[c]), vale = 1 - rampa(0.05, 0.14, salto);
    // O gerador deixou os números saltados como borracha: a inclinação dele entra pela metade e com limite.
    const nx = prende((normal[i * 3] / 127.5 - 1) * 0.5, -0.3, 0.3) - dx * forca * vale, ny = prende((normal[i * 3 + 1] / 127.5 - 1) * 0.5, -0.3, 0.3) + dy * forca * vale, nz = 1, t = 1 / Math.hypot(nx, ny, nz);
    relevo[i * 3] = 127.5 * (nx * t + 1); relevo[i * 3 + 1] = 127.5 * (ny * t + 1); relevo[i * 3 + 2] = 127.5 * (nz * t + 1);
  }
  const junto = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const p = pele[i], v = luz[i] - media[i], tecido = Math.max(0.72, dados[i * 3 + 1] / 255);
    junto[i * 3] = 255 * p; junto[i * 3 + 1] = 255 * prende(tecido + (0.56 - v * 1.5 - tecido) * p);
  }
  return { cor: await webp(nova, lado, 86), normal: await webp(relevo, lado, 84), dados: await sharp(junto, { raw: { width: lado, height: lado, channels: 3 } }).resize(1024, 1024).webp({ quality: 84 }).toBuffer() };
}

/** Quanto de céu cada vértice enxerga na pose original, de 0 a 1: escurece axila, gola, barra do calção e entre os dedos. */
export function contato(pos, nor, indices, cubo = 0.011, alcance = 0.3, raios = 72) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { min[i % 3] = Math.min(min[i % 3], pos[i]); max[i % 3] = Math.max(max[i % 3], pos[i]); }
  const [L, A, P] = [0, 1, 2].map((c) => Math.ceil((max[c] - min[c]) / cubo) + 3), cheio = new Uint8Array(L * A * P);
  const onde = (x, y, z) => { const a = Math.floor((x - min[0]) / cubo) + 1, b = Math.floor((y - min[1]) / cubo) + 1, c = Math.floor((z - min[2]) / cubo) + 1; return a < 0 || b < 0 || c < 0 || a >= L || b >= A || c >= P ? -1 : a + L * (b + A * c); };
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3], maior = Math.max(...[[a, b], [b, c], [a, c]].map(([p, q]) => Math.hypot(pos[p] - pos[q], pos[p + 1] - pos[q + 1], pos[p + 2] - pos[q + 2]))), k = Math.ceil((maior / cubo) * 1.6) + 1;
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v, o = onde(...[0, 1, 2].map((e) => pos[a + e] * w + pos[b + e] * u + pos[c + e] * v)); if (o >= 0) cheio[o] = 1; }
  }
  const dir = Array.from({ length: raios }, (_, i) => { const y = 1 - (2 * i + 1) / raios, r = Math.sqrt(1 - y * y), f = i * 2.399963; return [Math.cos(f) * r, y, Math.sin(f) * r]; }), sai = new Float32Array(pos.length / 3);
  for (let v = 0; v < sai.length; v++) {
    const [x, y, z, nx, ny, nz] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]]; let livre = 0, soma = 0;
    for (const [dx, dy, dz] of dir) {
      const c = dx * nx + dy * ny + dz * nz; if (c < 0.12) continue;
      soma += c; let aberto = 1;
      for (let d = cubo * 0.6; d < alcance; d += cubo) { const o = onde(x + nx * cubo * 2 + dx * d, y + ny * cubo * 2 + dy * d, z + nz * cubo * 2 + dz * d); if (o >= 0 && cheio[o]) { aberto = d / alcance; break; } }
      livre += c * aberto;
    }
    sai[v] = soma ? livre / soma : 1;
  }
  return sai;
}
