// Transforma o que o fal.ai devolveu no que o jogo carrega. Uso: node tools/empacotar.mjs corpos
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';
import sharp from 'sharp';
import { CACHE, RAIZ } from './fal.mjs';
import { atletas } from './pedidos.mjs';
import { contato, tratar } from './pele.mjs';

const PUBLICO = join(RAIZ, 'public');
const pasta = (nome) => {
  const achadas = readdirSync(CACHE).filter((d) => d.startsWith(`${nome}-`)).map((d) => join(CACHE, d)).sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
  if (!achadas.length) throw new Error(`falta gerar ${nome}`);
  return achadas.at(-1);
};
export const arquivo = (nome, trecho) => join(pasta(nome), readdirSync(pasta(nome)).find((f) => f.includes(trecho)));

/** Cor em um arquivo; normal em outro; e, juntos, contato (R), aspereza (G) e altura (B). */
async function material(nome) {
  const ver = join(CACHE, 'ver');
  const lado = 1024;
  const sair = (sufixo) => join(PUBLICO, 'tex', `${nome}-${sufixo}.webp`);
  await sharp(join(ver, `tex-${nome}.png`)).resize(lado, lado).webp({ quality: 84 }).toFile(sair('cor'));
  await sharp(arquivo(`mapas-${nome}`, 'normal')).resize(lado, lado).removeAlpha().webp({ quality: 90 }).toFile(sair('normal'));
  const cinza = (img) => img.resize(lado, lado).greyscale().raw().toBuffer();
  const altura = sharp(arquivo(`mapas-${nome}`, 'height'));
  const [aspereza, alto, vizinhanca] = await Promise.all([
    cinza(sharp(arquivo(`mapas-${nome}`, 'roughness'))),
    cinza(altura.clone()),
    cinza(altura.clone().blur(14)),
  ]);
  const junto = Buffer.alloc(lado * lado * 3);
  for (let i = 0; i < lado * lado; i++) {
    // Mais fundo que a vizinhança recebe menos luz do céu: a fresta escurece.
    junto[i * 3] = Math.max(60, Math.min(255, 255 - Math.max(0, vizinhanca[i] - alto[i]) * 3.2));
    junto[i * 3 + 1] = aspereza[i];
    junto[i * 3 + 2] = alto[i];
  }
  await sharp(junto, { raw: { width: lado, height: lado, channels: 3 } }).webp({ quality: 88 }).toFile(sair('dados'));
}

