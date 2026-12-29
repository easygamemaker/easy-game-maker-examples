// Transforma o que o fal.ai devolveu no que o jogo carrega: public/tex, public/modelos e public/som.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { CACHE, RAIZ } from './fal.mjs';

const PUBLICO = join(RAIZ, 'public');
const pasta = (nome) => {
  // A mais nova: um pedido refeito deixa a antiga no cache.
  const achadas = readdirSync(CACHE).filter((d) => d.startsWith(`${nome}-`)).sort();
  if (!achadas.length) throw new Error(`falta gerar ${nome}`);
  return join(CACHE, achadas.at(-1));
};
const arquivo = (nome, trecho) => join(pasta(nome), readdirSync(pasta(nome)).find((f) => f.includes(trecho)));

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

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const enxugar = (doc, lado) => doc.transform(dedup(), resample(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [lado, lado], quality: 86 }));

/** A lâmina veio um quarto de volta fora do lugar: gira só o que está além do punho, em torno do eixo dela. */
function endireitarLamina(doc) {
  const [guarda, x0, y0] = [0.135, 0.043, 0.013];
  const girar = (a, i, [x, y]) => {
    const v = a.getElement(i, []);
    a.setElement(i, [x + (v[1] - y), y - (v[0] - x), v[2]]);
  };
  for (const n of doc.getRoot().listNodes()) {
    if (n.getMesh() && n.getWorldMatrix().some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-6)) throw new Error('faca: o modelo tem transformação no nó');
    for (const p of n.getMesh()?.listPrimitives() ?? []) {
      const [pos, normal] = [p.getAttribute('POSITION'), p.getAttribute('NORMAL')];
      const alem = Array.from({ length: pos.getCount() }, (_, i) => pos.getElement(i, [])[2] > guarda);
      alem.forEach((sim, i) => {
        if (!sim) return;
        girar(pos, i, [x0, y0]);
        if (normal) girar(normal, i, [0, 0]);
      });
    }
  }
}

async function modelo(nome, lado) {
  const doc = await io.read(arquivo(`modelo-${nome}`, '.glb'));
  if (nome === 'faca') endireitarLamina(doc);
  await enxugar(doc, lado);
  await io.write(join(PUBLICO, 'modelos', `${nome}.glb`), doc);
}

/** Um corpo só com todas as animações, em vez de uma cópia do corpo por animação. */
async function corpo(nome, de0, lado = 1024) {
  const doc = await io.read(arquivo(de0, 'rigged_character_glb'));
  doc.getRoot().listAnimations().forEach((a) => a.dispose());
  const nos = new Map(doc.getRoot().listNodes().map((n) => [n.getName(), n]));
  const buffer = doc.getRoot().listBuffers()[0];
  const clipes = { andar: 'animations_0_animation_glb', correr: 'animations_1_animation_glb', atingido: 'animations_2_animation_glb', cair: 'animations_3_animation_glb', cair2: 'animations_4_animation_glb' };
  for (const [nome, trecho] of Object.entries(clipes)) {
    const de = await io.read(arquivo(de0, trecho));
    const [origem] = de.getRoot().listAnimations();
    const clipe = doc.createAnimation(nome);
    for (const canal of origem.listChannels()) {
      const alvo = nos.get(canal.getTargetNode()?.getName());
      if (!alvo) continue;
      const s = canal.getSampler();
      const copia = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buffer);
      const amostra = doc.createAnimationSampler().setInput(copia(s.getInput())).setOutput(copia(s.getOutput())).setInterpolation(s.getInterpolation());
      clipe.addSampler(amostra).addChannel(doc.createAnimationChannel().setTargetNode(alvo).setTargetPath(canal.getTargetPath()).setSampler(amostra));
    }
    console.log(`  ${nome}: ${clipe.listChannels().length} canais`);
  }
  await enxugar(doc, lado);
  await io.write(join(PUBLICO, 'modelos', `${nome}.glb`), doc);
}

const PICO = -1.5;
/** Leva o pico de cada som ao mesmo nível: o gerador devolve de -32 a 0 decibéis. O volume se decide no jogo. */
function nivelar(de, nome) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', de, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const pico = Number(/max_volume: (-?[\d.]+)/.exec(stderr)?.[1]);
  if (!Number.isFinite(pico)) throw new Error(`não medi o volume de ${nome}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', de, '-af', `volume=${PICO - pico}dB`, '-b:a', '128k', join(PUBLICO, 'som', `${nome}.mp3`)]);
}

for (const d of ['tex', 'modelos', 'som']) mkdirSync(join(PUBLICO, d), { recursive: true });

/** O vídeo do Seedance vira uma folha de 6 x 6 quadros; clarões e fumaças já vieram em folha de 2 x 2. */
async function folhas() {
  const quadros = join(CACHE, 'ver', 'explosao-%02d.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '0.1', '-i', arquivo('fx-explosao', '.mp4'), '-vf', 'fps=11.4,scale=320:320', '-frames:v', '36', quadros]);
  const pecas = Array.from({ length: 36 }, (_, i) => ({ input: quadros.replace('%02d', String(i + 1).padStart(2, '0')), left: (i % 6) * 320, top: Math.floor(i / 6) * 320 }));
  const base = { create: { width: 1920, height: 1920, channels: 3, background: '#000' } };
  await sharp(base).composite(pecas).webp({ quality: 82 }).toFile(join(PUBLICO, 'tex', 'explosao.webp'));
  for (const n of ['clarao', 'fumaca']) await sharp(join(CACHE, 'ver', `fx-${n}.png`)).resize(1024, 1024).webp({ quality: 84 }).toFile(join(PUBLICO, 'tex', `${n}.webp`));
}
function sons() {
  for (const d of readdirSync(CACHE).filter((n) => n.startsWith('som-'))) {
    const nome = d.replace(/^som-/, '').replace(/-[0-9a-f]{20}$/, '');
    nivelar(join(CACHE, d, readdirSync(join(CACHE, d)).find((f) => f.endsWith('.mp3'))), nome);
  }
}

if (process.argv.includes('chefe')) {
  await corpo('alemao', 'alemao-animado', 2048);
  nivelar(arquivo('som-grito', '.mp3'), 'grito');
  process.exit(0);
}
if (process.argv.includes('faca')) {
  await modelo('faca', 2048);
  for (const n of ['golpe', 'corte', 'lamina', 'saque', 'pouso']) nivelar(arquivo(`som-${n}`, '.mp3'), n);
  process.exit(0);
}
if (process.argv.includes('sons')) {
  sons();
  process.exit(0);
}
if (process.argv.includes('efeitos')) {
  await folhas();
  for (const n of ['explosao', 'capsula']) nivelar(arquivo(`som-${n}`, '.mp3'), n);
  process.exit(0);
}
await folhas();
const materiais = ['tijolo', 'reboco', 'concreto', 'chao', 'telha', 'porta'];
await Promise.all([...materiais.map(material), modelo('fuzil', 2048), modelo('faca', 2048), modelo('arma', 1024), corpo('inimigo', 'corpo-animado'), corpo('alemao', 'alemao-animado', 2048)]);
await sharp(join(CACHE, 'ver', 'horizonte.png')).resize(2560).webp({ quality: 86 }).toFile(join(PUBLICO, 'tex', 'horizonte.webp'));
await sharp(join(CACHE, 'ver', 'cena.png')).resize(1280).webp({ quality: 80 }).toFile(join(PUBLICO, 'tex', 'abertura.webp'));
sons();
