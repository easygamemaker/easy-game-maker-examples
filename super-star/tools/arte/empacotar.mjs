// Transforma o que o fal.ai devolveu no que o jogo carrega. Uso: node tools/arte/empacotar.mjs corpos torcida grama horizontes
// As imagens saem em arquivos soltos: o EGM Play não carrega textura embutida no modelo.
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, dequantize, prune, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { CACHE, RAIZ } from './fal.mjs';
import { separar } from './marcacao.mjs';
import { atletas } from './pedidos.mjs';
import { borrar, contato, tratar } from './pele.mjs';

const PUBLICO = join(RAIZ, 'public'), VER = join(CACHE, 'ver'), NIVEIS = [12000, 4000, 1200];
const pasta = (nome) => { const l = readdirSync(CACHE).filter((d) => d.startsWith(`${nome}-`)).map((d) => join(CACHE, d)).sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs); if (!l.length) throw new Error(`falta gerar ${nome}`); return l.at(-1); };
const arquivo = (nome, trecho) => join(pasta(nome), readdirSync(pasta(nome)).find((f) => f.includes(trecho)));
const kb = (f) => `${(statSync(f).size / 1024).toFixed(0)} KB`;

/** O gerador às vezes liga o braço direto no tronco. As capturas precisam da clavícula: ela entra no meio do caminho, sem mover a malha. */
function clavicula(doc, pele, lado) {
  const ossos = pele.listJoints(), braco = ossos.find((o) => o.getName() === `${lado}Arm`); if (ossos.some((o) => o.getName() === `${lado}Shoulder`)) return;
  const [x, y, z] = braco.getTranslation(), [a, b, c, w] = braco.getRotation(), v = [x, y, z].map((k) => k * 0.65), pai = ossos.find((o) => o.listChildren().includes(braco));
  // Gira o trecho que sobra para o referencial da clavícula: v girado pelo inverso da rotação do braço.
  const q = [-a, -b, -c], cruz = (m, n) => [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]], t = cruz(q, v).map((k) => k * 2), u = cruz(q, t).map((k, i) => v[i] + w * t[i] + k);
  const novo = doc.createNode(`${lado}Shoulder`).setTranslation([x * 0.35, y * 0.35, z * 0.35]).setRotation([a, b, c, w]); pai.removeChild(braco); pai.addChild(novo); novo.addChild(braco); braco.setTranslation(u).setRotation([0, 0, 0, 1]);
  const presas = pele.getInverseBindMatrices(), velhas = presas.getArray(), i = ossos.indexOf(braco) * 16, minha = velhas.slice(i, i + 16); for (let k = 0; k < 3; k++) minha[12 + k] += u[k]; const todas = new Float32Array(velhas.length + 16); todas.set(velhas); todas.set(minha, velhas.length); presas.setArray(todas); pele.addJoint(novo); console.log('clavícula criada', lado);
}
async function corpo(nome) {
  await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(arquivo(`corpo-${nome}`, 'rigged_character_glb')), r = doc.getRoot(); r.listAnimations().forEach((a) => a.dispose()); await doc.transform(dequantize(), dedup());
  const no = r.listNodes().find((n) => n.getMesh() && n.getSkin()); clavicula(doc, no.getSkin(), 'Left'); clavicula(doc, no.getSkin(), 'Right'); const prim = no.getMesh().listPrimitives()[0], m = prim.getMaterial(), malha = { pos: prim.getAttribute('POSITION').getArray(), uv: prim.getAttribute('TEXCOORD_0').getArray(), indices: prim.getIndices().getArray() };
  const cor = m.getBaseColorTexture().getImage(), feitas = await tratar({ cor, normal: m.getNormalTexture().getImage(), dados: m.getMetallicRoughnessTexture().getImage() }, malha), kit = await separar(cor, feitas.cor, malha, atletas[nome].claro);
  const dados = await sharp(feitas.dados).removeAlpha().raw().toBuffer(); for (let i = 0; i < kit.sombra.length; i++) dados[i * 3 + 2] = kit.sombra[i];
  const sair = (s) => join(PUBLICO, 'modelos', `${nome}-${s}.webp`);
  writeFileSync(sair('cor'), kit.cor); writeFileSync(sair('kit'), kit.kit); await sharp(feitas.normal).resize(1024, 1024).webp({ quality: 86 }).toFile(sair('normal')); await sharp(dados, { raw: { width: 1024, height: 1024, channels: 3 } }).webp({ quality: 88 }).toFile(sair('dados'));
  prim.setAttribute('_CEU', doc.createAccessor().setType('SCALAR').setArray(Uint8Array.from(contato(malha.pos, prim.getAttribute('NORMAL').getArray(), malha.indices), (x) => Math.round(x * 255))).setNormalized(true).setBuffer(r.listBuffers()[0]));
  prim.setMaterial(doc.createMaterial('atleta')); weldPrimitive(prim, {}); const tris = (p) => p.getIndices().getCount() / 3, base = tris(prim), saida = [];
  NIVEIS.forEach((alvo, k) => {
    const p = prim.clone(); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: Math.min(1, alvo / base), error: k === 2 ? 1 : 0.05, lockBorder: false });
    if (tris(p) > alvo * 1.15) { const [novo] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(p.getIndices().getArray()), Float32Array.from(p.getAttribute('POSITION').getArray()), 3, null, alvo * 3, 1); p.setIndices(doc.createAccessor().setType('SCALAR').setArray(novo).setBuffer(r.listBuffers()[0])); }
    r.listScenes()[0].addChild(doc.createNode(`nivel${k}`).setMesh(doc.createMesh(`nivel${k}`).addPrimitive(p)).setSkin(no.getSkin())); saida.push(tris(p));
  });
  no.setMesh(null).setSkin(null); await doc.transform(prune({ keepAttributes: true, keepLeaves: true })); const destino = join(PUBLICO, 'modelos', `${nome}.glb`); await io.write(destino, doc);
  console.log(nome, base, '->', saida.join(' / '), kb(destino), ['cor', 'kit', 'normal', 'dados'].map((s) => kb(sair(s))).join(' '), 'tom', kit.medio.map((v) => v.toFixed(2)).join(' '));
}
/** Recorta as oito pessoas de cada pose do fundo verde: assistindo em cima, comemorando embaixo. Cada célula mede 1,12 por 2,24 metros. */
async function torcida() {
  const CW = 256, CH = 512, pecas = [];
  for (const [linha, nome] of ['torcida1', 'torcida2'].entries()) {
    const { data, info: { width: w, height: h } } = await sharp(join(VER, `${nome}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), METRO = ((640 / 1900) * w) / 1.8, cel = Math.round(METRO * 2.24), cheio = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const o = i * 4, [r, g, b] = [data[o], data[o + 1], data[o + 2]], sobra = g - Math.max(r, b), a = Math.max(0, Math.min(1, 1 - (sobra - 18) / 40)); data[o + 3] = Math.round(a * 255); if (sobra > 0) data[o + 1] = Math.max(r, b); if (a > 0.5) cheio[i] = 1; }
    // Cada pessoa cresce a partir do quadril: um braço erguido que encosta no vizinho volta para o dono certo.
    let pe = 0; for (let i = 0; i < w * h; i++) if (cheio[i]) pe = Math.max(pe, Math.floor(i / w));
    const linhaQuadril = pe - Math.round(METRO * 0.98), manchas = []; for (let x = 0, ini = -1; x <= w; x++) { const c = x < w && cheio[linhaQuadril * w + x]; if (c && ini < 0) ini = x; if (!c && ini >= 0) { if (x - ini > METRO * 0.2) manchas.push({ ini, fim: x }); ini = -1; } }
    if (manchas.length !== 8) throw new Error(`${nome}: ${manchas.length} pessoas`);
    const dono = new Uint8Array(w * h), fila = []; manchas.forEach((q, k) => { q.x0 = q.ini; q.x1 = q.fim; for (let x = q.ini; x < q.fim; x++) { dono[linhaQuadril * w + x] = k + 1; fila.push(linhaQuadril * w + x); } });
    for (let k = 0; k < fila.length; k++) { const v = fila[k], x = v % w, d = dono[v], q = manchas[d - 1]; q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x); for (const u of [x ? v - 1 : -1, x < w - 1 ? v + 1 : -1, v - w, v + w]) if (u >= 0 && u < w * h && !dono[u] && data[u * 4 + 3] > 20) { dono[u] = d; fila.push(u); } }
    for (const [i, q] of manchas.entries()) {
      const so = Buffer.from(data); for (let v = 0; v < w * h; v++) if (dono[v] !== i + 1) so[v * 4 + 3] = 0;
      const topo = Math.max(0, pe - cel + 6), alt = pe - topo + 1, larg = Math.min(q.x1 - q.x0 + 6, Math.floor(cel / 2)), esq = Math.max(0, Math.min(w - larg, Math.round((q.x0 + q.x1 - larg) / 2)));
      const img = await sharp(so, { raw: { width: w, height: h, channels: 4 } }).extract({ left: esq, top: topo, width: larg, height: alt }).resize({ height: Math.min(CH, Math.round((alt / cel) * CH)) }).png().toBuffer(), t = await sharp(img).metadata();
      pecas.push({ input: img, left: i * CW + Math.max(0, Math.round((CW - t.width) / 2)), top: (linha + 1) * CH - t.height });
    }
  }
  const destino = join(PUBLICO, 'tex', 'torcida.webp'); await sharp({ create: { width: CW * 8, height: CH * 2, channels: 4, background: { r: 95, g: 85, b: 80, alpha: 0 } } }).composite(pecas).webp({ quality: 86, alphaQuality: 90, exact: true }).toFile(destino); console.log('torcida', kb(destino));
}
/** Tira a variação larga (que denunciaria a repetição) e emenda as bordas. A média fica em cinza médio. */
async function grama() {
  const L = 1024, F = 128, T = L + F, bruta = await sharp(join(VER, 'grama.png')).resize(T, T).removeAlpha().raw().toBuffer(), sai = Buffer.alloc(L * L * 3), junta = (a, b, t) => { const p = t * t * (3 - 2 * t); return 110 + (a - 110) * Math.sqrt(p) + (b - 110) * Math.sqrt(1 - p); };   // Soma que não perde contraste na emenda.
  for (let c = 0; c < 3; c++) { const v = Float32Array.from({ length: T * T }, (_, i) => bruta[i * 3 + c]), larga = borrar(v, T, 60), n = v.map((x, i) => (x / Math.max(8, larga[i])) * 110), h = new Float32Array(L * T);
    for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) h[y * L + x] = x < F ? junta(n[y * T + x], n[y * T + x + L], x / F) : n[y * T + x];
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) sai[(y * L + x) * 3 + c] = Math.max(0, Math.min(255, y < F ? junta(h[y * L + x], h[(y + L) * L + x], y / F) : h[y * L + x])); }
  const destino = join(PUBLICO, 'tex', 'grama.webp'); await sharp(sai, { raw: { width: L, height: L, channels: 3 } }).webp({ quality: 80 }).toFile(destino); console.log('grama', kb(destino));
}
/** A paisagem perde o céu da foto: ele some para a cor de céu do jogo. As pontas ficam espelhadas na repetição. */
async function horizontes() {
  for (const n of ['cidade-dia', 'cidade-noite', 'serra-dia', 'serra-noite']) {
    const W = 1536, H = 512, { data } = await sharp(join(VER, `${n}.png`)).resize(W, H, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < H; y++) { const t = Math.min(1, Math.max(0, n === 'cidade-noite' ? (y / H - 0.42) / 0.08 : (y / H - 0.12) / 0.3)), a = Math.round(255 * t * t * (3 - 2 * t)); for (let x = 0; x < W; x++) data[(y * W + x) * 4 + 3] = a; }
    const destino = join(PUBLICO, 'tex', `${n}.webp`); await sharp(data, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 80, alphaQuality: 80 }).toFile(destino); console.log(n, kb(destino));
  }
}
for (const d of ['modelos', 'tex']) mkdirSync(join(PUBLICO, d), { recursive: true });
const so = process.env.SO?.split(','), ETAPAS = { corpos: async () => { for (const n of Object.keys(atletas)) if (!so || so.includes(n)) await corpo(n); }, torcida, grama, horizontes };
for (const e of process.argv.slice(2)) { if (!ETAPAS[e]) throw new Error(`etapas: ${Object.keys(ETAPAS)}`); await ETAPAS[e](); }