const PICO = -1.5;
/** Leva o pico de cada som ao mesmo nível: o gerador devolve de -32 a 0 decibéis. O volume se decide no jogo. */
function nivelar(de, nome) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', de, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const pico = Number(/max_volume: (-?[\d.]+)/.exec(stderr)?.[1]);
  if (!Number.isFinite(pico)) throw new Error(`não medi o volume de ${nome}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', de, '-af', `volume=${PICO - pico}dB`, '-b:a', '128k', join(PUBLICO, 'som', `${nome}.mp3`)]);
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function corpo(nome) {
  const doc = await io.read(arquivo(`corpo-${nome}`, 'rigged_character_glb'));
  doc.getRoot().listAnimations().forEach((a) => a.dispose());
  await doc.transform(dedup(), prune());
  const m = doc.getRoot().listMaterials()[0], bruto = m.getMetallicRoughnessTexture(), p0 = doc.getRoot().listMeshes()[0].listPrimitives()[0], feitas = await tratar({ cor: m.getBaseColorTexture().getImage(), normal: m.getNormalTexture().getImage(), dados: bruto.getImage() }, { pos: p0.getAttribute('POSITION').getArray(), uv: p0.getAttribute('TEXCOORD_0').getArray(), indices: p0.getIndices().getArray() });
  for (const [t, img] of [[m.getBaseColorTexture(), feitas.cor], [m.getNormalTexture(), feitas.normal], [bruto, feitas.dados]]) t.setImage(img).setMimeType('image/webp');
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const malha of doc.getRoot().listMeshes()) for (const p of malha.listPrimitives()) {
    const ceu = contato(p.getAttribute('POSITION').getArray(), p.getAttribute('NORMAL').getArray(), p.getIndices().getArray());
    p.setAttribute('_CEU', doc.createAccessor().setType('SCALAR').setArray(Uint8Array.from(ceu, (x) => Math.round(x * 255))).setNormalized(true).setBuffer(doc.getRoot().listBuffers()[0]));
  }
  const destino = join(PUBLICO, 'modelos', `${nome}.glb`);
  await io.write(destino, doc);
  console.log(nome, `${(statSync(destino).size / 1024).toFixed(0)} KB`);
}
/** Recorta as oito pessoas de cada pose do fundo verde e monta a folha: assistindo em cima, comemorando embaixo. */
async function plateia() {
  const CW = 256, CH = 512, METRO = 1109 / 1.76, pecas = [];
  for (const [linha, nome] of ['plateia1', 'plateia2'].entries()) {
    const { data, info: { width: w, height: h } } = await sharp(join(CACHE, 'ver', `${nome}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const cheio = new Array(w).fill(0); let pe = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, [r, g, b] = [data[o], data[o + 1], data[o + 2]], sobra = g - Math.max(r, b), a = Math.max(0, Math.min(1, 1 - (sobra - 30) / 90));
      data[o + 3] = Math.round(a * 255); if (sobra > 0) data[o + 1] = Math.max(r, b) + Math.min(sobra, 10);
      if (a > 0.6) { cheio[x]++; pe = Math.max(pe, y); }
    }
    const blocos = []; let ini = -1;
    for (let x = 0; x <= w; x++) { const c = x < w && cheio[x] > 3; if (c && ini < 0) ini = x; if (!c && ini >= 0) { if (x - ini > 60) blocos.push([ini, x]); ini = -1; } }
    // Dois vizinhos podem dividir colunas: corta o bloco mais largo na coluna mais vazia do meio.
    while (blocos.length < 8) {
      const k = blocos.reduce((m, b, i) => (b[1] - b[0] > blocos[m][1] - blocos[m][0] ? i : m), 0), [a, b] = blocos[k], t = Math.round((b - a) / 3);
      let c = a + t; for (let x = a + t; x < b - t; x++) if (cheio[x] < cheio[c]) c = x;
      blocos.splice(k, 1, [a, c], [c, b]);
    }
    if (blocos.length !== 8) throw new Error(`${nome}: ${blocos.length} pessoas`);
    const limpa = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(), cel = Math.round(METRO * 2.24);
    for (const [i, [a, b]] of blocos.entries()) {
      const larg = Math.min(b - a, cel / 2), topo = Math.max(0, pe - cel + 6), alt = pe - topo + 1;
      const img = await sharp(limpa).extract({ left: Math.round((a + b - larg) / 2), top: topo, width: Math.floor(larg), height: alt }).resize({ height: Math.round((alt / cel) * CH) }).png().toBuffer();
      const m = await sharp(img).metadata();
      pecas.push({ input: img, left: i * CW + Math.max(0, Math.round((CW - m.width) / 2)), top: (linha + 1) * CH - m.height });
    }
  }
  await sharp({ create: { width: CW * 8, height: CH * 2, channels: 4, background: { r: 90, g: 75, b: 60, alpha: 0 } } }).composite(pecas).webp({ quality: 86, alphaQuality: 90 }).toFile(join(PUBLICO, 'tex', 'plateia.webp'));
}
const HORIZONTES = ['morro', 'orla', 'viaduto'];
async function mural(nome, larg, de, ate) {
  const img = await sharp(join(CACHE, 'ver', `${nome}.png`)).resize(larg).toBuffer({ resolveWithObject: true }), top = Math.round(img.info.height * de);
  await sharp(img.data).extract({ left: 0, top, width: larg, height: Math.round(img.info.height * ate) - top }).webp({ quality: 84 }).toFile(join(PUBLICO, 'tex', `${nome}.webp`));
}
const paineis = () => Promise.all([
  ...HORIZONTES.map((h) => sharp(join(CACHE, 'ver', `horizonte-${h}.png`)).resize(2560).webp({ quality: 84 }).toFile(join(PUBLICO, 'tex', `horizonte-${h}.webp`))),
  sharp(join(CACHE, 'ver', 'mural.png')).resize(2048).extract({ left: 0, top: 120, width: 2048, height: 410 }).webp({ quality: 84 }).toFile(join(PUBLICO, 'tex', 'mural.webp')),
  mural('mural-viaduto', 2048, 0.27, 0.93),
]);
/** Emenda o fim com o começo, para a volta não ter corte, e iguala o volume das três. */
function musicas() {
  const VOLTA = 2, FIM = 58;
  for (const q of HORIZONTES) {
    const d = pasta(`musica-${q}`), de = join(d, readdirSync(d).find((f) => f.endsWith('.mp3')));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', de, '-filter_complex', `[0]atrim=${VOLTA}:${FIM},asetpts=PTS-STARTPTS[a];[0]atrim=0:${VOLTA},asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=${VOLTA - 0.01}:c1=qsin:c2=qsin,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100`, '-b:a', '96k', join(PUBLICO, 'som', `musica-${q}.mp3`)]);
  }
}
function sons() {
  for (const d of readdirSync(CACHE).filter((n) => n.startsWith('som-'))) nivelar(join(CACHE, d, readdirSync(join(CACHE, d)).find((f) => f.endsWith('.mp3'))), d.replace(/^som-/, '').replace(/-[0-9a-f]{20}$/, ''));
}

/** Cartazes, capas e filmes das telas. O filme perde o som e ganha começo rápido. */
async function telas() {
  const ver = (n) => join(CACHE, 'ver', `${n}.png`), arte = (n) => join(PUBLICO, 'arte', `${n}.webp`);
  await Promise.all([
    ...['alvorada', 'vila', 'mare', 'trilho'].map((d) => sharp(ver(`cartaz-${d}`)).resize(800, 1000).webp({ quality: 84 }).toFile(arte(`dupla-${d}`))),
    // A arte veio com moldura de cantos redondos: fica só o miolo.
    sharp(ver('icone')).metadata().then(({ width: w }) => sharp(ver('icone')).extract({ left: Math.round(w * 0.1), top: Math.round(w * 0.1), width: Math.round(w * 0.8), height: Math.round(w * 0.8) }).resize(192).webp({ quality: 86 }).toFile(arte('icone'))),
    ...['capa', 'taca'].map((c) => sharp(ver(`cena-${c}`)).resize(1600).webp({ quality: 82 }).toFile(arte(c))),
  ]);
  // Taça: apaga o letreiro inventado do fundo e emenda o fim com o começo, para a volta não ter corte.
  const FILTROS = {
    abertura: '[0]scale=1280:-2[v]',
    taca: '[0]scale=1280:720,split[f][n];[n]crop=440:130:0:130,gblur=sigma=26,format=yuva420p,geq=lum=\'lum(X,Y)\':cb=\'cb(X,Y)\':cr=\'cr(X,Y)\':a=\'255*min(1,min((W-X)/60,min(Y/25,(H-Y)/25)))\'[b];[f][b]overlay=0:130,split[x][y];[x]trim=0.8,setpts=PTS-STARTPTS[p];[y]trim=0:0.8,setpts=PTS-STARTPTS[q];[p][q]xfade=duration=0.76:offset=3.4[v]',
  };
  for (const [v, filtro] of Object.entries(FILTROS)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', arquivo(`video-${v}`, '.mp4'), '-an', '-filter_complex', filtro, '-map', '[v]', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(PUBLICO, 'video', `${v}.mp4`)]);
}

for (const d of ['modelos', 'tex', 'som', 'arte', 'video']) mkdirSync(join(PUBLICO, d), { recursive: true });
const ETAPAS = { telas, sons, musicas, paineis, quadra: () => Promise.all([...['piso', 'calcada', 'areia', 'asfalto'].map(material), paineis(), plateia()]), corpos: () => Object.keys(atletas).filter((n) => !process.env.SO || process.env.SO.split(',').includes(n)).reduce((antes, n) => antes.then(() => corpo(n)), Promise.resolve()) };
for (const e of process.argv.slice(2)) { if (!ETAPAS[e]) throw new Error(`etapas: ${Object.keys(ETAPAS)}`); await ETAPAS[e](); }
